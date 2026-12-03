from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from django.contrib.auth import authenticate
from rest_framework_simplejwt.tokens import RefreshToken
from .serializers import (
    EducationSerializer, ExperienceSerializer, FreelancerProfileSerializer, PayoutDetailSerializer, RegisterSerializer,
)
from rest_framework import generics, viewsets
from .models import FreelancerProfile, PayoutDetail
from .resume_parser import analyse_resume
from rest_framework_simplejwt.views import TokenObtainPairView
from .serializers import CustomTokenObtainPairSerializer
from rest_framework.permissions import AllowAny



class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            return Response({
                "message": "User registered successfully!",
                "email": user.email,
                "role": user.role
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        # 1. Print this to your Django terminal when you click login

        identifier = request.data.get('email') or request.data.get('username')
        password = request.data.get('password')

        if not identifier or not password:
            print("Error: Missing identifier or password")
            return Response({'detail': 'Email and password are required.'}, status=status.HTTP_400_BAD_REQUEST)

        # 2. Try authenticating checking both email and username fields
        user = authenticate(email=identifier, password=password)
        if not user:
            user = authenticate(username=identifier, password=password)

        if user is not None and user.is_active:
            print(f"Success: User {user.email} authenticated.")
            if user.is_superuser and user.role != 'admin':
                user.role = 'admin'  # createsuperuser leaves role blank; the React app routes by role
                user.save(update_fields=['role'])
            refresh = RefreshToken.for_user(user)
            return Response({
                'token': str(refresh.access_token),
                'refresh': str(refresh),
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'email': user.email,
                    'role': user.role,
                }
            }, status=status.HTTP_200_OK)

        print("Error: Invalid credentials or inactive user.")
        return Response({'detail': 'Invalid email or password.'}, status=status.HTTP_401_UNAUTHORIZED)

class FreelancerProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = FreelancerProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        # Automatically fetch the profile tied to the logged-in user making the request
        user = self.request.user
        if getattr(user, 'role', None) != 'freelancer':
            raise PermissionDenied('Only freelancer accounts have a freelancer profile.')
        profile, _ = FreelancerProfile.objects.get_or_create(user=user)
        return profile


class FreelancerResumeView(APIView):
    """
    POST   /api/v1/auth/freelancers/me/resume/   upload a PDF/DOCX resume (form field: resume) and analyse it
    PUT    /api/v1/auth/freelancers/me/resume/   re-analyse the resume that is already uploaded
    """
    permission_classes = [IsAuthenticated]

    def _profile(self, request):
        if getattr(request.user, 'role', None) != 'freelancer':
            raise PermissionDenied('Only freelancer accounts can upload a resume.')
        profile, _ = FreelancerProfile.objects.get_or_create(user=request.user)
        return profile

    def post(self, request):
        profile = self._profile(request)
        upload = request.FILES.get('resume') or request.FILES.get('resume_file')
        if upload is None:
            return Response({'detail': 'Please choose a PDF or DOCX file.'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = FreelancerProfileSerializer(
            profile, data={'resume_file': upload}, partial=True, context={'request': request}
        )
        if not serializer.is_valid():
            errors = serializer.errors.get('resume_file') or ['This resume could not be uploaded.']
            return Response({'detail': errors[0]}, status=status.HTTP_400_BAD_REQUEST)
        serializer.save()

        skills = (profile.extracted_skills or {}).get('skills', [])
        error = getattr(profile, '_resume_analysis_error', '')
        message = error or f'Resume uploaded. Found {len(skills)} skill{"" if len(skills) == 1 else "s"}.'
        return Response({'message': message, 'profile': serializer.data}, status=status.HTTP_200_OK)

    def put(self, request):
        profile = self._profile(request)
        if not profile.resume_file:
            return Response({'detail': 'Upload a resume first.'}, status=status.HTTP_400_BAD_REQUEST)
        error = analyse_resume(profile)
        profile.save(update_fields=['resume_text', 'extracted_skills', 'resume_parsed_at'])
        serializer = FreelancerProfileSerializer(profile, context={'request': request})
        skills = (profile.extracted_skills or {}).get('skills', [])
        message = error or f'Resume analysed again. Found {len(skills)} skill{"" if len(skills) == 1 else "s"}.'
        return Response({'message': message, 'profile': serializer.data}, status=status.HTTP_200_OK)


class _OwnProfileItemViewSet(viewsets.ModelViewSet):
    """Base for list/add/edit/delete of the logged-in freelancer's own profile entries."""
    permission_classes = [IsAuthenticated]

    def _profile(self):
        if getattr(self.request.user, 'role', None) != 'freelancer':
            raise PermissionDenied('Only freelancer accounts have this section.')
        profile, _ = FreelancerProfile.objects.get_or_create(user=self.request.user)
        return profile

    def get_queryset(self):
        return self.serializer_class.Meta.model.objects.filter(profile=self._profile())

    def perform_create(self, serializer):
        serializer.save(profile=self._profile())


class ExperienceViewSet(_OwnProfileItemViewSet):
    """/api/v1/auth/experience/ and /api/v1/auth/experience/<id>/"""
    serializer_class = ExperienceSerializer


class EducationViewSet(_OwnProfileItemViewSet):
    """/api/v1/auth/education/ and /api/v1/auth/education/<id>/"""
    serializer_class = EducationSerializer


class PayoutDetailView(APIView):
    """GET / PUT /api/v1/auth/payout/  the freelancer's bank account for receiving client payments"""
    permission_classes = [IsAuthenticated]

    def _profile(self, request):
        if getattr(request.user, 'role', None) != 'freelancer':
            raise PermissionDenied('Only freelancers add payout details.')
        profile, _ = FreelancerProfile.objects.get_or_create(user=request.user)
        return profile

    def get(self, request):
        payout = PayoutDetail.objects.filter(freelancer=self._profile(request)).first()
        if payout is None:
            return Response({'exists': False})
        return Response({'exists': True, **PayoutDetailSerializer(payout).data})

    def put(self, request):
        profile = self._profile(request)
        payout = PayoutDetail.objects.filter(freelancer=profile).first()
        serializer = PayoutDetailSerializer(payout, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(freelancer=profile)
        return Response({'exists': True, **serializer.data})

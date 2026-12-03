"""
Client profile (modelled on Upwork / Freelancer.com client pages).

Stats are calculated from real data every time, so they can never go out of date:
  posted      projects the client has posted
  completed   projects closed by mutual approval
  total_spent payments the freelancers confirmed as received
  hire_rate   share of posted projects where the client hired someone
Verification badges:
  email   -> User.is_verified (set by an admin)
  phone   -> ClientProfile.phone_verified (set by an admin)
  payment -> at least one payment confirmed as received by a freelancer
"""
from django.db.models import Count, Q, Sum
from rest_framework import permissions, serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import ClientProfile
from .models import Payment, Project, Rating
from .ratings import RatingSerializer, rating_summary, revealed


def client_stats(profile):
    projects = Project.objects.filter(client=profile).aggregate(
        posted=Count('id', distinct=True),
        completed=Count('id', filter=Q(status='completed'), distinct=True),
        hired=Count('id', filter=Q(bids__status='hired'), distinct=True),
        open=Count('id', filter=Q(status='open', is_active=True), distinct=True),
    )
    spent = Payment.objects.filter(project__client=profile, status='received').aggregate(total=Sum('amount'))['total']
    posted = projects['posted']
    return {
        'total_posted': posted,
        'total_completed': projects['completed'],
        'open_projects': projects['open'],
        'hires': projects['hired'],
        'hire_rate': round(projects['hired'] / posted * 100) if posted else None,
        'total_spent': str(spent or 0),
    }


def verifications(profile):
    return {
        'email': profile.user.is_verified,
        'phone': profile.phone_verified,
        'payment': Payment.objects.filter(project__client=profile, status='received').exists(),
    }


class ClientProfileSerializer(serializers.ModelSerializer):
    username = serializers.ReadOnlyField(source='user.username')
    email = serializers.ReadOnlyField(source='user.email')
    member_since = serializers.ReadOnlyField(source='user.date_joined')
    remove_logo = serializers.BooleanField(write_only=True, required=False)

    class Meta:
        model = ClientProfile
        fields = [
            'id', 'username', 'email', 'member_since', 'company_name', 'industry', 'website', 'city', 'country',
            'bio', 'phone', 'logo', 'remove_logo', 'phone_verified',
        ]
        read_only_fields = ['phone_verified']

    def validate_phone(self, value):
        value = value.strip()
        if value and (not set(value) <= set('+0123456789 -') or sum(c.isdigit() for c in value) < 7):
            raise serializers.ValidationError('Enter a valid phone number, for example +91 98765 43210.')
        return value

    def validate_logo(self, file):
        if file and not (getattr(file, 'content_type', '') or 'image/').startswith('image/'):
            raise serializers.ValidationError('Logo must be a JPG, PNG or WEBP image.')
        return file

    def update(self, instance, validated_data):
        if validated_data.pop('remove_logo', False) or 'logo' in validated_data:
            if instance.logo:
                instance.logo.delete(save=False)
            instance.logo = validated_data.pop('logo', None)
        for key in ('company_name', 'industry', 'city', 'country', 'bio'):
            if key in validated_data and validated_data[key]:
                validated_data[key] = validated_data[key].strip()
        if validated_data.get('phone', instance.phone) != instance.phone:
            instance.phone_verified = False  # a new number has to be verified again
        return super().update(instance, validated_data)


def profile_payload(profile, request, public):
    data = ClientProfileSerializer(profile, context={'request': request}).data
    data['display_name'] = profile.company_name or profile.user.username
    if public:  # contact details stay private until a contract exists
        for key in ('email', 'phone', 'username'):
            data.pop(key, None)
    reviews = revealed(Rating.objects.filter(rated_user=profile.user)).select_related(
        'project', 'rated_by__freelancer_profile', 'rated_by__client_profile'
    ).order_by('-created_at')[:20]
    return {
        **data,
        'stats': client_stats(profile),
        'verifications': verifications(profile),
        **rating_summary(profile.user_id),
        'reviews': RatingSerializer(reviews, many=True).data,
    }


class MyClientProfileView(APIView):
    """GET / PATCH /api/v1/client/profile/   (PATCH accepts JSON or multipart with "logo")"""
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def _profile(self, request):
        if getattr(request.user, 'role', None) != 'client':
            raise PermissionDenied('Only client accounts have a client profile.')
        return ClientProfile.objects.get_or_create(user=request.user)[0]

    def get(self, request):
        return Response(profile_payload(self._profile(request), request, public=False))

    def patch(self, request):
        profile = self._profile(request)
        serializer = ClientProfileSerializer(profile, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(profile_payload(profile, request, public=False))


class PublicClientProfileView(APIView):
    """GET /api/v1/clients/<id>/profile/  what a freelancer sees before applying or accepting work"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, client_id):
        profile = ClientProfile.objects.select_related('user').filter(pk=client_id).first()
        if profile is None:
            return Response({'detail': 'Client not found.'}, status=404)
        payload = profile_payload(profile, request, public=True)
        payload['recent_projects'] = [
            {
                'id': p.id, 'title': p.title, 'budget': str(p.budget), 'status': p.status,
                'created_at': p.created_at, 'proposals': p.num_bids,
            }
            for p in Project.objects.filter(client=profile).annotate(num_bids=Count('bids')).order_by('-created_at')[:10]
        ]
        return Response(payload)

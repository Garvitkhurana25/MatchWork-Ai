from decimal import Decimal, InvalidOperation

from django.db import transaction
from django.db.models import Count, Max, Q
from rest_framework import viewsets, permissions, status as http_status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import ClientProfile, FreelancerProfile
from .matching import FreelancerMatcher, ProjectMatcher, requirement_list
from .models import Project, Bid
from .ratings import RatingViewSet, rating_status  # noqa: F401  (RatingViewSet is routed in urls.py)
from .serializers import ProjectSerializer, BidSerializer, freelancer_card


def _decimal_param(value):
    try:
        return Decimal(value) if value not in (None, '') else None
    except (InvalidOperation, TypeError):
        return None


def filter_projects(queryset, params):
    """Shared keyword / budget filters for the project list and the freelancer job feed."""
    search = (params.get('search') or '').strip()
    if search:
        for word in search.split():
            queryset = queryset.filter(Q(title__icontains=word) | Q(description_raw__icontains=word))

    min_budget = _decimal_param(params.get('min_budget'))
    if min_budget is not None:
        queryset = queryset.filter(budget__gte=min_budget)

    max_budget = _decimal_param(params.get('max_budget'))
    if max_budget is not None:
        queryset = queryset.filter(budget__lte=max_budget)

    return queryset


def with_bid_stats(queryset):
    """Add proposal counts and the best AI match in the same SQL query."""
    return queryset.annotate(
        num_bids=Count('bids', distinct=True),
        num_hired=Count('bids', filter=Q(bids__status='hired'), distinct=True),
        best_match=Max('bids__compatibility_score'),
    )


class ProjectViewSet(viewsets.ModelViewSet):
    """
    /api/v1/projects/            GET list (filters: mine, status, active, search, min_budget, max_budget), POST create (clients)
    /api/v1/projects/<id>/       GET, PATCH, DELETE (owner only for changes)
    /api/v1/projects/<id>/matches/   GET AI-ranked freelancers for this project (owner only)
    """
    queryset = Project.objects.all().order_by('-created_at')
    serializer_class = ProjectSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        queryset = with_bid_stats(Project.objects.select_related('client__user')).order_by('-created_at')
        params = self.request.query_params
        user = self.request.user

        # ?mine=true -> a client sees only the projects they posted
        if params.get('mine') == 'true':
            if not user.is_authenticated or not hasattr(user, 'client_profile'):
                return queryset.none()
            queryset = queryset.filter(client=user.client_profile)

        status_value = params.get('status')
        if status_value:
            queryset = queryset.filter(status=status_value)

        if params.get('active') == 'true':
            queryset = queryset.filter(is_active=True)

        return filter_projects(queryset, params)

    def perform_create(self, serializer):
        user = self.request.user
        if getattr(user, 'role', None) != 'client':
            raise PermissionDenied('Only client accounts can post projects.')
        client_profile, _ = ClientProfile.objects.get_or_create(user=user)
        serializer.save(client=client_profile, status='open', is_active=True)

    def _check_owner(self, project):
        user = self.request.user
        if user.is_staff:
            return
        if not hasattr(user, 'client_profile') or project.client_id != user.client_profile.id:
            raise PermissionDenied('You can only change projects that you posted.')

    def perform_update(self, serializer):
        self._check_owner(serializer.instance)
        serializer.save()

    def perform_destroy(self, instance):
        self._check_owner(instance)
        instance.delete()

    @action(detail=True, methods=['get'], url_path='rating-status', permission_classes=[permissions.IsAuthenticated])
    def rating_status(self, request, pk=None):
        """Works for the client and the hired freelancer (the freelancer does not own the project)."""
        project = Project.objects.select_related('client__user').filter(pk=pk).first()
        if project is None:
            return Response({'detail': 'Project not found.'}, status=404)
        return Response(rating_status(project, request.user))

    @action(detail=True, methods=['get'])
    def matches(self, request, pk=None):
        """AI-ranked freelancers for one project, based on skills, experience and resume text."""
        project = self.get_object()
        self._check_owner(project)

        bids_by_freelancer = {
            bid.freelancer_id: bid for bid in Bid.objects.filter(project=project).only('id', 'freelancer_id', 'status')
        }
        profiles = (
            FreelancerProfile.objects.select_related('user').prefetch_related('experiences')
            .exclude(resume_text='', extracted_skills={})
            .filter(user__is_active=True)
        )
        matcher = ProjectMatcher(project)

        results = []
        for profile in profiles:
            match = matcher.score(profile)
            # Skip people who score only on experience: they have none of the skills and an unrelated resume
            if match['match_score'] <= 0 or (not match['matched_skills'] and match['text_similarity'] < 10):
                continue
            bid = bids_by_freelancer.get(profile.id)
            results.append({
                **freelancer_card(profile, request),
                **match,
                'bid_id': bid.id if bid else None,
                'bid_status': bid.status if bid else None,
            })

        results.sort(key=lambda item: item['match_score'], reverse=True)
        try:
            limit = max(1, min(int(request.query_params.get('limit', 20)), 50))
        except ValueError:
            limit = 20

        return Response({
            'project_id': project.id,
            'required_skills': matcher.required,
            'count': len(results),
            'results': results[:limit],
        })


class BidViewSet(viewsets.ModelViewSet):
    """
    Freelancers: create, list own, edit or withdraw while 'applied'.
    Clients: list proposals on their projects (?project=<id>) and PATCH {"status": ...}
             shortlisted | hired | rejected. Hiring closes the project and declines the other proposals.
    """
    queryset = Bid.objects.all().order_by('-applied_at')
    serializer_class = BidSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        queryset = Bid.objects.select_related(
            'project__client__user', 'freelancer__user'
        ).prefetch_related('freelancer__experiences').order_by('-applied_at')

        if user.is_staff:
            pass
        elif getattr(user, 'role', None) == 'freelancer':
            queryset = queryset.filter(freelancer__user=user)
        elif getattr(user, 'role', None) == 'client':
            queryset = queryset.filter(project__client__user=user)
        else:
            queryset = queryset.none()

        status_value = self.request.query_params.get('status')
        if status_value:
            queryset = queryset.filter(status=status_value)

        project_id = self.request.query_params.get('project')
        if project_id:
            queryset = queryset.filter(project_id=project_id)

        if self.request.query_params.get('sort') == 'match':
            queryset = queryset.order_by('-compatibility_score', '-applied_at')

        return queryset

    def perform_create(self, serializer):
        user = self.request.user
        if getattr(user, 'role', None) != 'freelancer':
            raise PermissionDenied('Only freelancer accounts can apply to projects.')
        profile, _ = FreelancerProfile.objects.get_or_create(user=user)

        # Store the AI match score so the client can rank proposals
        match = FreelancerMatcher(profile).score(serializer.validated_data['project'])
        score = match['match_score'] / 100 if match['match_score'] is not None else None
        serializer.save(freelancer=profile, status='applied', compatibility_score=score)

    def perform_update(self, serializer):
        bid = serializer.instance
        user = self.request.user
        role = getattr(user, 'role', None)

        if role == 'freelancer':
            if bid.status != 'applied':
                raise ValidationError({'detail': 'You can only edit an application while it is still under review.'})
            serializer.save()
            return

        if role == 'client':
            new_status = serializer.validated_data.get('status')
            if new_status not in ('shortlisted', 'hired', 'rejected'):
                raise ValidationError({'status': 'Choose shortlisted, hired or rejected.'})
            if bid.status == 'hired' and new_status != 'hired':
                raise ValidationError({'status': 'This freelancer is already hired.'})
            project = bid.project
            if new_status == 'hired' and project.bids.filter(status='hired').exclude(pk=bid.pk).exists():
                raise ValidationError({'status': 'You have already hired a freelancer for this project.'})

            with transaction.atomic():
                serializer.save()
                if new_status == 'hired':
                    project.status = 'in_progress'
                    project.save(update_fields=['status', 'updated_at'])
                    project.bids.exclude(pk=bid.pk).filter(status__in=['applied', 'shortlisted']).update(
                        status='rejected'
                    )
            return

        if user.is_staff:
            serializer.save()
            return
        raise PermissionDenied('You cannot change this proposal.')

    def perform_destroy(self, instance):
        user = self.request.user
        if getattr(user, 'role', None) == 'freelancer':
            if instance.status != 'applied':
                raise ValidationError({'detail': 'Only applications that are still under review can be withdrawn.'})
        elif not user.is_staff:
            raise PermissionDenied('Only the freelancer who applied can withdraw this application.')
        instance.delete()


class FreelancerJobFeedView(APIView):
    """
    GET /api/v1/freelancer/job-feed/
    Open projects scored against the logged-in freelancer's resume.

    Query parameters:
      search       keywords matched in title and description
      skills       comma separated tech stack, e.g. React,Django (project must need all of them)
      min_budget   minimum budget in rupees
      max_budget   maximum budget in rupees
      sort         match (default) | newest | budget_high | budget_low
      hide_applied true to leave out projects already applied to
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        if getattr(user, 'role', None) != 'freelancer':
            raise PermissionDenied('The job feed is only available to freelancer accounts.')
        profile, _ = FreelancerProfile.objects.get_or_create(user=user)
        params = request.query_params

        queryset = with_bid_stats(
            Project.objects.filter(status='open', is_active=True).select_related('client__user')
        )
        queryset = filter_projects(queryset, params)
        applied_ids = set(Bid.objects.filter(freelancer=profile).values_list('project_id', flat=True))

        wanted_skills = [s.strip().lower() for s in (params.get('skills') or '').split(',') if s.strip()]
        hide_applied = params.get('hide_applied') == 'true'
        matcher = FreelancerMatcher(profile)
        context = {'request': request, 'applied_ids': applied_ids}

        results = []
        available_skills = {}
        for project in queryset:
            match = matcher.score(project)
            project_skill_keys = {skill.lower() for skill in match['project_skills']}
            for skill in match['project_skills']:
                available_skills.setdefault(skill.lower(), skill)

            if wanted_skills and not all(skill in project_skill_keys for skill in wanted_skills):
                continue
            if hide_applied and project.id in applied_ids:
                continue

            data = ProjectSerializer(project, context=context).data
            data.update(match)
            results.append(data)

        sort = params.get('sort') or 'match'
        if sort == 'budget_high':
            results.sort(key=lambda item: float(item['budget'] or 0), reverse=True)
        elif sort == 'budget_low':
            results.sort(key=lambda item: float(item['budget'] or 0))
        elif sort == 'match' and matcher.has_data:
            results.sort(key=lambda item: (item['match_score'] or 0, item['created_at']), reverse=True)
        else:
            results.sort(key=lambda item: item['created_at'], reverse=True)

        extracted = profile.extracted_skills if isinstance(profile.extracted_skills, dict) else {}
        return Response({
            'count': len(results),
            'results': results,
            'available_skills': sorted(available_skills.values(), key=str.lower),
            'profile': {
                'has_resume': bool(profile.resume_file),
                'skills': matcher.skills,
                'experience_years': extracted.get('experience_years'),
                'experience_level': extracted.get('experience_level'),
            },
        })


class SkillListView(APIView):
    """GET /api/v1/skills/ - skill names used for the client's skill picker and AI matching."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        from accounts.resume_parser import SKILL_CATALOGUE
        from .models import SkillTaxonomy

        names = set(SKILL_CATALOGUE.keys()) | set(SkillTaxonomy.objects.values_list('skill_name', flat=True))
        return Response(sorted(names, key=str.lower))


class FreelancerPublicProfileView(APIView):
    """
    GET /api/v1/freelancers/<profile_id>/profile/
    Full profile a client sees when clicking an applicant: skills, experience, education,
    completed projects and visible reviews. The phone number appears only after this client hires them.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, profile_id):
        from accounts.models import work_experience_years
        from accounts.serializers import EducationSerializer, ExperienceSerializer
        from .ratings import RatingSerializer, revealed
        from .models import Rating

        profile = (
            FreelancerProfile.objects.select_related('user')
            .prefetch_related('experiences', 'educations')
            .filter(pk=profile_id)
            .first()
        )
        if profile is None:
            return Response({'detail': 'Freelancer not found.'}, status=404)
        user = request.user
        if getattr(user, 'role', None) not in ('client', 'admin') and not user.is_staff and profile.user_id != user.id:
            raise PermissionDenied('Only clients can view freelancer profiles.')

        hired_by_me = Bid.objects.filter(freelancer=profile, status='hired', project__client__user=user).exists()
        completed = (
            Bid.objects.filter(freelancer=profile, status='hired', project__status='completed')
            .select_related('project__client__user')
            .order_by('-project__updated_at')
        )
        reviews = revealed(Rating.objects.filter(rated_user=profile.user)).select_related(
            'project', 'rated_by__client_profile', 'rated_by__freelancer_profile'
        ).order_by('-created_at')
        review_by_project = {review.project_id: review.score for review in reviews}

        card = freelancer_card(profile, request)
        card['phone'] = profile.phone if hired_by_me else None
        return Response({
            **card,
            'total_experience_years': work_experience_years(profile),
            'experience': ExperienceSerializer(profile.experiences.all(), many=True).data,
            'education': EducationSerializer(profile.educations.all(), many=True).data,
            'completed_projects': [
                {
                    'id': bid.project_id,
                    'title': bid.project.title,
                    'client_name': bid.project.client.company_name or bid.project.client.user.username,
                    'completed_at': bid.project.updated_at,
                    'skills': requirement_list(bid.project.extracted_requirements),
                    'rating': review_by_project.get(bid.project_id),
                }
                for bid in completed
            ],
            'reviews': RatingSerializer(reviews[:20], many=True).data,
        })

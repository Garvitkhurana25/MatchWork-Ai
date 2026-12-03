"""
Hire-gated mutual feedback.

- Rating opens only for a project that has a hired freelancer AND is completed.
- Only the two people involved can rate: the client rates the hired freelancer, the freelancer rates the client.
- Both rate independently ("simultaneously"). A review stays hidden from the other person until they have
  also submitted theirs, or 14 days have passed, so nobody can retaliate after reading the other review.
- Averages on profiles use visible (revealed) reviews only.
"""
from datetime import timedelta

from django.db.models import Avg, Count, Exists, OuterRef, Q
from django.utils import timezone
from rest_framework import mixins, permissions, serializers, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError

from .models import Bid, Project, Rating

REVEAL_AFTER = timedelta(days=14)


def revealed(queryset):
    """Keep ratings whose counterpart has also rated, or that are older than 14 days."""
    counterpart = Rating.objects.filter(
        project=OuterRef('project'), rated_by=OuterRef('rated_user'), rated_user=OuterRef('rated_by')
    )
    return queryset.annotate(answered=Exists(counterpart)).filter(
        Q(answered=True) | Q(created_at__lte=timezone.now() - REVEAL_AFTER)
    )


def rating_summary(user_id):
    data = revealed(Rating.objects.filter(rated_user_id=user_id)).aggregate(avg=Avg('score'), count=Count('id'))
    return {'rating_avg': round(data['avg'], 1) if data['avg'] else None, 'rating_count': data['count']}


def rating_partner(project, user):
    """Who this user may rate on this project, or an error message."""
    hired = project.bids.filter(status='hired').select_related('freelancer__user', 'project__client__user').first()
    if hired is None:
        return None, 'Ratings open only after a freelancer is hired for this project.'
    if project.status != 'completed':
        return None, 'Ratings open when the project is marked as completed.'
    client_user, freelancer_user = project.client.user, hired.freelancer.user
    if user.id == client_user.id:
        return freelancer_user, None
    if user.id == freelancer_user.id:
        return client_user, None
    return None, 'Only the client and the hired freelancer can rate this project.'


class RatingSerializer(serializers.ModelSerializer):
    project_title = serializers.ReadOnlyField(source='project.title')
    rated_by_name = serializers.SerializerMethodField()
    rated_by_role = serializers.ReadOnlyField(source='rated_by.role')

    class Meta:
        model = Rating
        fields = ['id', 'project', 'project_title', 'score', 'review_text', 'created_at', 'rated_by_name', 'rated_by_role']
        read_only_fields = ['created_at']

    def get_rated_by_name(self, obj):
        user = obj.rated_by
        profile = getattr(user, 'freelancer_profile', None)
        client = getattr(user, 'client_profile', None)
        return (profile and profile.display_name) or (client and client.company_name) or user.username

    def validate_score(self, value):
        if not 1 <= value <= 5:
            raise ValidationError('Choose between 1 and 5 stars.')
        return value


class RatingViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, viewsets.GenericViewSet):
    """
    POST /api/v1/ratings/                 {project, score, review_text}
    GET  /api/v1/ratings/?received=true   visible reviews about me
    GET  /api/v1/ratings/status/?project= what I can do on this project (see `status` action)
    """
    serializer_class = RatingSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        queryset = Rating.objects.select_related('project', 'rated_by__freelancer_profile', 'rated_by__client_profile')
        if self.request.query_params.get('received') == 'true':
            queryset = revealed(queryset.filter(rated_user=user))
        else:
            queryset = queryset.filter(rated_by=user)
        project_id = self.request.query_params.get('project')
        if project_id:
            queryset = queryset.filter(project_id=project_id)
        return queryset.order_by('-created_at')

    def perform_create(self, serializer):
        project = serializer.validated_data['project']
        partner, error = rating_partner(project, self.request.user)
        if error:
            raise PermissionDenied(error)
        if Rating.objects.filter(project=project, rated_by=self.request.user).exists():
            raise ValidationError({'detail': 'You have already submitted your review for this project.'})
        serializer.save(rated_by=self.request.user, rated_user=partner)


def rating_status(project, user):
    """State used by both UIs: can I rate, what did I give, and the other person's review once revealed."""
    partner, error = rating_partner(project, user)
    mine = Rating.objects.filter(project=project, rated_by=user).first()
    theirs = revealed(Rating.objects.filter(project=project, rated_user=user)).first() if partner else None
    waiting = bool(partner and not theirs and Rating.objects.filter(project=project, rated_user=user).exists())
    return {
        'can_rate': bool(partner) and mine is None,
        'blocked_reason': error,
        'partner_name': (getattr(getattr(partner, 'freelancer_profile', None), 'display_name', '') or
                         getattr(getattr(partner, 'client_profile', None), 'company_name', '') or
                         getattr(partner, 'username', None)) if partner else None,
        'my_rating': RatingSerializer(mine).data if mine else None,
        'their_rating': RatingSerializer(theirs).data if theirs else None,
        'their_rating_hidden': waiting,
    }

from rest_framework import serializers

from .matching import ProjectMatcher, freelancer_skills, requirement_list
from accounts.models import work_experience_years
from accounts.resume_parser import experience_level
from .ratings import rating_summary
from .models import Project, Bid, Rating, SkillTaxonomy


class ProjectSerializer(serializers.ModelSerializer):
    client_email = serializers.ReadOnlyField(source='client.user.email')
    client_name = serializers.SerializerMethodField()
    client_rating = serializers.SerializerMethodField()
    bids_count = serializers.SerializerMethodField()
    has_applied = serializers.SerializerMethodField()
    top_match = serializers.SerializerMethodField()
    hired_count = serializers.SerializerMethodField()
    # Clients send the skills they need as a list, e.g. ["React", "Django"]
    required_skills = serializers.ListField(
        child=serializers.CharField(max_length=50), required=False, max_length=20
    )

    class Meta:
        model = Project
        fields = '__all__'
        read_only_fields = ['client', 'extracted_requirements']

    def get_client_name(self, obj):
        return obj.client.company_name or obj.client.user.username

    def get_client_rating(self, obj):
        return rating_summary(obj.client.user_id)

    def get_bids_count(self, obj):
        # Uses the annotated value when the view provides it, so the list needs no extra query per row
        value = getattr(obj, 'num_bids', None)
        return value if value is not None else obj.bids.count()

    def get_hired_count(self, obj):
        value = getattr(obj, 'num_hired', None)
        return value if value is not None else obj.bids.filter(status='hired').count()

    def get_top_match(self, obj):
        value = getattr(obj, 'best_match', None)
        return round(value * 100) if value is not None else None

    def get_has_applied(self, obj):
        applied_ids = self.context.get('applied_ids')
        if applied_ids is not None:
            return obj.id in applied_ids
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        if not user or not user.is_authenticated or getattr(user, 'role', None) != 'freelancer':
            return False
        return obj.bids.filter(freelancer__user=user).exists()

    def validate_title(self, value):
        if len(value.strip()) < 5:
            raise serializers.ValidationError('Please write a title of at least 5 characters.')
        return value.strip()

    def validate_description_raw(self, value):
        if len(value.strip()) < 30:
            raise serializers.ValidationError('Please describe the work in at least 30 characters.')
        return value.strip()

    def validate_budget(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError('Budget cannot be negative.')
        return value

    def validate_required_skills(self, value):
        cleaned = []
        for skill in value:
            skill = skill.strip()
            if skill and skill.lower() not in {item.lower() for item in cleaned}:
                cleaned.append(skill)
        return cleaned

    def _apply_skills(self, validated_data):
        skills = validated_data.pop('required_skills', None)
        if skills is not None:
            validated_data['extracted_requirements'] = {'skills': skills}
        return validated_data

    def create(self, validated_data):
        return super().create(self._apply_skills(validated_data))

    def update(self, instance, validated_data):
        return super().update(instance, self._apply_skills(validated_data))

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data['required_skills'] = requirement_list(instance.extracted_requirements)
        return data


class BidSerializer(serializers.ModelSerializer):
    freelancer_email = serializers.ReadOnlyField(source='freelancer.user.email')
    project_title = serializers.ReadOnlyField(source='project.title')
    project_budget = serializers.ReadOnlyField(source='project.budget')
    project_status = serializers.ReadOnlyField(source='project.status')
    client_id = serializers.ReadOnlyField(source='project.client_id')
    client_name = serializers.SerializerMethodField()
    freelancer_profile = serializers.SerializerMethodField()
    live_match = serializers.SerializerMethodField()

    class Meta:
        model = Bid
        fields = '__all__'
        read_only_fields = ['freelancer', 'compatibility_score']

    def get_client_name(self, obj):
        client = obj.project.client
        return client.company_name or client.user.username

    def get_live_match(self, obj):
        """
        Match % recalculated from the freelancer's current resume skills, so it stays correct
        even if they uploaded or updated the resume after applying. Shown to clients only.
        """
        request = self.context.get('request')
        if getattr(getattr(request, 'user', None), 'role', None) == 'freelancer':
            return None
        cache = self.context.setdefault('_matchers', {})
        matcher = cache.get(obj.project_id) or cache.setdefault(obj.project_id, ProjectMatcher(obj.project))
        result = matcher.score(obj.freelancer)
        return {key: result[key] for key in ('match_score', 'matched_skills', 'missing_skills')}

    def get_freelancer_profile(self, obj):
        """Profile details shown to the client when reviewing a proposal."""
        request = self.context.get('request')
        if getattr(getattr(request, 'user', None), 'role', None) == 'freelancer':
            return None
        card = freelancer_card(obj.freelancer, request)
        # The phone number is only shared once the freelancer is hired
        if obj.status == 'hired':
            card['phone'] = obj.freelancer.phone
        return card

    def validate_proposal(self, value):
        if len(value.strip()) < 20:
            raise serializers.ValidationError('Please write at least 20 characters in your proposal.')
        return value.strip()

    def validate_bid_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError('Bid amount must be greater than zero.')
        return value

    def validate_delivery_time_days(self, value):
        if value < 1:
            raise serializers.ValidationError('Delivery time must be at least 1 day.')
        return value

    def validate(self, attrs):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        role = getattr(user, 'role', None)

        if role == 'freelancer':
            # Freelancers can never change the hiring status themselves
            attrs.pop('status', None)
        elif role == 'client' and self.instance is not None:
            # Clients may only change the status of a proposal, never its content
            attrs = {'status': attrs['status']} if 'status' in attrs else {}
            if not attrs:
                raise serializers.ValidationError({'status': 'Choose shortlisted, hired or rejected.'})
            return attrs

        if self.instance is None:
            project = attrs.get('project')
            if project is None:
                raise serializers.ValidationError({'project': 'Please choose a project.'})
            if project.status != 'open' or not project.is_active:
                raise serializers.ValidationError({'project': 'This project is no longer accepting proposals.'})
            if role == 'freelancer' and Bid.objects.filter(project=project, freelancer__user=user).exists():
                raise serializers.ValidationError({'project': 'You have already applied to this project.'})
        elif role == 'freelancer' and 'project' in attrs and attrs['project'] != self.instance.project:
            raise serializers.ValidationError({'project': 'The project of an application cannot be changed.'})

        return attrs


def media_url(request, file_field):
    if not file_field:
        return None
    url = file_field.url
    return request.build_absolute_uri(url) if request else url


def freelancer_card(profile, request):
    """Public summary of a freelancer, used by proposals and AI matches on the client side."""
    data = profile.extracted_skills if isinstance(profile.extracted_skills, dict) else {}
    # Resume years or the profile's experience entries, whichever is larger
    years = max(float(data.get('experience_years') or 0), work_experience_years(profile)) or None
    return {
        'id': profile.id,
        'name': profile.display_name or profile.user.username,
        'email': profile.user.email,
        'headline': profile.headline,
        'about': profile.about,
        'photo': media_url(request, profile.profile_photo),
        'resume': media_url(request, profile.resume_file),
        'hourly_rate': str(profile.hourly_rate) if profile.hourly_rate is not None else None,
        'skills': freelancer_skills(profile),
        'experience_years': years,
        'experience_level': experience_level(years) if years else None,
        **rating_summary(profile.user_id),
    }

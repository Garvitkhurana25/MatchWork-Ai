from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import ClientProfile, FreelancerProfile, Experience, Education, PayoutDetail
from .resume_parser import PDF_MAGIC, ZIP_MAGIC, analyse_resume
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer


User = get_user_model()

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    # Only these two roles can sign up from the website; admins are created with createsuperuser
    role = serializers.ChoiceField(choices=['client', 'freelancer'])

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'role']

    def create(self, validated_data):
        role = validated_data.pop('role')
        password = validated_data.pop('password')
        
        # User create karein
        user = User.objects.create_user(**validated_data)
        user.set_password(password)
        user.role = role
        user.save()

        # Role ke mutabiq respective Profile automatically generate ho jayegi
        if role == 'client':
            ClientProfile.objects.create(user=user)
        elif role == 'freelancer':
            FreelancerProfile.objects.create(user=user)

        return user

class FreelancerProfileSerializer(serializers.ModelSerializer):
    username = serializers.ReadOnlyField(source='user.username')
    email = serializers.ReadOnlyField(source='user.email')
    remove_photo = serializers.BooleanField(write_only=True, required=False)
    resume_size = serializers.SerializerMethodField()
    resume_analysis_error = serializers.SerializerMethodField()

    class Meta:
        model = FreelancerProfile
        fields = [
            'username', 'email', 'display_name', 'headline', 'about', 'phone',
            'profile_photo', 'remove_photo', 'hourly_rate', 'resume_file', 'resume_size',
            'resume_parsed_at', 'resume_analysis_error',
            'extracted_skills', 'profile_completeness_score', 'updated_at',
        ]
        read_only_fields = [
            'extracted_skills', 'profile_completeness_score', 'updated_at', 'resume_parsed_at',
        ]

    def get_resume_size(self, obj):
        if not obj.resume_file:
            return None
        try:
            return obj.resume_file.size
        except (FileNotFoundError, OSError):
            return None

    def get_resume_analysis_error(self, obj):
        return getattr(obj, '_resume_analysis_error', '')

    def validate_resume_file(self, file):
        if file is None:
            return file
        header = file.read(5)
        file.seek(0)
        name = file.name.lower()
        if name.endswith('.pdf') and header.startswith(PDF_MAGIC):
            return file
        if name.endswith('.docx') and header.startswith(ZIP_MAGIC):
            return file
        raise serializers.ValidationError('This file is not a valid PDF or DOCX resume.')

    def validate_profile_photo(self, file):
        if file is None:
            return file
        content_type = getattr(file, 'content_type', '') or ''
        if content_type and not content_type.startswith('image/'):
            raise serializers.ValidationError('Profile photo must be a JPG, PNG or WEBP image.')
        return file

    def validate_phone(self, value):
        cleaned = value.strip()
        allowed = set('+0123456789 -')
        if cleaned and (not set(cleaned) <= allowed or sum(ch.isdigit() for ch in cleaned) < 7):
            raise serializers.ValidationError('Enter a valid phone number, for example +91 98765 43210.')
        return cleaned

    def update(self, instance, validated_data):
        remove_photo = validated_data.pop('remove_photo', False)

        # Delete the old files from disk when they are replaced or removed
        if 'profile_photo' in validated_data or remove_photo:
            if instance.profile_photo:
                instance.profile_photo.delete(save=False)
            if remove_photo and 'profile_photo' not in validated_data:
                instance.profile_photo = None
        if 'resume_file' in validated_data and instance.resume_file:
            instance.resume_file.delete(save=False)

        for text_field in ('display_name', 'headline', 'about'):
            if text_field in validated_data:
                validated_data[text_field] = validated_data[text_field].strip()

        resume_changed = 'resume_file' in validated_data
        instance = super().update(instance, validated_data)

        # Read the new resume and extract skills and experience for AI matching
        if resume_changed:
            instance._resume_analysis_error = analyse_resume(instance)
            instance.save(update_fields=['resume_text', 'extracted_skills', 'resume_parsed_at'])

        # Completeness out of 100
        score = 0.0
        if instance.profile_photo:
            score += 15
        if instance.display_name:
            score += 10
        if instance.about or instance.headline:
            score += 15
        if instance.hourly_rate:
            score += 20
        if instance.resume_file:
            score += 25
        if (instance.extracted_skills or {}).get('skills'):
            score += 15
        instance.profile_completeness_score = score
        instance.save(update_fields=['profile_completeness_score'])
        return instance


User = get_user_model()

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        # Allow login using either email or username field seamlessly
        username_field = User.USERNAME_FIELD # Usually 'email' or 'username'
        
        # Check what the frontend sent
        login_identifier = attrs.get(username_field) or attrs.get('email') or attrs.get('username')
        password = attrs.get('password')

        if login_identifier and password:
            try:
                # Find the user by email or username
                kwargs = {username_field: login_identifier}
                user = User.objects.filter(**kwargs).first()
                
                if not user and 'email' in kwargs:
                    user = User.objects.filter(username=login_identifier).first()
                
                if user and user.check_password(password):
                    # Set the expected field for SimpleJWT validation
                    attrs[username_field] = getattr(user, username_field)
            except Exception:
                pass

        data = super().validate(attrs)
        
        # Map SimpleJWT's 'access' key to 'token' for your frontend Redux slice
        data['token'] = data.pop('access')
        
        # Attach user details
        data['user'] = {
            'id': self.user.id,
            'username': self.user.username,
            'email': self.user.email,
            'role': self.user.role,
        }
        return data

class ExperienceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Experience
        fields = ['id', 'designation', 'company_name', 'start_date', 'end_date', 'description']

    def validate(self, attrs):
        from datetime import date

        start = attrs.get('start_date', getattr(self.instance, 'start_date', None))
        end = attrs.get('end_date', getattr(self.instance, 'end_date', None))
        if start and start > date.today():
            raise serializers.ValidationError({'start_date': 'Start date cannot be in the future.'})
        if start and end and end < start:
            raise serializers.ValidationError({'end_date': 'End date must be after the start date.'})
        return attrs


class EducationSerializer(serializers.ModelSerializer):
    level_label = serializers.CharField(source='get_level_display', read_only=True)

    class Meta:
        model = Education
        fields = [
            'id', 'level', 'level_label', 'institution', 'board_or_degree',
            'start_year', 'end_year', 'score_type', 'score',
        ]

    def validate(self, attrs):
        get = lambda key: attrs.get(key, getattr(self.instance, key, None))  # noqa: E731
        start, end = get('start_year'), get('end_year')
        if start and not 1970 <= start <= 2100:
            raise serializers.ValidationError({'start_year': 'Enter a valid year.'})
        if start and end and end < start:
            raise serializers.ValidationError({'end_year': 'End year must be after the start year.'})
        score, score_type = get('score'), get('score_type')
        if score is not None:
            limit = 10 if score_type == 'cgpa' else 100
            if not 0 <= score <= limit:
                raise serializers.ValidationError({'score': f'Enter a value between 0 and {limit}.'})
        return attrs


class PayoutDetailSerializer(serializers.ModelSerializer):
    masked_account_number = serializers.SerializerMethodField()

    class Meta:
        model = PayoutDetail
        fields = ['account_holder_name', 'account_number', 'ifsc_code', 'branch_name', 'masked_account_number']
        extra_kwargs = {'account_number': {'write_only': True}}

    def get_masked_account_number(self, obj):
        return f'{"X" * max(len(obj.account_number) - 4, 0)}{obj.account_number[-4:]}'

    def validate_account_holder_name(self, value):
        if len(value.strip()) < 3:
            raise serializers.ValidationError('Enter the name exactly as on your bank account.')
        return value.strip()

    def validate_account_number(self, value):
        value = value.replace(' ', '')
        if not value.isdigit() or not 9 <= len(value) <= 18:
            raise serializers.ValidationError('Account number must be 9 to 18 digits.')
        return value

    def validate_ifsc_code(self, value):
        import re

        value = value.strip().upper()
        if not re.fullmatch(r'[A-Z]{4}0[A-Z0-9]{6}', value):
            raise serializers.ValidationError('IFSC must look like SBIN0001234 (11 characters, 5th is zero).')
        return value

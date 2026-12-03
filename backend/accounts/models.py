from django.contrib.auth.models import AbstractUser
from django.core.exceptions import ValidationError
from django.core.validators import FileExtensionValidator
from django.db import models


MAX_RESUME_SIZE = 2 * 1024 * 1024        # 2 MB
MAX_PHOTO_SIZE = 2 * 1024 * 1024         # 2 MB


def validate_resume_size(file):
    if file.size > MAX_RESUME_SIZE:
        raise ValidationError('Resume must be 2 MB or smaller.')


def validate_photo_size(file):
    if file.size > MAX_PHOTO_SIZE:
        raise ValidationError('Profile photo must be 2 MB or smaller.')

class User(AbstractUser):
    ROLE_CHOICES = (
        ('freelancer', 'Freelancer'),
        ('client', 'Client'),
        ('admin', 'Admin'),
    )
    
    # Override email to make it unique
    email = models.EmailField(unique=True)
    
    # Custom fields as per documentation
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    is_verified = models.BooleanField(default=False)

    # Use email for login instead of username
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username']

    def __str__(self):
        return self.email


class FreelancerProfile(models.Model):
    # Link to base User (1:1)
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='freelancer_profile')
    
    # NLP and core profile fields
    resume_file = models.FileField(
        upload_to='resumes/',
        null=True,
        blank=True,
        validators=[FileExtensionValidator(['pdf', 'docx']), validate_resume_size],
    )

    # Public profile details (shown like a WhatsApp / LinkedIn profile)
    profile_photo = models.FileField(
        upload_to='profile_photos/',
        null=True,
        blank=True,
        validators=[FileExtensionValidator(['jpg', 'jpeg', 'png', 'webp']), validate_photo_size],
    )
    display_name = models.CharField(max_length=60, blank=True, default='')
    headline = models.CharField(max_length=120, blank=True, default='')
    about = models.CharField(max_length=300, blank=True, default='')
    phone = models.CharField(max_length=20, blank=True, default='')
    extracted_skills = models.JSONField(default=dict, blank=True)
    resume_text = models.TextField(blank=True, default='')
    resume_parsed_at = models.DateTimeField(null=True, blank=True)
    profile_completeness_score = models.FloatField(default=0.0)
    hourly_rate = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user.email} - Freelancer"


class ClientProfile(models.Model):
    # Link to base User (1:1)
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='client_profile')
    
    company_name = models.CharField(max_length=255, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    # Company details shown on the client profile
    industry = models.CharField(max_length=80, blank=True, default='')
    website = models.URLField(blank=True, default='')
    city = models.CharField(max_length=80, blank=True, default='')
    country = models.CharField(max_length=80, blank=True, default='India')
    bio = models.TextField(max_length=1000, blank=True, default='')
    phone = models.CharField(max_length=20, blank=True, default='')
    logo = models.FileField(
        upload_to='client_logos/',
        null=True,
        blank=True,
        validators=[FileExtensionValidator(['jpg', 'jpeg', 'png', 'webp']), validate_photo_size],
    )
    # Set by an admin after checking the number (Django admin), not editable by the client
    phone_verified = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True, null=True)

    def __str__(self):
        return f"{self.user.email} - Client"


class PayoutDetail(models.Model):
    freelancer = models.OneToOneField(FreelancerProfile, on_delete=models.CASCADE, related_name='payout_detail')
    account_number = models.CharField(max_length=255) # Encrypted string in future
    ifsc_code = models.CharField(max_length=255)      # Encrypted string in future
    branch_name = models.CharField(max_length=255)
    account_holder_name = models.CharField(max_length=255)
    
    # Unlocked only when a project is Approved
    is_unlocked_for_project = models.ForeignKey('projects.Project', on_delete=models.SET_NULL, null=True, blank=True)

    def __str__(self):
        return f"Payout Details for {self.freelancer.user.email}"    

class Experience(models.Model):
    """One job in the freelancer's LinkedIn-style work history."""
    profile = models.ForeignKey(FreelancerProfile, on_delete=models.CASCADE, related_name='experiences')
    designation = models.CharField(max_length=120)
    company_name = models.CharField(max_length=150)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)  # empty = currently working here
    description = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['-start_date']

    def __str__(self):
        return f'{self.designation} at {self.company_name}'


class Education(models.Model):
    LEVELS = (
        ('10th', '10th (SSC)'),
        ('12th', '12th (HSC)'),
        ('diploma', 'Diploma'),
        ('bachelor', 'Bachelor Degree'),
        ('master', 'Master Degree'),
    )
    SCORE_TYPES = (('cgpa', 'CGPA'), ('percentage', 'Percentage'))

    profile = models.ForeignKey(FreelancerProfile, on_delete=models.CASCADE, related_name='educations')
    level = models.CharField(max_length=10, choices=LEVELS)
    institution = models.CharField(max_length=200)
    board_or_degree = models.CharField(max_length=150, blank=True, default='')  # e.g. GSEB, B.Sc. IT, MCA
    start_year = models.PositiveSmallIntegerField()
    end_year = models.PositiveSmallIntegerField(null=True, blank=True)  # empty = pursuing
    score_type = models.CharField(max_length=10, choices=SCORE_TYPES, default='percentage')
    score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)

    class Meta:
        ordering = ['-start_year']

    def __str__(self):
        return f'{self.get_level_display()} - {self.institution}'


def work_experience_years(profile):
    """Total years from the experience entries, counting overlapping jobs only once."""
    from datetime import date

    ranges = sorted((e.start_date, e.end_date or date.today()) for e in profile.experiences.all())
    total_days, current_start, current_end = 0, None, None
    for start, end in ranges:
        if current_end is None or start > current_end:
            if current_end is not None:
                total_days += (current_end - current_start).days
            current_start, current_end = start, end
        else:
            current_end = max(current_end, end)
    if current_end is not None:
        total_days += (current_end - current_start).days
    return round(total_days / 365.25, 1)

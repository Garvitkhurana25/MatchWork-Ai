from django.contrib.auth.models import AbstractUser
from django.db import models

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
    resume_file = models.FileField(upload_to='resumes/', null=True, blank=True)
    extracted_skills = models.JSONField(default=dict, blank=True)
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
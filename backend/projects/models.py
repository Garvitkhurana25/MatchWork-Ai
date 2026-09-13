from django.db import models
from accounts.models import ClientProfile, FreelancerProfile
from django.conf import settings

class Project(models.Model):
    STATUS_CHOICES = (
        ('open', 'Open'),
        ('in_progress', 'In Progress'),
        ('completed', 'Completed'),
    )

    client = models.ForeignKey(ClientProfile, on_delete=models.CASCADE, related_name='projects')
    title = models.CharField(max_length=255)
    description_raw = models.TextField()
    
    # Freelance Details added
    budget = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    is_active = models.BooleanField(default=True)
    
    # NLP output will be stored here
    extracted_requirements = models.JSONField(default=dict, blank=True)
    
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='open')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.title


class Bid(models.Model):  # Renamed from Application to Bid
    STATUS_CHOICES = (
        ('applied', 'Applied'),
        ('shortlisted', 'Shortlisted'),
        ('hired', 'Hired'),
        ('rejected', 'Rejected'),
    )

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='bids')
    freelancer = models.ForeignKey(FreelancerProfile, on_delete=models.CASCADE, related_name='bids')
    
    # Freelancer Proposal Details added
    proposal = models.TextField(default='')
    bid_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    delivery_time_days = models.IntegerField(default=1)
    
    # AI Engine will populate this
    compatibility_score = models.FloatField(null=True, blank=True)
    
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='applied')
    applied_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.freelancer.user.email} -> {self.project.title}"


class Rating(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='ratings')
    rated_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='given_ratings')
    rated_user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='received_ratings')
    score = models.IntegerField() # Expecting 1-5
    review_text = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Rating for {self.rated_user} by {self.rated_by} - {self.score}/5"


class SkillTaxonomy(models.Model):
    skill_name = models.CharField(max_length=255, unique=True)
    category = models.CharField(max_length=255) # e.g., Frontend, Backend, Design
    synonyms = models.JSONField(default=list, blank=True) # For NLP normalization

    def __str__(self):
        return self.skill_name
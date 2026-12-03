from django.urls import path
from .views import EducationViewSet, ExperienceViewSet, FreelancerProfileView, PayoutDetailView, FreelancerResumeView, RegisterView, LoginView  
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('profile/', FreelancerProfileView.as_view(), name='profile-detail'),
    path('profile/update/', FreelancerProfileView.as_view(), name='profile-update'),
    path('payout/', PayoutDetailView.as_view(), name='payout'),
    path('freelancers/me/resume/', FreelancerResumeView.as_view(), name='freelancer-resume'),
]

router = DefaultRouter()
router.register(r'experience', ExperienceViewSet, basename='experience')
router.register(r'education', EducationViewSet, basename='education')
urlpatterns += router.urls

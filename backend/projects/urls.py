from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .client_profile import MyClientProfileView, PublicClientProfileView
from .escrow import ApproveCompletionView, EscrowView, PaymentListView, RecordPaymentView, VerifyPaymentView
from .views import (
    BidViewSet, FreelancerJobFeedView, FreelancerPublicProfileView, ProjectViewSet, RatingViewSet, SkillListView,
)

router = DefaultRouter()
router.register(r'projects', ProjectViewSet)
router.register(r'bids', BidViewSet)
router.register(r'ratings', RatingViewSet, basename='rating')

urlpatterns = [
    path('freelancers/<int:profile_id>/profile/', FreelancerPublicProfileView.as_view(), name='freelancer-public-profile'),
    path('projects/<int:pk>/escrow/', EscrowView.as_view(), name='project-escrow'),
    path('projects/<int:pk>/payments/', RecordPaymentView.as_view(), name='project-payments'),
    path('projects/<int:pk>/approve-completion/', ApproveCompletionView.as_view(), name='project-approve'),
    path('payments/', PaymentListView.as_view(), name='payment-list'),
    path('payments/<int:payment_id>/verify/', VerifyPaymentView.as_view(), name='payment-verify'),
    path('client/profile/', MyClientProfileView.as_view(), name='my-client-profile'),
    path('clients/<int:client_id>/profile/', PublicClientProfileView.as_view(), name='public-client-profile'),
    path('skills/', SkillListView.as_view(), name='skill-list'),
    path('freelancer/job-feed/', FreelancerJobFeedView.as_view(), name='freelancer-job-feed'),
    path('', include(router.urls)),
]
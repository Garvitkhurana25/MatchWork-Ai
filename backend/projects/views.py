from rest_framework import viewsets, permissions
from .models import Project, Bid
from .serializers import ProjectSerializer, BidSerializer

class ProjectViewSet(viewsets.ModelViewSet):
    queryset = Project.objects.all().order_by('-created_at')
    serializer_class = ProjectSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

class BidViewSet(viewsets.ModelViewSet):
    queryset = Bid.objects.all().order_by('-applied_at')
    serializer_class = BidSerializer
    permission_classes = [permissions.IsAuthenticated]
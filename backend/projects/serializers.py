from rest_framework import serializers
from .models import Project, Bid, Rating, SkillTaxonomy

class ProjectSerializer(serializers.ModelSerializer):
    client_email = serializers.ReadOnlyField(source='client.user.email')
    
    class Meta:
        model = Project
        fields = '__all__'

class BidSerializer(serializers.ModelSerializer):
    freelancer_email = serializers.ReadOnlyField(source='freelancer.user.email')
    
    class Meta:
        model = Bid
        fields = '__all__'
from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import ClientProfile, FreelancerProfile

User = get_user_model()

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    role = serializers.CharField(required=True)  # 'client', 'freelancer', or 'admin'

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
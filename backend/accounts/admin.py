from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin

from .models import ClientProfile, FreelancerProfile, PayoutDetail, User

admin.site.site_header = 'MatchWork-AI Administration'
admin.site.site_title = 'MatchWork-AI Admin'


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    """Approve (verify), suspend / reactivate and delete users. Suspended users cannot log in."""
    list_display = ('email', 'username', 'role', 'is_verified', 'is_active', 'date_joined')
    list_filter = ('role', 'is_verified', 'is_active')
    search_fields = ('email', 'username')
    ordering = ('-date_joined',)
    fieldsets = DjangoUserAdmin.fieldsets + (('MatchWork', {'fields': ('role', 'is_verified')}),)
    add_fieldsets = DjangoUserAdmin.add_fieldsets + (('MatchWork', {'fields': ('email', 'role')}),)
    actions = ['approve_users', 'suspend_users', 'activate_users']

    def save_model(self, request, obj, form, change):
        if obj.is_superuser and not obj.role:
            obj.role = 'admin'  # lets superusers log in to the React admin panel
        super().save_model(request, obj, form, change)

    @admin.action(description='Approve (verify) selected users')
    def approve_users(self, request, queryset):
        self.message_user(request, f'{queryset.update(is_verified=True)} user(s) approved.')

    @admin.action(description='Suspend selected users')
    def suspend_users(self, request, queryset):
        n = queryset.exclude(pk=request.user.pk).exclude(is_superuser=True).update(is_active=False)
        self.message_user(request, f'{n} user(s) suspended.')

    @admin.action(description='Reactivate selected users')
    def activate_users(self, request, queryset):
        self.message_user(request, f'{queryset.update(is_active=True)} user(s) reactivated.')


@admin.register(FreelancerProfile)
class FreelancerProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'display_name', 'headline', 'hourly_rate', 'profile_completeness_score')
    search_fields = ('user__email', 'display_name')


admin.site.register(PayoutDetail)


@admin.register(ClientProfile)
class ClientProfileAdmin(admin.ModelAdmin):
    """Admins verify client phone numbers here (tick "Phone verified")."""
    list_display = ('user', 'company_name', 'industry', 'city', 'phone', 'phone_verified')
    list_editable = ('phone_verified',)
    search_fields = ('company_name', 'user__email')

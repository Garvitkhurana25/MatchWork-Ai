from django.contrib import admin
from django.utils import timezone

from .models import Bid, Payment, Project, Rating, SkillTaxonomy


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    """Moderate posted jobs: hide an open job from the feed, or restore it."""
    list_display = ('title', 'client', 'budget', 'status', 'is_active', 'created_at')
    list_filter = ('status', 'is_active')
    search_fields = ('title', 'client__user__email')
    date_hierarchy = 'created_at'
    list_select_related = ('client__user',)
    actions = ['hide_jobs', 'restore_jobs']

    @admin.action(description='Hide selected open jobs')
    def hide_jobs(self, request, queryset):
        self.message_user(request, f"{queryset.filter(status='open').update(is_active=False)} job(s) hidden.")

    @admin.action(description='Restore selected open jobs')
    def restore_jobs(self, request, queryset):
        self.message_user(request, f"{queryset.filter(status='open').update(is_active=True)} job(s) restored.")


@admin.register(Bid)
class BidAdmin(admin.ModelAdmin):
    list_display = ('project', 'freelancer', 'bid_amount', 'delivery_time_days', 'compatibility_score', 'status', 'applied_at')
    list_filter = ('status',)
    search_fields = ('project__title', 'freelancer__user__email')
    list_select_related = ('project', 'freelancer__user')
    actions = ['reject_bids']

    @admin.action(description='Reject selected bids')
    def reject_bids(self, request, queryset):
        self.message_user(request, f"{queryset.exclude(status='hired').update(status='rejected')} bid(s) rejected.")


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    """UTR transactions are an audit trail: amounts/UTRs are read-only and records cannot be deleted."""
    list_display = ('project', 'kind', 'amount', 'utr_number', 'method', 'status', 'paid_on', 'submitted_at')
    list_filter = ('status', 'kind', 'method')
    search_fields = ('utr_number', 'project__title', 'project__client__user__email')
    date_hierarchy = 'submitted_at'
    list_select_related = ('project',)
    readonly_fields = ('project', 'kind', 'amount', 'utr_number', 'paid_on', 'method', 'client_note', 'submitted_at')
    actions = ['mark_received', 'mark_not_received']

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    @admin.action(description='Mark selected as received')
    def mark_received(self, request, queryset):
        self.message_user(request, f'{queryset.update(status="received", verified_at=timezone.now())} payment(s) marked received.')

    @admin.action(description='Mark selected as NOT received')
    def mark_not_received(self, request, queryset):
        self.message_user(request, f'{queryset.update(status="not_received", verified_at=None)} payment(s) marked not received.')


admin.site.register(Rating)
admin.site.register(SkillTaxonomy)

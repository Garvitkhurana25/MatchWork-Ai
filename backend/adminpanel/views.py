"""Admin panel API (/api/v1/admin/...): analytics, moderation lists + actions, report export."""
from datetime import datetime, time, timedelta

from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncMonth
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from projects.models import Bid, Payment, Project


class IsPlatformAdmin(BasePermission):
    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and (u.is_superuser or u.role == 'admin'))


def platform_users():
    return User.objects.filter(is_superuser=False).exclude(role='admin')


# ---------- analytics ----------
def _last_months(n=6):
    d, out = timezone.now().date().replace(day=1), []
    for _ in range(n):
        out.append(d)
        d = (d - timedelta(days=1)).replace(day=1)
    return out[::-1]


def analytics():
    u = platform_users().aggregate(
        total=Count('id'), clients=Count('id', filter=Q(role='client')),
        freelancers=Count('id', filter=Q(role='freelancer')),
        suspended=Count('id', filter=Q(is_active=False)), unverified=Count('id', filter=Q(is_verified=False)),
    )
    p = Project.objects.aggregate(
        total=Count('id'),
        open=Count('id', filter=Q(status='open', is_active=True)),
        in_progress=Count('id', filter=Q(status='in_progress')),
        completed=Count('id', filter=Q(status='completed')),
        hidden=Count('id', filter=Q(is_active=False) & ~Q(status='completed')),
    )
    p['active'] = p['open'] + p['in_progress']
    t = Payment.objects.aggregate(
        count=Count('id'),
        volume=Sum('amount', filter=Q(status='received')),
        pending=Sum('amount', filter=Q(status='submitted')),
        disputed=Count('id', filter=Q(status='not_received')),
    )
    t['volume'], t['pending'] = float(t['volume'] or 0), float(t['pending'] or 0)

    months = _last_months()
    start = timezone.make_aware(datetime.combine(months[0], time.min))
    signups = dict(platform_users().filter(date_joined__gte=start).annotate(m=TruncMonth('date_joined'))
                   .values_list('m').annotate(c=Count('id')))
    volume = dict(Payment.objects.filter(status='received', submitted_at__gte=start)
                  .annotate(m=TruncMonth('submitted_at')).values_list('m').annotate(s=Sum('amount')))
    by_key = lambda d, m: next((v for k, v in d.items() if k.date() == m), 0)
    monthly = [{'month': m.strftime('%b %Y'), 'signups': by_key(signups, m), 'volume': float(by_key(volume, m))}
               for m in months]
    return {'users': u, 'projects': p, 'transactions': t, 'bids': Bid.objects.aggregate(
        total=Count('id'), hired=Count('id', filter=Q(status='hired'))), 'monthly': monthly}


class StatsView(APIView):
    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        return Response(analytics())


# ---------- moderation: rows ----------
def _name(u):
    fp, cp = getattr(u, 'freelancer_profile', None), getattr(u, 'client_profile', None)
    return (fp and fp.display_name) or (cp and cp.company_name) or u.username


def user_row(u):
    return {'id': u.id, 'name': _name(u), 'email': u.email, 'role': u.role, 'is_verified': u.is_verified,
            'is_active': u.is_active, 'joined': u.date_joined, 'last_login': u.last_login}


def project_row(p):
    return {'id': p.id, 'title': p.title, 'client': p.client.user.email, 'budget': p.budget, 'status': p.status,
            'hidden': not p.is_active and p.status != 'completed', 'bids': p.bid_count, 'created': p.created_at}


def bid_row(b):
    return {'id': b.id, 'project': b.project.title, 'freelancer': b.freelancer.user.email, 'amount': b.bid_amount,
            'days': b.delivery_time_days, 'score': b.compatibility_score, 'status': b.status, 'applied': b.applied_at}


def payment_row(p):
    return {'id': p.id, 'project': p.project.title, 'client': p.project.client.user.email, 'kind': p.kind,
            'amount': p.amount, 'utr': p.utr_number, 'method': p.method, 'status': p.status, 'paid_on': p.paid_on,
            'submitted': p.submitted_at, 'note': p.freelancer_note}


def _users_qs():
    return platform_users().select_related('freelancer_profile', 'client_profile').order_by('-date_joined')


# kind -> (queryset, search fields, status filters, row serializer, model)
KINDS = {
    'users': dict(
        qs=_users_qs, model=User, row=user_row, search=['email', 'username'],
        status={'active': Q(is_active=True), 'suspended': Q(is_active=False), 'unverified': Q(is_verified=False)}),
    'projects': dict(
        qs=lambda: Project.objects.select_related('client__user').annotate(bid_count=Count('bids')).order_by('-created_at'),
        model=Project, row=project_row, search=['title', 'client__user__email'],
        status={'open': Q(status='open'), 'in_progress': Q(status='in_progress'), 'completed': Q(status='completed'),
                'hidden': Q(is_active=False) & ~Q(status='completed')}),
    'bids': dict(
        qs=lambda: Bid.objects.select_related('project', 'freelancer__user').order_by('-applied_at'),
        model=Bid, row=bid_row, search=['project__title', 'freelancer__user__email'],
        status={s: Q(status=s) for s in ('applied', 'shortlisted', 'hired', 'rejected')}),
    'payments': dict(
        qs=lambda: Payment.objects.select_related('project__client__user').order_by('-submitted_at'),
        model=Payment, row=payment_row, search=['utr_number', 'project__title', 'project__client__user__email'],
        status={s: Q(status=s) for s in ('submitted', 'received', 'not_received')}),
}


def filtered(kind, params):
    cfg = KINDS[kind]
    qs = cfg['qs']()
    if kind == 'users' and params.get('role') in ('client', 'freelancer'):
        qs = qs.filter(role=params['role'])
    if params.get('status') in cfg['status']:
        qs = qs.filter(cfg['status'][params['status']])
    q = (params.get('q') or '').strip()
    if q:
        qs = qs.filter(Q(*[Q(**{f'{f}__icontains': q}) for f in cfg['search']], _connector=Q.OR))
    return qs


class ListView(APIView):
    """GET /admin/<users|projects|bids|payments>/?q=&status=&role=&offset=&limit="""
    permission_classes = [IsPlatformAdmin]

    def get(self, request, kind):
        if kind not in KINDS:
            return Response({'detail': 'Unknown list.'}, status=404)
        qs = filtered(kind, request.query_params)
        try:
            offset, limit = max(int(request.query_params.get('offset', 0)), 0), min(int(request.query_params.get('limit', 25)), 100)
        except ValueError:
            offset, limit = 0, 25
        return Response({'count': qs.count(), 'results': [KINDS[kind]['row'](o) for o in qs[offset:offset + limit]]})


# ---------- moderation: actions ----------
# kind -> action -> field updates. "delete" is handled separately (and guarded).
ACTIONS = {
    'users': {'approve': {'is_verified': True}, 'suspend': {'is_active': False}, 'activate': {'is_active': True}},
    'projects': {'hide': {'is_active': False}, 'restore': {'is_active': True}},
    'bids': {'reject': {'status': 'rejected'}},
    'payments': {'mark_received': {'status': 'received'}, 'mark_not_received': {'status': 'not_received'}},
}


def blocked_reason(kind, obj, action, actor):
    """Return a message when the action must not run, else None."""
    if kind == 'users' and (obj.pk == actor.pk or obj.is_superuser or obj.role == 'admin'):
        return 'Admin accounts cannot be changed from here.'
    if kind == 'payments' and action == 'delete':
        return 'Payment records are kept for audit and cannot be deleted.'
    if kind == 'projects' and action in ('hide', 'restore') and obj.status != 'open':
        return 'Only open jobs can be hidden or restored.'
    if action == 'delete':
        if kind == 'users' and Payment.objects.filter(
                Q(project__client__user=obj) | Q(project__bids__freelancer__user=obj, project__bids__status='hired')).exists():
            return 'This user has payment records. Suspend the account instead of deleting it.'
        if kind == 'projects' and obj.payments.exists():
            return 'This project has payment records and cannot be deleted.'
        if kind == 'bids' and obj.status == 'hired':
            return 'A hired bid cannot be deleted.'
    return None


class ActionView(APIView):
    """POST /admin/<kind>/<id>/action/  {"action": "suspend"}"""
    permission_classes = [IsPlatformAdmin]

    def post(self, request, kind, pk):
        if kind not in KINDS:
            return Response({'detail': 'Unknown list.'}, status=404)
        action = request.data.get('action')
        if action != 'delete' and action not in ACTIONS[kind]:
            return Response({'detail': 'Unknown action.'}, status=400)
        obj = get_object_or_404(KINDS[kind]['model'], pk=pk)
        reason = blocked_reason(kind, obj, action, request.user)
        if reason:
            return Response({'detail': reason}, status=409)
        if action == 'delete':
            obj.delete()
        else:
            for field, value in ACTIONS[kind][action].items():
                setattr(obj, field, value)
            if kind == 'payments':
                obj.verified_at = timezone.now() if action == 'mark_received' else None
            obj.save()
        return Response({'ok': True, 'action': action})


# ---------- reports ----------
class ExportView(APIView):
    """GET /admin/export/?report=analytics|users|transactions&fmt=xlsx|pdf"""
    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        try:
            from .exports import REPORTS, render
        except ImportError as e:  # openpyxl / reportlab not installed in this environment
            return Response({'detail': f'Missing Python package "{e.name}". Run: pip install -r requirements.txt'}, status=500)

        report, fmt = request.query_params.get('report'), request.query_params.get('fmt', 'xlsx')
        if report not in REPORTS or fmt not in ('xlsx', 'pdf'):
            return Response({'detail': 'Choose report analytics/users/transactions and fmt xlsx/pdf.'}, status=400)
        title, sections = REPORTS[report]()
        return render(title, sections, fmt, f'matchwork_{report}_{timezone.now():%Y%m%d}.{fmt}')

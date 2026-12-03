"""
Escrow-style payment workflow (money moves by bank transfer / UPI outside the platform; the platform records it).

1. Hire      -> the client can see the hired freelancer's bank details for this project.
2. Advance   -> optional; the allowed share of the agreed amount depends on the freelancer's rating.
3. Pay + UTR -> the client records each transfer with its UTR / transaction reference.
4. Verify    -> the freelancer checks the bank statement and marks it Received or Not received.
5. Close     -> the project completes only when BOTH sides approve. The freelancer can approve
                once the full agreed amount is confirmed as received.
"""
import re
from datetime import date
from decimal import Decimal

from django.db import IntegrityError, transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework import permissions, serializers
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Payment, Project
from .ratings import rating_summary

UTR_PATTERN = re.compile(r'^[A-Z0-9]{12,22}$')  # UPI/IMPS 12 digits, NEFT 16, RTGS 22


def advance_policy(freelancer_user_id):
    """Maximum advance (% of agreed amount) the client may pay, based on the freelancer's rating."""
    summary = rating_summary(freelancer_user_id)
    avg, count = summary['rating_avg'], summary['rating_count']
    if not count:
        percent, reason = 20, 'New freelancer with no reviews yet'
    elif avg >= 4.5:
        percent, reason = 50, f'Excellent rating ({avg} from {count} reviews)'
    elif avg >= 4:
        percent, reason = 40, f'Very good rating ({avg} from {count} reviews)'
    elif avg >= 3:
        percent, reason = 25, f'Average rating ({avg} from {count} reviews)'
    else:
        percent, reason = 10, f'Low rating ({avg} from {count} reviews)'
    return {'max_percent': percent, 'reason': reason, **summary}


def mask(number):
    return f'{"X" * max(len(number) - 4, 0)}{number[-4:]}' if number else ''


class PaymentSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source='get_kind_display', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    project_title = serializers.ReadOnlyField(source='project.title')

    class Meta:
        model = Payment
        fields = [
            'id', 'project', 'project_title', 'kind', 'kind_label', 'amount', 'utr_number', 'paid_on', 'method',
            'client_note', 'status', 'status_label', 'freelancer_note', 'submitted_at', 'verified_at',
        ]
        # kind is decided by the server: advance (if requested and allowed), final (clears the balance) or part payment
        read_only_fields = ['project', 'kind', 'status', 'freelancer_note', 'submitted_at', 'verified_at']

    def validate_utr_number(self, value):
        value = re.sub(r'[\s-]', '', value).upper()
        if not UTR_PATTERN.match(value):
            raise ValidationError('Enter the 12 to 22 character UTR / transaction reference from your bank or UPI app.')
        if Payment.objects.filter(utr_number=value).exclude(status='not_received').exists():
            raise ValidationError('This UTR has already been submitted.')
        return value

    def validate_paid_on(self, value):
        if value > date.today():
            raise ValidationError('Payment date cannot be in the future.')
        return value

    def validate_amount(self, value):
        if value <= 0:
            raise ValidationError('Amount must be greater than zero.')
        return value


def hired_bid(project):
    return project.bids.filter(status='hired').select_related('freelancer__user').first()


def participant_role(project, user, bid):
    if user.id == project.client.user_id:
        return 'client'
    if bid and user.id == bid.freelancer.user_id:
        return 'freelancer'
    raise PermissionDenied('Only the client and the hired freelancer can see payments for this project.')


def totals(project, agreed):
    sums = {row['status']: row['total'] for row in project.payments.values('status').annotate(total=Sum('amount'))}
    received = sums.get('received') or Decimal('0')
    pending = sums.get('submitted') or Decimal('0')
    return {
        'agreed': agreed,
        'received': received,
        'pending': pending,
        'balance': max(agreed - received - pending, Decimal('0')),
        'fully_paid': received >= agreed,
    }


def escrow_state(project, user):
    bid = hired_bid(project)
    if bid is None:
        raise ValidationError({'detail': 'Payments start after a freelancer is hired for this project.'})
    role = participant_role(project, user, bid)
    money = totals(project, bid.bid_amount)
    payout = getattr(bid.freelancer, 'payout_detail', None)
    policy = advance_policy(bid.freelancer.user_id)
    has_advance = project.payments.filter(kind='advance').exclude(status='not_received').exists()
    any_payment = project.payments.exclude(status='not_received').exists()

    bank = None
    if payout:
        bank = {
            'account_holder_name': payout.account_holder_name,
            # Full number only for the client of this project; the freelancer sees their own details masked
            'account_number': payout.account_number if role == 'client' else mask(payout.account_number),
            'ifsc_code': payout.ifsc_code,
            'branch_name': payout.branch_name,
        }

    in_progress = project.status == 'in_progress'
    return {
        'role': role,
        'project_status': project.status,
        'freelancer_name': bid.freelancer.display_name or bid.freelancer.user.username,
        'client_name': project.client.company_name or project.client.user.username,
        'bank_details': bank,
        'money': {key: str(value) if isinstance(value, Decimal) else value for key, value in money.items()},
        'advance': {
            **policy,
            'max_amount': str((bid.bid_amount * policy['max_percent'] / 100).quantize(Decimal('1'))),
            'available': in_progress and not has_advance and not any_payment and bank is not None,
        },
        'payments': PaymentSerializer(project.payments.all(), many=True).data,
        'approvals': {
            'client': project.client_approved_at,
            'freelancer': project.freelancer_approved_at,
            'can_client_approve': role == 'client' and in_progress and not project.client_approved_at,
            'can_freelancer_approve': (
                role == 'freelancer' and in_progress and not project.freelancer_approved_at
                and money['fully_paid'] and money['pending'] == 0
            ),
        },
    }


def _project(pk):
    project = Project.objects.select_related('client__user').filter(pk=pk).first()
    if project is None:
        raise ValidationError({'detail': 'Project not found.'})
    return project


class EscrowView(APIView):
    """GET /api/v1/projects/<id>/escrow/  everything both sides need for the payment workflow"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        return Response(escrow_state(_project(pk), request.user))


class RecordPaymentView(APIView):
    """POST /api/v1/projects/<id>/payments/  client records a transfer: {amount, utr_number, paid_on, method, client_note, kind?}"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        project = _project(pk)
        state = escrow_state(project, request.user)
        if state['role'] != 'client':
            raise PermissionDenied('Only the client records payments.')
        if project.status != 'in_progress':
            raise ValidationError({'detail': 'Payments can be recorded only while the project is in progress.'})
        if not state['bank_details']:
            raise ValidationError({'detail': 'The freelancer has not added bank details yet.'})

        serializer = PaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        amount = serializer.validated_data['amount']
        balance = Decimal(state['money']['balance'])
        if amount > balance:
            raise ValidationError({'amount': f'Only ₹{balance:.0f} is left to pay (including payments awaiting confirmation).'})

        if request.data.get('kind') == 'advance':
            if not state['advance']['available']:
                raise ValidationError({'kind': 'An advance can only be the first payment on the project.'})
            if amount > Decimal(state['advance']['max_amount']):
                raise ValidationError({'amount': f'Advance for this freelancer is limited to ₹{state["advance"]["max_amount"]} '
                                                 f'({state["advance"]["max_percent"]}%).'})
            kind = 'advance'
        else:
            kind = 'final' if amount == balance else 'milestone'

        try:
            payment = serializer.save(project=project, kind=kind)
        except IntegrityError:
            raise ValidationError({'utr_number': 'This UTR has already been submitted for this project.'})
        return Response(PaymentSerializer(payment).data, status=201)


class VerifyPaymentView(APIView):
    """POST /api/v1/payments/<id>/verify/  freelancer: {"received": true} or {"received": false, "note": "..."}"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, payment_id):
        payment = Payment.objects.select_related('project__client__user').filter(pk=payment_id).first()
        if payment is None:
            raise ValidationError({'detail': 'Payment not found.'})
        bid = hired_bid(payment.project)
        if participant_role(payment.project, request.user, bid) != 'freelancer':
            raise PermissionDenied('Only the freelancer who receives the money can confirm it.')
        if payment.status != 'submitted':
            raise ValidationError({'detail': 'This payment has already been checked.'})

        received = request.data.get('received') in (True, 'true', '1', 1)
        note = (request.data.get('note') or '').strip()[:300]
        if not received and not note:
            raise ValidationError({'note': 'Tell the client what you see, e.g. "No credit with this UTR on 12 Oct".'})
        payment.status = 'received' if received else 'not_received'
        payment.freelancer_note = note
        payment.verified_at = timezone.now()
        payment.save(update_fields=['status', 'freelancer_note', 'verified_at'])
        return Response(PaymentSerializer(payment).data)


class PaymentListView(APIView):
    """GET /api/v1/payments/?status=submitted  payments on my projects (client) or paid to me (freelancer)"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        queryset = Payment.objects.select_related('project')
        if getattr(user, 'role', None) == 'freelancer':
            queryset = queryset.filter(project__bids__status='hired', project__bids__freelancer__user=user)
        else:
            queryset = queryset.filter(project__client__user=user)
        status_value = request.query_params.get('status')
        if status_value:
            queryset = queryset.filter(status=status_value)
        return Response(PaymentSerializer(queryset.distinct()[:50], many=True).data)


class ApproveCompletionView(APIView):
    """POST /api/v1/projects/<id>/approve-completion/  each side approves; both approvals close the project"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        project = _project(pk)
        state = escrow_state(project, request.user)
        approvals = state['approvals']
        if state['role'] == 'client':
            if not approvals['can_client_approve']:
                raise ValidationError({'detail': 'You have already approved, or the project is not in progress.'})
            project.client_approved_at = timezone.now()
        else:
            if not approvals['can_freelancer_approve']:
                raise ValidationError({'detail': 'You can approve after the full agreed amount is confirmed as received.'})
            project.freelancer_approved_at = timezone.now()

        with transaction.atomic():
            fields = ['client_approved_at', 'freelancer_approved_at', 'updated_at']
            if project.client_approved_at and project.freelancer_approved_at:
                project.status, project.is_active = 'completed', False
                fields += ['status', 'is_active']
            project.save(update_fields=fields)
        return Response(escrow_state(project, request.user))

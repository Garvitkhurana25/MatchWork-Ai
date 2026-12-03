"""Report builders + Excel (openpyxl) / PDF (reportlab) renderers.

A report is (title, sections) where a section is (heading, headers, rows).
"""
from io import BytesIO

from django.http import HttpResponse
from django.utils import timezone
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from accounts.models import User
from projects.models import Payment

from .views import analytics, platform_users


def _d(value, fmt='%d %b %Y %H:%M'):
    return timezone.localtime(value).strftime(fmt) if value and hasattr(value, 'hour') else (value.strftime('%d %b %Y') if value else '')


# ---------- report builders ----------
def analytics_report():
    a = analytics()
    u, p, t, b = a['users'], a['projects'], a['transactions'], a['bids']
    summary = [
        ('Total users', u['total']), ('Clients', u['clients']), ('Freelancers', u['freelancers']),
        ('Suspended users', u['suspended']), ('Unverified users', u['unverified']),
        ('Total projects', p['total']), ('Active projects (open + in progress)', p['active']),
        ('Completed projects', p['completed']), ('Hidden by admin', p['hidden']),
        ('Total bids', b['total']), ('Hired bids', b['hired']),
        ('Payments recorded', t['count']), ('Confirmed transaction volume (INR)', t['volume']),
        ('Awaiting confirmation (INR)', t['pending']), ('Disputed payments (not received)', t['disputed']),
    ]
    trend = [(m['month'], m['signups'], m['volume']) for m in a['monthly']]
    return 'System Analytics Report', [
        ('Platform summary', ['Metric', 'Value'], summary),
        ('Last 6 months', ['Month', 'New users', 'Confirmed volume (INR)'], trend),
    ]


def users_report():
    rows = [(u.id, u.email, u.username, u.role.title(), 'Yes' if u.is_verified else 'No',
             'Active' if u.is_active else 'Suspended', _d(u.date_joined), _d(u.last_login))
            for u in platform_users().order_by('role', '-date_joined')]
    return 'User List', [('Users', ['ID', 'Email', 'Username', 'Role', 'Verified', 'Status', 'Joined', 'Last login'], rows)]


def transactions_report():
    rows = [(p.id, p.project.title, p.project.client.user.email, p.get_kind_display(), float(p.amount), p.utr_number,
             p.method, p.get_status_display(), _d(p.paid_on), _d(p.submitted_at))
            for p in Payment.objects.select_related('project__client__user').order_by('-submitted_at')]
    return 'Transaction History', [('Payments (UTR)', ['ID', 'Project', 'Client', 'Type', 'Amount (INR)', 'UTR', 'Method', 'Status', 'Paid on', 'Recorded'], rows)]


REPORTS = {'analytics': analytics_report, 'users': users_report, 'transactions': transactions_report}


# ---------- renderers ----------
def _xlsx(title, sections):
    wb = Workbook()
    wb.remove(wb.active)
    for heading, headers, rows in sections:
        ws = wb.create_sheet(heading[:31])
        ws.append(headers)
        for c in ws[1]:
            c.font, c.fill = Font(bold=True, color='FFFFFF'), PatternFill('solid', fgColor='4F46E5')
            c.alignment = Alignment(horizontal='center')
        for row in rows:
            ws.append(list(row))
        for row in ws.iter_rows(min_row=2):
            for c in row:
                if isinstance(c.value, str) and c.value.startswith('='):
                    c.data_type = 's'  # user-entered text must never run as a spreadsheet formula
        for i, col in enumerate(ws.columns, 1):
            ws.column_dimensions[get_column_letter(i)].width = min(max(len(str(c.value or '')) for c in col) + 3, 50)
        ws.freeze_panes = 'A2'
    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue(), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'


def _pdf(title, sections):
    buf, styles = BytesIO(), getSampleStyleSheet()
    doc = SimpleDocTemplate(buf, pagesize=landscape(A4), leftMargin=24, rightMargin=24, topMargin=28, bottomMargin=28, title=title)
    story = [Paragraph(f'MatchWork-AI - {title}', styles['Title']),
             Paragraph(f'Generated {timezone.localtime():%d %b %Y, %H:%M %Z}', styles['Normal']), Spacer(1, 14)]
    for heading, headers, rows in sections:
        story.append(Paragraph(heading, styles['Heading2']))
        cell = lambda v: (f'{v:,.2f}' if isinstance(v, float) else str(v))[:42]
        data = [headers] + [[cell(v) for v in r] for r in rows] if rows else [headers, ['No records'] + [''] * (len(headers) - 1)]
        tbl = Table(data, repeatRows=1)
        tbl.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#4F46E5')), ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'), ('FONTSIZE', (0, 0), (-1, -1), 7.5),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F3F4F6')]),
            ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#D1D5DB')), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        story += [tbl, Spacer(1, 16)]
    doc.build(story)
    return buf.getvalue(), 'application/pdf'


def render(title, sections, fmt, filename):
    body, mime = (_xlsx if fmt == 'xlsx' else _pdf)(title, sections)
    resp = HttpResponse(body, content_type=mime)
    resp['Content-Disposition'] = f'attachment; filename="{filename}"'
    resp['Access-Control-Expose-Headers'] = 'Content-Disposition'
    return resp

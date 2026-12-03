from datetime import date
from io import BytesIO

from django.test import TestCase
from openpyxl import load_workbook
from rest_framework.test import APIClient

from accounts.models import ClientProfile, FreelancerProfile, User
from projects.models import Bid, Payment, Project


class AdminPanelTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_user(email='a@x.com', username='a', password='p', role='admin')
        self.cu = User.objects.create_user(email='c@x.com', username='c', password='p', role='client')
        self.fu = User.objects.create_user(email='f@x.com', username='f', password='p', role='freelancer')
        cp = ClientProfile.objects.create(user=self.cu, company_name='Acme')
        fp = FreelancerProfile.objects.create(user=self.fu, display_name='Fay')
        self.p = Project.objects.create(client=cp, title='=HYPERLINK("x")', description_raw='d', budget=1000)
        self.b = Bid.objects.create(project=self.p, freelancer=fp, bid_amount=900, status='hired')
        self.pay = Payment.objects.create(project=self.p, kind='advance', amount=500, utr_number='ABCDEFGHIJKL1',
                                          paid_on=date.today(), status='received')
        self.api = APIClient()
        self.api.force_authenticate(self.admin)

    def test_permissions(self):
        c = APIClient(); c.force_authenticate(self.cu)
        self.assertEqual(c.get('/api/v1/admin/stats/').status_code, 403)
        self.assertEqual(APIClient().get('/api/v1/admin/stats/').status_code, 401)

    def test_stats(self):
        d = self.api.get('/api/v1/admin/stats/').json()
        self.assertEqual(d['users'], {'total': 2, 'clients': 1, 'freelancers': 1, 'suspended': 0, 'unverified': 2})
        self.assertEqual(d['projects']['active'], 1)
        self.assertEqual(d['transactions']['volume'], 500.0)
        self.assertEqual(len(d['monthly']), 6)
        self.assertEqual(d['monthly'][-1]['signups'], 2)
        self.assertEqual(d['monthly'][-1]['volume'], 500.0)

    def test_lists_and_filters(self):
        for k in ('users', 'projects', 'bids', 'payments'):
            self.assertEqual(self.api.get(f'/api/v1/admin/{k}/').json()['count'], 2 if k == 'users' else 1)
        self.assertEqual(self.api.get('/api/v1/admin/users/?role=client&q=acme').json()['count'], 0)
        self.assertEqual(self.api.get('/api/v1/admin/users/?role=client&q=c@x').json()['count'], 1)
        self.assertEqual(self.api.get('/api/v1/admin/payments/?status=submitted').json()['count'], 0)
        self.assertEqual(self.api.get('/api/v1/admin/payments/?q=abcdef').json()['count'], 1)
        self.assertEqual(self.api.get('/api/v1/admin/nope/').status_code, 404)

    def act(self, kind, pk, action):
        return self.api.post(f'/api/v1/admin/{kind}/{pk}/action/', {'action': action}, format='json')

    def test_user_actions(self):
        self.assertEqual(self.act('users', self.cu.pk, 'approve').status_code, 200)
        self.assertEqual(self.act('users', self.cu.pk, 'suspend').status_code, 200)
        self.cu.refresh_from_db(); self.assertTrue(self.cu.is_verified); self.assertFalse(self.cu.is_active)
        self.assertEqual(self.act('users', self.cu.pk, 'delete').status_code, 409)  # has payments
        self.assertEqual(self.act('users', self.fu.pk, 'delete').status_code, 409)  # hired on paid project
        self.assertEqual(self.act('users', self.admin.pk, 'suspend').status_code, 409)
        self.assertEqual(self.act('users', self.cu.pk, 'bogus').status_code, 400)

    def test_content_actions(self):
        self.p.status = 'in_progress'; self.p.save()
        self.assertEqual(self.act('projects', self.p.pk, 'hide').status_code, 409)  # not open
        self.p.status = 'open'; self.p.save()
        self.assertEqual(self.act('projects', self.p.pk, 'hide').status_code, 200)
        self.p.refresh_from_db(); self.assertFalse(self.p.is_active)
        self.assertEqual(self.act('bids', self.b.pk, 'delete').status_code, 409)
        self.assertEqual(self.act('payments', self.pay.pk, 'delete').status_code, 409)
        self.assertEqual(self.act('payments', self.pay.pk, 'mark_not_received').status_code, 200)
        self.pay.refresh_from_db(); self.assertEqual(self.pay.status, 'not_received')
        self.assertEqual(self.act('projects', self.p.pk, 'delete').status_code, 409)

    def test_user_delete_ok(self):
        u = User.objects.create_user(email='z@x.com', username='z', password='p', role='client')
        self.assertEqual(self.act('users', u.pk, 'delete').status_code, 200)
        self.assertFalse(User.objects.filter(pk=u.pk).exists())

    def test_exports(self):
        for rep in ('analytics', 'users', 'transactions'):
            r = self.api.get(f'/api/v1/admin/export/?report={rep}&fmt=pdf')
            self.assertEqual(r.status_code, 200); self.assertTrue(r.content.startswith(b'%PDF'))
            r = self.api.get(f'/api/v1/admin/export/?report={rep}&fmt=xlsx')
            wb = load_workbook(BytesIO(r.content)); self.assertTrue(wb.sheetnames)
        ws = load_workbook(BytesIO(self.api.get('/api/v1/admin/export/?report=transactions&fmt=xlsx').content)).active
        self.assertEqual(ws['B2'].data_type, 's')  # formula-looking title stays text
        self.assertEqual(self.api.get('/api/v1/admin/export/?report=x').status_code, 400)

    def test_django_admin_pages(self):
        s = User.objects.create_superuser(email='s@x.com', username='s', password='p')
        self.assertEqual(s.role, '')
        self.client.force_login(s)
        for url in ('/admin/accounts/user/', '/admin/accounts/user/add/', f'/admin/accounts/user/{self.cu.pk}/change/',
                    '/admin/projects/project/', '/admin/projects/bid/', '/admin/projects/payment/',
                    f'/admin/projects/payment/{self.pay.pk}/change/', '/admin/accounts/freelancerprofile/'):
            self.assertEqual(self.client.get(url).status_code, 200, url)
        r = self.client.post('/admin/accounts/user/', {'action': 'suspend_users', '_selected_action': [self.cu.pk]})
        self.cu.refresh_from_db(); self.assertFalse(self.cu.is_active)

from django.urls import path

from .views import ActionView, ExportView, ListView, StatsView

urlpatterns = [
    path('stats/', StatsView.as_view(), name='admin-stats'),
    path('export/', ExportView.as_view(), name='admin-export'),
    path('<str:kind>/', ListView.as_view(), name='admin-list'),
    path('<str:kind>/<int:pk>/action/', ActionView.as_view(), name='admin-action'),
]

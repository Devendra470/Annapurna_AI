# mess_management/urls.py

from django.urls import path
from . import views

urlpatterns = [
    # Main page
    path('', views.index, name='index'),

    # API Endpoints
    path('api/login/', views.login_view, name='api_login'),
    path('api/logout/', views.logout_view, name='api_logout'),
    path('api/student/dashboard/', views.student_dashboard_api, name='api_student_dashboard'),
    path('api/student/toggle-meal/', views.toggle_meal_status_api, name='api_toggle_meal_status'),
    path('api/manager/dashboard/', views.manager_dashboard_api, name='api_manager_dashboard'),
    path('api/student/redeem-reward/', views.redeem_reward_api, name='api_redeem_reward'),
    path('api/student/monthly-menu/', views.monthly_menu_api, name='api_student_monthly_menu'),
    path('api/manager/prep-sheet/', views.prep_sheet_api, name='api_manager_prep_sheet'),
    path('api/manager/inventory/', views.inventory_api, name='api_manager_inventory'),
    path('api/manager/feedback-analysis/', views.feedback_analysis_api, name='api_manager_feedback_analysis'),
    path('api/manager/reports/', views.reports_api, name='api_manager_reports'),
    path('api/student/profile/', views.student_profile_api, name='api_student_profile'),
    path('api/student/submit-feedback/', views.submit_feedback_api, name='api_submit_feedback'),
    path('api/manager/inventory/add/', views.add_inventory_item_api, name='api_manager_add_inventory'),
    path('api/manager/inventory/get/<int:item_id>/', views.get_inventory_item_api, name='api_manager_get_inventory'),
    path('api/manager/inventory/update/<int:item_id>/', views.update_inventory_item_api, name='api_manager_update_inventory'),
    path('api/manager/menu-designer/', views.menu_designer_api, name='api_manager_menu_designer'),
    path('api/manager/profile/', views.manager_profile_api, name='api_manager_profile'), 
]
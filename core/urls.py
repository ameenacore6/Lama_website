
from django.urls import path
from . import views

urlpatterns = [
    # Public pages
    path("", views.home, name="home"),
    path("halls/", views.hall_search, name="hall_search"),
    path("halls/", views.hall_search, name="halls"),
    path("halls/<str:hall_id>/", views.hall_details, name="hall_details"),
    path("halls/<str:hall_id>/", views.hall_details, name="hall_detail"),
    path("services/", views.services, name="services"),
    path("about/", views.about, name="about"),
    path("terms/", views.about, name="terms"),

    # Authentication
    path("register/", views.register, name="register"),
    path("login/", views.user_login, name="login"),
    path("logout/", views.user_logout, name="logout"),

    # Customer bookings
    path("halls/<str:hall_id>/book/", views.create_booking, name="create_booking"),
    path("booking-success/<str:booking_id>/", views.booking_success, name="booking_success"),
    path("my-bookings/", views.my_bookings, name="my_bookings"),
    path("cancel-booking/<str:booking_id>/", views.cancel_booking, name="cancel_booking"),
    path("halls/<str:hall_id>/review/", views.submit_review, name="submit_review"),
    path("make-payment/<str:booking_id>/", views.make_payment, name="make_payment"),

    # Owner dashboard
   path("owner-dashboard/", views.owner_dashboard, name="owner_dashboard"),
    path("owner-dashboard/", views.owner_dashboard, name="my_account"),
    path("owner-dashboard/add-hall/", views.add_hall, name="add_hall"),
    path("owner-dashboard/edit-hall/<str:hall_id>/", views.edit_hall, name="edit_hall"),
    path("owner-dashboard/gallery/<str:hall_id>/", views.manage_hall_gallery, name="manage_hall_gallery"),
    path("owner-dashboard/delete-image/<str:image_id>/", views.delete_hall_image, name="delete_hall_image"),
    path("owner-dashboard/block-date/", views.block_hall_date, name="block_hall_date"),
    path("owner-dashboard/remove-blocked-date/<str:blocked_id>/", views.remove_blocked_date, name="remove_blocked_date"),
    path("owner-dashboard/business-profile/", views.edit_business_profile, name="edit_business_profile"),

    # Report issue
    path("report-issue/", views.report_issue, name="report_issue"),

    # Admin dashboard
    path("admin-dashboard/", views.admin_dashboard, name="admin_dashboard"),
    path("admin-dashboard/approve-hall/<str:hall_id>/", views.approve_hall, name="approve_hall"),
    path("admin-dashboard/reject-hall/<str:hall_id>/", views.reject_hall, name="reject_hall"),
    path("admin-dashboard/update-issue/<str:issue_id>/", views.update_reported_issue, name="update_reported_issue"),
]

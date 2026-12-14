from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from . import views

router = DefaultRouter()
router.register("doctors", views.DoctorViewSet, basename="doctor")
router.register("appointments", views.AppointmentViewSet, basename="appointment")
router.register("doctor/availability", views.AvailabilityViewSet, basename="availability")
router.register("doctor/time-off", views.TimeOffViewSet, basename="timeoff")

urlpatterns = [
    path("auth/register/", views.RegisterView.as_view()),
    path("auth/login/", TokenObtainPairView.as_view()),
    path("auth/doctor-login/", views.DoctorLoginView.as_view()),
    path("auth/refresh/", TokenRefreshView.as_view()),
    path("auth/me/", views.MeView.as_view()),
    path("doctor/me/", views.DoctorSelfView.as_view()),
    path("doctor/dashboard/", views.DoctorDashboardView.as_view()),
    path("triage/", views.TriageView.as_view()),
    path("", include(router.urls)),
]

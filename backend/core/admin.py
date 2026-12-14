from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.models import User
from .models import (Appointment, Availability, DoctorProfile, DoctorUser,
                     PatientProfile, PatientUser, Review, TimeOff)


class DoctorProfileInline(admin.StackedInline):
    model = DoctorProfile
    can_delete = False
    extra = 1

    def has_add_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser


class PatientProfileInline(admin.StackedInline):
    model = PatientProfile
    can_delete = False
    extra = 1

    def has_add_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser


class DoctorUserAdmin(UserAdmin):
    inlines = (DoctorProfileInline,)
    list_display = ("username", "email", "first_name", "last_name", "is_active")
    search_fields = ("username", "email", "first_name", "last_name")
    list_filter = ("is_active",)

    def get_queryset(self, request):
        return super().get_queryset(request).filter(doctor__isnull=False, patient_profile__isnull=True)

    def has_module_permission(self, request):
        return request.user.is_superuser

    def has_add_permission(self, request):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser


class PatientUserAdmin(UserAdmin):
    inlines = (PatientProfileInline,)
    list_display = ("username", "email", "first_name", "last_name", "is_active")
    search_fields = ("username", "email", "first_name", "last_name")
    list_filter = ("is_active",)

    def get_queryset(self, request):
        return super().get_queryset(request).filter(patient_profile__isnull=False, doctor__isnull=True)

    def has_add_permission(self, request):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser


admin.site.unregister(User)
admin.site.register(DoctorUser, DoctorUserAdmin)
admin.site.register(PatientUser, PatientUserAdmin)


@admin.register(DoctorProfile)
class DoctorAdmin(admin.ModelAdmin):
    def has_module_permission(self, request):
        return request.user.is_superuser

    def has_add_permission(self, request):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser

    list_display = ("name", "specialization", "city", "fee", "is_verified", "is_active")
    list_filter = ("specialization", "is_verified", "is_active")
    search_fields = ("user__username", "user__first_name", "user__last_name", "specialization", "city")
    list_editable = ("is_verified", "is_active")

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "user":
            kwargs["queryset"] = User.objects.filter(patient_profile__isnull=True)
        return super().formfield_for_foreignkey(db_field, request, **kwargs)


@admin.register(PatientProfile)
class PatientProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "phone", "city", "gender")
    search_fields = ("user__username", "user__first_name", "user__last_name", "phone", "city")

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "user":
            kwargs["queryset"] = User.objects.filter(doctor__isnull=True)
        return super().formfield_for_foreignkey(db_field, request, **kwargs)


@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ("date", "start_time", "doctor", "patient", "status", "fee")
    list_filter = ("status", "date", "doctor")
    date_hierarchy = "date"


admin.site.register(Availability)
admin.site.register(TimeOff)
admin.site.register(Review)

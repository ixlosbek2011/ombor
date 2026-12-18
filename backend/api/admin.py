from django.contrib import admin

from .models import Attendance, Lesson, News, Penalty, Subject, TestAttempt, TestDefinition


@admin.register(Subject)
class SubjectAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "lesson_count")
    search_fields = ("name",)
    prepopulated_fields = {"slug": ("name",)}


@admin.register(News)
class NewsAdmin(admin.ModelAdmin):
    list_display = ("title", "date_label", "created_at")
    search_fields = ("title", "summary")


@admin.register(Lesson)
class LessonAdmin(admin.ModelAdmin):
    list_display = ("subject", "topic", "teacher", "date", "time")
    list_filter = ("date", "lesson_type")


@admin.register(TestDefinition)
class TestDefinitionAdmin(admin.ModelAdmin):
    list_display = ("name", "teacher", "month", "created_at")


@admin.register(TestAttempt)
class TestAttemptAdmin(admin.ModelAdmin):
    list_display = ("user", "test", "score", "created_at")
    list_filter = ("test",)


@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ("student", "lesson", "status", "date")
    list_filter = ("status", "date")


@admin.register(Penalty)
class PenaltyAdmin(admin.ModelAdmin):
    list_display = ("student", "subject_name", "amount", "status", "date")
    list_filter = ("status", "date")

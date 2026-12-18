from django.urls import path

from .views import (
    ApproveTeacherView,
    AttendanceListCreateView,
    CurrentUserView,
    DashboardView,
    LessonListView,
    LoginView,
    NewsDetailView,
    NewsListView,
    PenaltyListView,
    PenaltyStatusView,
    RegisterView,
    SubjectDetailView,
    SubjectListView,
    TestAttemptView,
    TestListView,
    UserDeleteView,
    UserListView,
)


urlpatterns = [
    path("auth/register/", RegisterView.as_view(), name="register"),
    path("auth/login/", LoginView.as_view(), name="login"),
    path("auth/me/", CurrentUserView.as_view(), name="current_user"),
    path("subjects/", SubjectListView.as_view(), name="subject_list"),
    path("subjects/<slug:slug>/", SubjectDetailView.as_view(), name="subject_detail"),
    path("news/", NewsListView.as_view(), name="news_list"),
    path("news/<int:pk>/", NewsDetailView.as_view(), name="news_detail"),
    path("users/", UserListView.as_view(), name="user_list"),
    path("users/<int:pk>/", UserDeleteView.as_view(), name="user_delete"),
    path("users/<int:pk>/approve/", ApproveTeacherView.as_view(), name="approve_teacher"),
    path("lessons/", LessonListView.as_view(), name="lesson_list"),
    path("tests/", TestListView.as_view(), name="test_list"),
    path("tests/<int:pk>/attempt/", TestAttemptView.as_view(), name="test_attempt"),
    path("attendance/", AttendanceListCreateView.as_view(), name="attendance"),
    path("penalties/", PenaltyListView.as_view(), name="penalty_list"),
    path("penalties/<int:pk>/status/", PenaltyStatusView.as_view(), name="penalty_status"),
    path("dashboard/", DashboardView.as_view(), name="dashboard"),
]

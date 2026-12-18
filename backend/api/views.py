from decimal import Decimal

from django.contrib.auth import authenticate
from django.db.models import Avg
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Attendance, Lesson, News, Penalty, Subject, TestAttempt, TestDefinition, User
from .permissions import IsAdminRole, IsStaffRole, IsTeacherOrAdmin
from .serializers import (
    AttemptSerializer,
    AttendanceSerializer,
    LessonSerializer,
    NewsSerializer,
    PenaltySerializer,
    RegisterSerializer,
    SubjectSerializer,
    TestReadSerializer,
    TestWriteSerializer,
    UserProfileSerializer,
)


def token_response(user):
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": UserProfileSerializer(user).data,
    }


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        result = {
            "user": UserProfileSerializer(user).data,
            "pending": user.status == User.Status.PENDING,
        }
        if user.status == User.Status.ACTIVE:
            result.update(token_response(user))
        return Response(result, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = str(request.data.get("email", "")).strip().lower()
        password = request.data.get("parol", "")
        user = authenticate(request, username=email, password=password)
        if user is None:
            return Response({"detail": "Email yoki parol noto‘g‘ri."}, status=status.HTTP_401_UNAUTHORIZED)
        if user.status == User.Status.PENDING:
            return Response(
                {"detail": "O‘qituvchi hisobingiz hali admin tomonidan tasdiqlanmagan."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if not user.is_active:
            return Response({"detail": "Hisob faol emas."}, status=status.HTTP_403_FORBIDDEN)
        return Response(token_response(user))


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserProfileSerializer(request.user).data)


class SubjectListView(APIView):
    def get_permissions(self):
        return [AllowAny()] if self.request.method == "GET" else [IsAdminRole()]

    def get(self, request):
        return Response(SubjectSerializer(Subject.objects.all(), many=True).data)

    def post(self, request):
        serializer = SubjectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        subject = serializer.save()
        return Response(SubjectSerializer(subject).data, status=status.HTTP_201_CREATED)


class SubjectDetailView(APIView):
    def get_permissions(self):
        return [AllowAny()] if self.request.method == "GET" else [IsAdminRole()]

    def get(self, request, slug):
        subject = get_object_or_404(Subject, slug=slug)
        return Response(SubjectSerializer(subject).data)

    def delete(self, request, slug):
        subject = get_object_or_404(Subject, slug=slug)
        if subject.lessons.exists():
            return Response(
                {"detail": "Bu fanga darslar biriktirilgan, uni o‘chirib bo‘lmaydi."},
                status=status.HTTP_409_CONFLICT,
            )
        subject.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class NewsListView(APIView):
    def get_permissions(self):
        return [AllowAny()] if self.request.method == "GET" else [IsAdminRole()]

    def get(self, request):
        return Response(NewsSerializer(News.objects.all(), many=True).data)

    def post(self, request):
        payload = request.data.copy()
        if not payload.get("date"):
            payload["date"] = timezone.localdate().isoformat()
        if not payload.get("text"):
            payload["text"] = "Yangi platforma yangiligi."
        if not payload.get("body"):
            payload["body"] = "Yangilik matni platforma administratori tomonidan qo‘shildi."
        serializer = NewsSerializer(data=payload)
        serializer.is_valid(raise_exception=True)
        item = serializer.save()
        return Response(NewsSerializer(item).data, status=status.HTTP_201_CREATED)


class NewsDetailView(APIView):
    def get_permissions(self):
        return [AllowAny()] if self.request.method == "GET" else [IsAdminRole()]

    def get(self, request, pk):
        item = get_object_or_404(News, pk=pk)
        return Response(NewsSerializer(item).data)

    def delete(self, request, pk):
        item = get_object_or_404(News, pk=pk)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class UserListView(APIView):
    permission_classes = [IsStaffRole]

    def get(self, request):
        users = User.objects.all().order_by("last_name", "first_name")
        requested_role = request.query_params.get("role")
        role_map = {"oquvchi": User.Role.STUDENT, "oqituvchi": User.Role.TEACHER}
        if request.user.role == User.Role.TEACHER:
            users = users.filter(role=User.Role.STUDENT)
        elif requested_role in role_map:
            users = users.filter(role=role_map[requested_role])
        return Response(UserProfileSerializer(users, many=True).data)


class UserDeleteView(APIView):
    permission_classes = [IsAdminRole]

    def delete(self, request, pk):
        user = get_object_or_404(User, pk=pk)
        if user.pk == request.user.pk or user.is_superuser:
            return Response(
                {"detail": "Ushbu foydalanuvchini o‘chirib bo‘lmaydi."},
                status=status.HTTP_409_CONFLICT,
            )
        user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ApproveTeacherView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        user = get_object_or_404(User, pk=pk, role=User.Role.TEACHER)
        user.status = User.Status.ACTIVE
        user.save(update_fields=["status"])
        return Response(UserProfileSerializer(user).data)


class LessonListView(APIView):
    def get_permissions(self):
        return [AllowAny()] if self.request.method == "GET" else [IsTeacherOrAdmin()]

    def get(self, request):
        return Response(LessonSerializer(Lesson.objects.select_related("subject"), many=True).data)

    def post(self, request):
        serializer = LessonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        lesson = serializer.save(teacher=request.user)
        return Response(LessonSerializer(lesson).data, status=status.HTTP_201_CREATED)


class TestListView(APIView):
    def get_permissions(self):
        return [IsAuthenticated()] if self.request.method == "GET" else [IsTeacherOrAdmin()]

    def get(self, request):
        tests = TestDefinition.objects.all()
        return Response(TestReadSerializer(tests, many=True).data)

    def post(self, request):
        serializer = TestWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        test = serializer.save(teacher=request.user)
        return Response(TestReadSerializer(test).data, status=status.HTTP_201_CREATED)


class TestAttemptView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if request.user.role != User.Role.STUDENT:
            raise PermissionDenied("Faqat o‘quvchilar test topshira oladi.")
        test = get_object_or_404(TestDefinition, pk=pk)
        answers = request.data.get("answers")
        if not isinstance(answers, dict):
            return Response({"answers": "Javoblar noto‘g‘ri formatda."}, status=status.HTTP_400_BAD_REQUEST)
        questions = test.questions
        correct = sum(
            answers.get(str(index)) == question["answer"]
            for index, question in enumerate(questions)
        )
        total = len(questions)
        attempt = TestAttempt.objects.create(
            user=request.user,
            test=test,
            correct=correct,
            total=total,
            score=round(correct / total * 100) if total else 0,
        )
        return Response(AttemptSerializer(attempt).data, status=status.HTTP_201_CREATED)


class AttendanceListCreateView(APIView):
    def get_permissions(self):
        return [IsAuthenticated()]

    def get(self, request):
        records = Attendance.objects.select_related("lesson", "student")
        if request.user.role == User.Role.STUDENT:
            records = records.filter(student=request.user)
        elif request.user.role not in {User.Role.TEACHER, User.Role.ADMIN} and not request.user.is_superuser:
            raise PermissionDenied("Davomat ma’lumotlarini ko‘rishga ruxsat yo‘q.")
        return Response(AttendanceSerializer(records, many=True).data)

    def post(self, request):
        if request.user.role != User.Role.STUDENT:
            raise PermissionDenied("Davomatni faqat o‘quvchi belgilashi mumkin.")
        serializer = AttendanceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        lesson = serializer.validated_data["lesson"]
        attendance = serializer.save(student=request.user)
        if attendance.status == Attendance.Status.MISSED:
            Penalty.objects.get_or_create(
                student=request.user,
                lesson=lesson,
                defaults={
                    "subject_name": lesson.subject.name,
                    "date": attendance.date,
                    "amount": 50000,
                    "reason": "Darsni qoldirish",
                },
            )
        return Response(AttendanceSerializer(attendance).data, status=status.HTTP_201_CREATED)


class PenaltyListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        penalties = Penalty.objects.select_related("student")
        if request.user.role == User.Role.STUDENT:
            penalties = penalties.filter(student=request.user)
        elif request.user.role not in {User.Role.TEACHER, User.Role.ADMIN} and not request.user.is_superuser:
            raise PermissionDenied("Jarimalarni ko‘rishga ruxsat yo‘q.")
        return Response(PenaltySerializer(penalties, many=True).data)


class PenaltyStatusView(APIView):
    permission_classes = [IsStaffRole]

    def patch(self, request, pk):
        penalty = get_object_or_404(Penalty, pk=pk)
        new_status = request.data.get("holat")
        if new_status not in Penalty.Status.values:
            return Response({"holat": "Jarima holati noto‘g‘ri."}, status=status.HTTP_400_BAD_REQUEST)
        penalty.status = new_status
        penalty.save(update_fields=["status"])
        return Response(PenaltySerializer(penalty).data)


class DashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role == User.Role.TEACHER:
            lessons = Lesson.objects.filter(teacher=user)
            students = User.objects.filter(role=User.Role.STUDENT).count()
            penalties = Penalty.objects.filter(status=Penalty.Status.UNPAID).count()
        else:
            lessons = Lesson.objects.all()
            students = 0
            penalties = Penalty.objects.filter(student=user, status=Penalty.Status.UNPAID).count()
        average_score = TestAttempt.objects.filter(user=user).aggregate(value=Avg("score"))["value"] or 0
        return Response({
            "lesson_count": lessons.count(),
            "student_count": students,
            "subject_count": user.subjects.count() if user.role == User.Role.STUDENT else Subject.objects.count(),
            "average_score": round(average_score),
            "penalty_count": penalties,
        })

from django.contrib.auth.base_user import BaseUserManager
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone


class Subject(models.Model):
    slug = models.SlugField(unique=True)
    name = models.CharField(max_length=120, unique=True)
    description = models.TextField(blank=True)
    lesson_count = models.PositiveIntegerField(default=0)
    color = models.CharField(max_length=16, default="blue")
    symbol = models.CharField(max_length=12, blank=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("Email manzili kiritilishi shart.")
        user = self.model(email=self.normalize_email(email), **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("role", User.Role.ADMIN)
        extra_fields.setdefault("status", User.Status.ACTIVE)
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser is_staff=True bo‘lishi kerak.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser is_superuser=True bo‘lishi kerak.")
        return self.create_user(email, password, **extra_fields)


class User(AbstractUser):
    class Role(models.TextChoices):
        STUDENT = "student", "O‘quvchi"
        TEACHER = "teacher", "O‘qituvchi"
        ADMIN = "admin", "Administrator"

    class Status(models.TextChoices):
        ACTIVE = "active", "Faol"
        PENDING = "pending", "Kutilmoqda"

    username = None
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=32)
    role = models.CharField(max_length=12, choices=Role.choices, default=Role.STUDENT)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.ACTIVE)
    group_name = models.CharField(max_length=40, blank=True)
    subjects = models.ManyToManyField(Subject, blank=True, related_name="students")
    teaching_subject = models.ForeignKey(
        Subject,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="teachers",
    )
    experience_years = models.PositiveSmallIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []
    objects = UserManager()

    def __str__(self):
        return self.get_full_name() or self.email


class News(models.Model):
    date_label = models.CharField(max_length=80)
    title = models.CharField(max_length=200)
    summary = models.TextField()
    body = models.TextField()
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.title


class Lesson(models.Model):
    class LessonType(models.TextChoices):
        ONLINE = "Onlayn", "Onlayn"
        OFFLINE = "Ofline", "Ofline"

    teacher = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="lessons",
    )
    subject = models.ForeignKey(Subject, on_delete=models.PROTECT, related_name="lessons")
    topic = models.CharField(max_length=200)
    date = models.DateField()
    time = models.TimeField()
    duration_minutes = models.PositiveSmallIntegerField(default=45)
    lesson_type = models.CharField(max_length=12, choices=LessonType.choices, default=LessonType.ONLINE)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["date", "time"]

    def __str__(self):
        return f"{self.subject}: {self.topic}"


class TestDefinition(models.Model):
    teacher = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="tests",
    )
    name = models.CharField(max_length=160)
    month = models.CharField(max_length=40, default="Joriy oy")
    questions = models.JSONField(default=list)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.name


class TestAttempt(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="test_attempts")
    test = models.ForeignKey(TestDefinition, on_delete=models.CASCADE, related_name="attempts")
    correct = models.PositiveSmallIntegerField()
    total = models.PositiveSmallIntegerField()
    score = models.PositiveSmallIntegerField()
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-created_at"]


class Attendance(models.Model):
    class Status(models.TextChoices):
        ATTENDED = "Bajarildi", "Bajarildi"
        MISSED = "Qoldirildi", "Qoldirildi"

    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name="attendance_records")
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="attendance_records")
    status = models.CharField(max_length=16, choices=Status.choices)
    date = models.DateField(default=timezone.localdate)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["student", "lesson"], name="unique_student_lesson_attendance"),
        ]


class Penalty(models.Model):
    class Status(models.TextChoices):
        UNPAID = "To‘lanmagan", "To‘lanmagan"
        PAID = "To‘langan", "To‘langan"

    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name="penalties")
    lesson = models.ForeignKey(
        Lesson,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="penalties",
    )
    subject_name = models.CharField(max_length=120)
    date = models.DateField(default=timezone.localdate)
    amount = models.PositiveIntegerField(default=50000)
    reason = models.CharField(max_length=200)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.UNPAID)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-date", "-id"]

from django.utils.text import slugify
from rest_framework import serializers

from .models import Attendance, Lesson, News, Penalty, Subject, TestAttempt, TestDefinition, User


ROLE_FROM_UI = {"oquvchi": User.Role.STUDENT, "oqituvchi": User.Role.TEACHER}
ROLE_TO_UI = {
    User.Role.STUDENT: "oquvchi",
    User.Role.TEACHER: "oqituvchi",
    User.Role.ADMIN: "admin",
}
STATUS_TO_UI = {User.Status.ACTIVE: "faol", User.Status.PENDING: "kutilmoqda"}


class SubjectSerializer(serializers.ModelSerializer):
    id = serializers.CharField(source="slug", read_only=True)
    count = serializers.IntegerField(source="lesson_count", read_only=True)

    class Meta:
        model = Subject
        fields = ["id", "name", "count", "color", "symbol", "description"]

    def validate_name(self, value):
        if Subject.objects.filter(name__iexact=value).exists():
            raise serializers.ValidationError("Bu fan ro‘yxatda mavjud.")
        return value

    def create(self, validated_data):
        name = validated_data["name"]
        slug = slugify(name) or "fan"
        base_slug = slug
        suffix = 2
        while Subject.objects.filter(slug=slug).exists():
            slug = f"{base_slug}-{suffix}"
            suffix += 1
        return Subject.objects.create(
            slug=slug,
            symbol=name[:2].upper(),
            **validated_data,
        )


class NewsSerializer(serializers.ModelSerializer):
    date = serializers.CharField(source="date_label", required=False)
    text = serializers.CharField(source="summary")

    class Meta:
        model = News
        fields = ["id", "date", "title", "text", "body"]


class UserProfileSerializer(serializers.ModelSerializer):
    ism = serializers.CharField(source="first_name", read_only=True)
    familiya = serializers.CharField(source="last_name", read_only=True)
    telefon = serializers.CharField(source="phone", read_only=True)
    rol = serializers.SerializerMethodField()
    holat = serializers.SerializerMethodField()
    guruh = serializers.CharField(source="group_name", read_only=True)
    fanlar = serializers.SerializerMethodField()
    fan = serializers.SerializerMethodField()
    tajriba = serializers.IntegerField(source="experience_years", read_only=True, allow_null=True)
    yaratilgan_sana = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = User
        fields = [
            "id", "ism", "familiya", "email", "telefon", "rol", "holat",
            "guruh", "fanlar", "fan", "tajriba", "yaratilgan_sana",
        ]

    def get_rol(self, obj):
        return ROLE_TO_UI[obj.role]

    def get_holat(self, obj):
        return STATUS_TO_UI[obj.status]

    def get_fanlar(self, obj):
        return list(obj.subjects.values_list("name", flat=True))

    def get_fan(self, obj):
        return obj.teaching_subject.name if obj.teaching_subject_id else ""


class RegisterSerializer(serializers.Serializer):
    ism = serializers.CharField(max_length=150)
    familiya = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    telefon = serializers.CharField(max_length=32)
    parol = serializers.CharField(min_length=6, write_only=True)
    rol = serializers.ChoiceField(choices=list(ROLE_FROM_UI))
    guruh = serializers.CharField(max_length=40, required=False, allow_blank=True)
    fanlar = serializers.ListField(
        child=serializers.CharField(max_length=120),
        required=False,
        allow_empty=True,
    )
    fan = serializers.CharField(max_length=120, required=False, allow_blank=True)
    tajriba = serializers.IntegerField(required=False, allow_null=True, min_value=0, max_value=80)

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError("Bu email bilan foydalanuvchi allaqachon ro‘yxatdan o‘tgan.")
        return normalized

    def validate(self, attrs):
        role = ROLE_FROM_UI[attrs["rol"]]
        if role == User.Role.STUDENT:
            names = attrs.get("fanlar", [])
        else:
            names = [attrs.get("fan", "")] if attrs.get("fan") else []
        found = set(Subject.objects.filter(name__in=names).values_list("name", flat=True))
        missing = set(names) - found
        if missing:
            raise serializers.ValidationError({"fanlar": f"Noma’lum fan: {', '.join(sorted(missing))}"})
        return attrs

    def create(self, validated_data):
        role = ROLE_FROM_UI[validated_data.pop("rol")]
        subject_names = validated_data.pop("fanlar", [])
        teaching_subject_name = validated_data.pop("fan", "")
        password = validated_data.pop("parol")
        experience = validated_data.pop("tajriba", None)
        user = User.objects.create_user(
            email=validated_data.pop("email"),
            password=password,
            first_name=validated_data.pop("ism").strip(),
            last_name=validated_data.pop("familiya").strip(),
            phone=validated_data.pop("telefon").strip(),
            role=role,
            status=User.Status.PENDING if role == User.Role.TEACHER else User.Status.ACTIVE,
            group_name=validated_data.pop("guruh", "").strip(),
            experience_years=experience,
        )
        if role == User.Role.STUDENT:
            user.subjects.set(Subject.objects.filter(name__in=subject_names))
        elif teaching_subject_name:
            user.teaching_subject = Subject.objects.get(name=teaching_subject_name)
            user.save(update_fields=["teaching_subject"])
        return user


class LessonSerializer(serializers.ModelSerializer):
    fan = serializers.SlugRelatedField(
        source="subject",
        slug_field="name",
        queryset=Subject.objects.all(),
    )
    mavzu = serializers.CharField(source="topic")
    sana = serializers.DateField(source="date")
    vaqt = serializers.TimeField(source="time", format="%H:%M", input_formats=["%H:%M"])
    davomiylik = serializers.IntegerField(source="duration_minutes", min_value=1, max_value=600)
    tur = serializers.ChoiceField(source="lesson_type", choices=Lesson.LessonType.choices)
    tavsif = serializers.CharField(source="description", required=False, allow_blank=True)

    class Meta:
        model = Lesson
        fields = ["id", "fan", "mavzu", "sana", "vaqt", "davomiylik", "tur", "tavsif"]


class TestWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = TestDefinition
        fields = ["id", "name", "month", "questions"]
        read_only_fields = ["id"]

    def validate_questions(self, questions):
        if not isinstance(questions, list) or not questions:
            raise serializers.ValidationError("Testda kamida bitta savol bo‘lishi kerak.")
        for index, question in enumerate(questions, start=1):
            if not isinstance(question, dict):
                raise serializers.ValidationError(f"{index}-savol noto‘g‘ri formatda.")
            options = question.get("options")
            answer = question.get("answer")
            if not question.get("text") or not isinstance(options, list) or len(options) < 2:
                raise serializers.ValidationError(f"{index}-savolda matn va kamida ikkita javob bo‘lishi kerak.")
            if answer not in options:
                raise serializers.ValidationError(f"{index}-savolning to‘g‘ri javobi variantlarda yo‘q.")
        return questions


class TestReadSerializer(serializers.ModelSerializer):
    questions = serializers.SerializerMethodField()

    class Meta:
        model = TestDefinition
        fields = ["id", "name", "month", "questions"]

    def get_questions(self, obj):
        return [
            {"text": question["text"], "options": question["options"]}
            for question in obj.questions
        ]


class AttendanceSerializer(serializers.ModelSerializer):
    lessonId = serializers.PrimaryKeyRelatedField(
        source="lesson",
        queryset=Lesson.objects.all(),
    )

    class Meta:
        model = Attendance
        fields = ["id", "lessonId", "status", "date"]
        read_only_fields = ["id"]


class PenaltySerializer(serializers.ModelSerializer):
    userId = serializers.IntegerField(source="student_id", read_only=True)
    ism = serializers.SerializerMethodField()
    fan = serializers.CharField(source="subject_name", read_only=True)
    sana = serializers.DateField(source="date", read_only=True)
    miqdor = serializers.SerializerMethodField()
    sabab = serializers.CharField(source="reason", read_only=True)
    holat = serializers.CharField(source="status", read_only=True)

    class Meta:
        model = Penalty
        fields = ["id", "userId", "ism", "fan", "sana", "miqdor", "sabab", "holat"]

    def get_ism(self, obj):
        return obj.student.get_full_name()

    def get_miqdor(self, obj):
        return f"{obj.amount:,}".replace(",", " ") + " so‘m"


class AttemptSerializer(serializers.ModelSerializer):
    userId = serializers.IntegerField(source="user_id", read_only=True)
    testId = serializers.IntegerField(source="test_id", read_only=True)
    testName = serializers.CharField(source="test.name", read_only=True)
    date = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = TestAttempt
        fields = ["id", "userId", "testId", "testName", "correct", "total", "score", "date"]

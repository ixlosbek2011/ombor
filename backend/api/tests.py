from rest_framework.test import APITestCase

from .models import Subject, TestDefinition, User


class BackendApiTests(APITestCase):
    def setUp(self):
        self.subject = Subject.objects.create(
            slug="matematika",
            name="Matematika",
            lesson_count=1,
        )

    def test_public_subject_list(self):
        response = self.client.get("/api/subjects/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data[0]["id"], "matematika")

    def test_student_registration_and_login(self):
        registration = self.client.post(
            "/api/auth/register/",
            {
                "ism": "Ali",
                "familiya": "Valiyev",
                "email": "ali@example.com",
                "telefon": "+998901234567",
                "parol": "strong-pass-123",
                "rol": "oquvchi",
                "fanlar": ["Matematika"],
            },
            format="json",
        )

        self.assertEqual(registration.status_code, 201)
        self.assertIn("access", registration.data)
        self.assertNotIn("parol", registration.data["user"])

        login = self.client.post(
            "/api/auth/login/",
            {"email": "ALI@example.com", "parol": "strong-pass-123"},
            format="json",
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.data["user"]["rol"], "oquvchi")

    def test_teacher_cannot_login_until_approved(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "ism": "Olim",
                "familiya": "Ustoz",
                "email": "teacher@example.com",
                "telefon": "+998901234568",
                "parol": "strong-pass-123",
                "rol": "oqituvchi",
                "fan": "Matematika",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.data["pending"])
        self.assertNotIn("access", response.data)

        login = self.client.post(
            "/api/auth/login/",
            {"email": "teacher@example.com", "parol": "strong-pass-123"},
            format="json",
        )
        self.assertEqual(login.status_code, 403)

    def test_test_answers_are_hidden_and_graded_by_server(self):
        student = User.objects.create_user(
            email="student@example.com",
            password="strong-pass-123",
            role=User.Role.STUDENT,
        )
        test = TestDefinition.objects.create(
            name="Sample",
            questions=[{"text": "2 + 2?", "options": ["3", "4"], "answer": "4"}],
        )
        self.client.force_authenticate(student)

        listing = self.client.get("/api/tests/")
        self.assertEqual(listing.status_code, 200)
        self.assertNotIn("answer", listing.data[0]["questions"][0])

        result = self.client.post(
            f"/api/tests/{test.pk}/attempt/",
            {"answers": {"0": "4"}},
            format="json",
        )
        self.assertEqual(result.status_code, 201)
        self.assertEqual(result.data["score"], 100)

    def test_student_cannot_create_subject(self):
        student = User.objects.create_user(
            email="student@example.com",
            password="strong-pass-123",
            role=User.Role.STUDENT,
        )
        self.client.force_authenticate(student)

        response = self.client.post(
            "/api/subjects/",
            {"name": "Yangi fan"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)

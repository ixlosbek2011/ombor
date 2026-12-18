from django.core.management.base import BaseCommand

from api.models import Subject, TestDefinition, News


SUBJECTS = [
    ("matematika", "Matematika", 32, "blue", "∑", "Sonlar, tenglamalar, geometriya va mantiqiy masalalar bo‘yicha amaliy kurs."),
    ("fizika", "Fizika", 24, "green", "⚛", "Mexanika, elektr, yorug‘lik va zamonaviy fizika asoslari."),
    ("ingliz-tili", "Ingliz tili", 28, "purple", "Aa", "Ingliz tilida grammatika, lug‘at va muloqot ko‘nikmalari."),
    ("ozbek-tili", "O‘zbek tili", 20, "orange", "A", "Imlo, sintaksis, adabiyot va yozma nutq asoslari."),
    ("ona-tili", "Ona tili", 0, "blue", "O‘", "Ona tilida og‘zaki va yozma nutq, imlo hamda grammatika."),
    ("oqish-savodxonligi", "O‘qish savodxonligi", 0, "green", "O‘", "Matnni o‘qish, tushunish va mazmunini tahlil qilish."),
    ("adabiyot", "Adabiyot", 0, "purple", "A", "O‘zbek va jahon adabiyoti namunalari hamda badiiy tahlil."),
    ("algebra", "Algebra", 0, "orange", "x²", "Algebraik ifodalar, tenglamalar va funksiyalar."),
    ("geometriya", "Geometriya", 0, "blue", "△", "Tekislik va fazodagi shakllar, o‘lchovlar va isbotlar."),
    ("tabiiy-fanlar", "Tabiiy fanlar", 0, "green", "N", "Tabiat hodisalari va tirik hamda jonsiz olam haqidagi boshlang‘ich bilimlar."),
    ("biologiya", "Biologiya", 0, "purple", "Bio", "Tirik organizmlar, inson salomatligi va ekologiya."),
    ("kimyo", "Kimyo", 0, "orange", "H₂", "Moddalar, ularning xossalari va kimyoviy jarayonlar."),
    ("geografiya", "Geografiya", 0, "blue", "Geo", "Yer tabiati, aholisi, mamlakatlar va xaritalar."),
    ("ozbekiston-tarixi", "O‘zbekiston tarixi", 0, "green", "O‘T", "O‘zbekiston hududidagi tarixiy davrlar va voqealar."),
    ("jahon-tarixi", "Jahon tarixi", 0, "purple", "JT", "Jahon xalqlari tarixi va muhim tarixiy jarayonlar."),
    ("tarbiya", "Tarbiya", 0, "orange", "T", "Odob-axloq, fuqarolik mas’uliyati va hayotiy ko‘nikmalar."),
    ("davlat-va-huquq-asoslari", "Davlat va huquq asoslari", 0, "blue", "Hu", "Davlat tuzilishi, huquq va fuqarolarning asosiy majburiyatlari."),
    ("iqtisodiy-bilim-asoslari", "Iqtisodiy bilim asoslari", 0, "green", "I", "Iqtisodiyot, moliyaviy savodxonlik va tadbirkorlik asoslari."),
    ("informatika", "Informatika va axborot texnologiyalari", 0, "purple", "IT", "Raqamli savodxonlik, algoritmlar va axborot texnologiyalari."),
    ("rus-tili", "Rus tili", 0, "orange", "Ru", "Rus tilida o‘qish, yozish, tinglab tushunish va muloqot."),
    ("qoraqalpoq-tili", "Qoraqalpoq tili", 0, "blue", "Qq", "Qoraqalpoq tilida nutq, imlo va grammatika."),
    ("boshqa-chet-tillari", "Boshqa chet tillari", 0, "green", "Ch", "Maktab yo‘nalishiga qarab o‘qitiladigan boshqa chet tillari."),
    ("musiqa-madaniyati", "Musiqa madaniyati", 0, "purple", "♪", "Musiqa tinglash, kuylash va musiqiy madaniyat."),
    ("tasviriy-sanat", "Tasviriy san’at", 0, "orange", "Ta", "Rasm, rangtasvir va tasviriy ijod asoslari."),
    ("texnologiya", "Texnologiya", 0, "blue", "T", "Amaliy mehnat, materiallar va texnologik ko‘nikmalar."),
    ("chizmachilik", "Chizmachilik", 0, "green", "Ch", "Texnik chizmalar va grafik tasvirlar."),
    ("jismoniy-tarbiya", "Jismoniy tarbiya", 0, "purple", "J", "Jismoniy mashqlar, sport va sog‘lom turmush tarzi."),
    ("chaqiruvga-qadar-tayyorgarlik", "Chaqiruvga qadar boshlang‘ich tayyorgarlik", 0, "orange", "CBT", "Yuqori sinflar uchun chaqiruvga qadar boshlang‘ich tayyorgarlik."),
]

NEWS = [
    {
        "date_label": "15-yanvar, 2027",
        "title": "2027-yil bahorgi kurslariga qabul rejalashtirilmoqda",
        "summary": "Matematika, fizika va til yo‘nalishlari bo‘yicha yangi guruhlar ochilishi kutilmoqda.",
        "body": "2027-yil bahorida yangi guruhlar tashkil etish rejalashtirilmoqda. Dars jadvali va ro‘yxatdan o‘tish shartlari platformada e’lon qilinadi.",
    },
    {
        "date_label": "20-aprel, 2027",
        "title": "Ochiq sinovlar va qo‘shimcha mashqlar kutilmoqda",
        "summary": "O‘quvchilar uchun fanlar kesimida yangi sinov savollari tayyorlanishi rejalashtirilgan.",
        "body": "2027-yilda matematika, fizika va tillar bo‘yicha bilimni tekshirishga mo‘ljallangan qo‘shimcha mashqlarni ishga tushirish rejalashtirilmoqda. Mavjudligi va sanalari keyinroq e’lon qilinadi.",
    },
    {
        "date_label": "1-sentabr, 2027",
        "title": "Yangi o‘quv yilida platforma imkoniyatlari kengayishi kutilmoqda",
        "summary": "Dars jadvali va o‘quv materiallarini boshqarish qulayroq bo‘lishi rejalashtirilmoqda.",
        "body": "2027–2028 o‘quv yili boshlanishi munosabati bilan kabinet va o‘quv materiallarini yaxshilash rejalashtirilmoqda. Aniq yangilanishlar amalga oshirilgach e’lon qilinadi.",
    },
]

SAMPLE_TESTS = [
    {
        "name": "Matematika",
        "questions": [
            {
                "text": "x² - 5x + 6 = 0 tenglamaning ildizlari?",
                "options": ["2 va 3", "1 va 6", "-2 va -3", "2 va -3"],
                "answer": "2 va 3",
            },
            {
                "text": "Agar a = 3 bo‘lsa, 2a + 5 nimaga teng?",
                "options": ["8", "10", "11", "13"],
                "answer": "11",
            },
        ],
    },
    {
        "name": "Fizika",
        "questions": [
            {
                "text": "Harakat tezligi qanday formulada hisoblanadi?",
                "options": ["v = s/t", "v = s·t", "v = t/s", "v = s+t"],
                "answer": "v = s/t",
            }
        ],
    },
    {
        "name": "Ingliz tili",
        "questions": [
            {
                "text": "“Present Simple” qaysi harakatni bildiradi?",
                "options": ["Hozirgi oddiy", "Kelasi", "O‘tgan", "Davom etayotgan"],
                "answer": "Hozirgi oddiy",
            }
        ],
    },
]


class Command(BaseCommand):
    help = "Create the initial subject, news, and sample test records."

    def handle(self, *args, **options):
        for slug, name, count, color, symbol, description in SUBJECTS:
            Subject.objects.update_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "lesson_count": count,
                    "color": color,
                    "symbol": symbol,
                    "description": description,
                },
            )
        for item in NEWS:
            News.objects.update_or_create(title=item["title"], defaults=item)
        for item in SAMPLE_TESTS:
            TestDefinition.objects.get_or_create(
                name=item["name"],
                defaults={"month": "Joriy oy", "questions": item["questions"]},
            )
        self.stdout.write(self.style.SUCCESS("Boshlang‘ich fanlar, yangiliklar va testlar tayyor."))

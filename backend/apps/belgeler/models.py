from django.db import models


class Dosya(models.Model):
    """One version stream per standard, counterparty, or individual document."""

    aile = models.CharField(max_length=64)
    kapsam = models.CharField(max_length=320, default="standart")
    baslik = models.CharField(max_length=180)
    kaynak = models.ForeignKey("Surum", null=True, on_delete=models.PROTECT, related_name="+")
    yayin = models.ForeignKey("Surum", null=True, on_delete=models.PROTECT, related_name="+")
    durum = models.CharField(max_length=32, default="Taslak")
    kilitli = models.BooleanField(default=False)
    imzali_pdf = models.BinaryField(null=True)
    pdf = models.BinaryField(null=True)
    word = models.BinaryField(null=True)
    ozet = models.CharField(max_length=64, blank=True)
    guncelleme = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["aile", "kapsam"], name="belge_kapsam_tekil")]


class Surum(models.Model):
    dosya = models.ForeignKey(Dosya, on_delete=models.PROTECT, related_name="surumler")
    no = models.PositiveIntegerField()
    icerik = models.JSONField()
    yazar = models.CharField(max_length=160)
    tarih = models.DateTimeField(auto_now_add=True)
    gerekce = models.CharField(max_length=500)
    islem = models.CharField(max_length=40)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["dosya", "no"], name="belge_surum_tekil")]


class SozlesmeBelgesi(models.Model):
    sozlesme = models.OneToOneField("abonelik.Sozlesme", on_delete=models.CASCADE)
    surum = models.ForeignKey(Surum, on_delete=models.PROTECT, null=True)
    icerik = models.JSONField(default=dict)
    ek1_pdf = models.BinaryField(null=True)
    ek2_pdf = models.BinaryField(null=True)
    teslim = models.CharField(max_length=40, default="Hazırlandı")
    gecmis = models.JSONField(default=list)


class OncekiSozlesme(models.Model):
    sozlesme = models.ForeignKey(
        "abonelik.Sozlesme", on_delete=models.PROTECT, related_name="onceki_belgeler"
    )
    yeni_surum = models.ForeignKey(Surum, on_delete=models.PROTECT)
    tarih = models.DateTimeField(auto_now_add=True)
    etiket = models.CharField(max_length=120)
    pdf = models.BinaryField()
    arsiv = models.BinaryField()
    ozet = models.CharField(max_length=64)


class TeslimTutanagi(models.Model):
    sozlesme = models.ForeignKey("abonelik.Sozlesme", on_delete=models.PROTECT, related_name="teslim_tutanaklari")
    no = models.PositiveIntegerField()
    olusturan = models.CharField(max_length=150)
    olusturuldu = models.DateTimeField(auto_now_add=True)
    form = models.JSONField()
    sablon = models.JSONField()
    html = models.TextField()
    eksikler = models.JSONField(default=list)
    pdf = models.BinaryField()
    docx = models.BinaryField()

    class Meta:
        constraints = [models.UniqueConstraint(fields=["sozlesme", "no"], name="teslim_sozlesme_surum")]

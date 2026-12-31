import datetime as dt
import hashlib
import io
import re
from decimal import Decimal
from unittest.mock import MagicMock
from zipfile import ZipFile
import xml.etree.ElementTree as ET

import pytest
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import RequestFactory
from django.utils import timezone
from rest_framework.test import APIClient

from apps.abonelik import services
from apps.abonelik.contract_docx import NS, generate_contract_docx, contract_preview_html
from apps.abonelik.contract_versions import CURRENT_VERSION, VERSION_DATE
from apps.abonelik.models import Sozlesme, SozlesmeSMSDogrulama, Fatura
from apps.core.client_ip import get_client_ip
from apps.pharmacies.models import FizikselCihaz

pytestmark = pytest.mark.django_db


@pytest.fixture
def v2(admin_client, eczane):
    from apps.sirket.models import BankaHesabi, SirketProfili

    eczane.ad = "Örnek Eczanesi"
    eczane.adres = "Örnek Mah. Uzun Sok. No:12 Kayseri"
    eczane.sahip_adi = "Ecz. Ayşe Örnek"
    eczane.telefon = "05321234567"
    eczane.save()
    company, _ = SirketProfili.objects.get_or_create(sabit_anahtar="EISA", defaults={"ticari_unvan": "Test AŞ"})
    BankaHesabi.objects.create(sirket=company, iban="TR330006100519786457841326",
                               hesap_sahibi="Test AŞ", banka_adi="Test Bankası", varsayilan=True)
    device = FizikselCihaz.objects.create(seri_no="V2-TEST-001", model="FHD kiosk", ekran_boyutu="21.5", garanti_ay=24)
    response = admin_client.post('/api/abonelik/sozlesmeler/', {
        'eczane': eczane.pk, 'sozlesme_tipi_ay': 24, 'baslangic_tarihi': str(timezone.localdate()),
        'depozito': '2500.00', 'teslim_eden': 'Ali Teknik', 'teslim_eden_gorev': 'Teknisyen',
        'teslim_eden_telefon': '05551112233', 'teslim_saati': '14:30', 'oteleme_ay': 3,
        'cihaz_planlari': [{'tip': 'SATILIK', 'cihaz_bilgisi': '21.5 inç FHD kiosk', 'cihazlar': [device.pk],
                           'adet': 1, 'taksit_sayisi': 2, 'taksit_gunu': 15}],
    }, format='json')
    assert response.status_code == 201, response.content
    return Sozlesme.objects.get(pk=response.data['id'])


@pytest.fixture
def pharmacist(v2):
    user = get_user_model().objects.create_user(username='v2-pharmacist', rol='pharmacist', eczane=v2.eczane)
    client = APIClient()
    client.force_authenticate(user=user)
    return user, client


@pytest.fixture
def sms(monkeypatch):
    sent = []
    def send(**kwargs):
        sent.append(kwargs)
        return 'provider-test-id'
    monkeypatch.setattr('apps.abonelik.contract_approval.send_contract_sms', send)
    return sent


def _payload(contract, **extra):
    return {'belge_hash': contract.belge_hash, 'onemli_hukumler_okundu': True, **extra}


def _send(contract, client, sent):
    result = client.post(f'/api/abonelik/sozlesmelerim/{contract.pk}/onay-kodu/', _payload(contract), format='json')
    assert result.status_code == 200, result.content
    assert 'kod' not in result.data
    return re.search(r'onay kodunuz: (\d{6})', sent[-1]['message']).group(1)


def _xml(content):
    with ZipFile(io.BytesIO(content)) as archive:
        return ET.fromstring(archive.read('word/document.xml'))


def test_v2_fixed_contract_tables_and_separate_money_free_delivery(v2):
    assert v2.sozlesme_surumu == CURRENT_VERSION and v2.metin_tarihi == VERSION_DATE
    assert v2.imza_tipi == 'DIJITAL' and v2.gercek_imza_tarihi == v2.baslangic_tarihi
    assert v2.sponsorluk_tarifeleri_snapshot == []
    assert v2.eczaci_sms_telefon == '+905321234567'
    from django.conf import settings
    from pathlib import Path
    source = _xml((Path(settings.BASE_DIR) / 'contract_templates/e-isa_Eczane_Sozlesmesi_Ek1_v3.docx').read_bytes())
    filled = _xml(bytes(v2.ek1_docx_snapshot))
    source_tables, tables = source.findall('.//w:tbl', NS), filled.findall('.//w:tbl', NS)
    # Katkı payı ve bölge tablosu birebir aynı kalır.
    assert len(tables) == len(source_tables) == 9
    for index in (5, 6):
        assert ET.tostring(tables[index]) == ET.tostring(source_tables[index])
    original_body = source.find('./w:body', NS)
    filled_body = filled.find('./w:body', NS)
    for old, new in zip(original_body, filled_body):
        text = ''.join(t.text or '' for t in old.findall('.//w:t', NS))
        if text.startswith('EK-1'):
            break
        if '{{' not in text:
            assert ET.tostring(old) == ET.tostring(new)
    html, missing = contract_preview_html(v2)
    assert not missing
    from apps.belgeler.services import CATALOG
    from lxml.html import fromstring
    for source_html in (html, CATALOG["eczane"]["parts"][0]):
        text = fromstring("<div>" + source_html + "</div>").text_content()
        assert text.index("16.5 Sponsor") < text.index("16.6 Eczane") < text.index("MADDE 17")
        assert "Eczane’de çalınmasından Eczane sorumludur" in text
        assert "sorumluluk Madde 16.6’da düzenlenmiştir" in text
    assert 'MADDE 26' in html and '2.500,00 TL' in html and v2.odeme_iban in html
    assert '2 nüsha olarak düzenlenmiş ve imza altına alınmıştır' not in html
    assert v2.cihaz_planlari.get().toplam_tutar == Decimal('50500.00')
    delivery, missing = contract_preview_html(v2, 'EK2')
    assert not missing
    assert '14:30' not in delivery and 'Teslim yeri' not in delivery and 'Ali Teknik' in delivery and 'V2-TEST-001' in delivery
    assert '2.500' not in delivery and '50.500' not in delivery and '3.900' not in delivery
    assert v2.baslangic_tarihi.strftime('%d.%m.%Y') in delivery


def test_sms_approval_records_evidence_and_freezes_both_documents(v2, pharmacist, sms, settings, admin_client):
    user, client = pharmacist
    settings.TRUSTED_PROXY_CIDRS = ['10.42.0.0/16']
    code = _send(v2, client, sms)
    challenge = SozlesmeSMSDogrulama.objects.get(sozlesme=v2)
    assert challenge.kod_hash != code
    r = client.post(f'/api/abonelik/sozlesmelerim/{v2.pk}/onayla/', _payload(v2, kod=code), format='json',
                    REMOTE_ADDR='10.42.0.124', HTTP_X_FORWARDED_FOR='8.8.4.4, 10.42.1.5', HTTP_USER_AGENT='Test Browser / Mobile')
    assert r.status_code == 200, r.content
    v2.refresh_from_db()
    assert v2.eczaci_onay_ip == '8.8.4.4' and v2.eczaci_onay_cihaz == 'Test Browser / Mobile'
    assert v2.eczaci_onay_surumu == CURRENT_VERSION and v2.onay_kayit_no
    assert v2.onemli_hukumler_onay_tarihi == v2.eczaci_onay_tarihi
    assert v2.onay_kaniti['belge_sha256'] == hashlib.sha256(v2.onaya_sunulan_ek1_docx).hexdigest()
    assert 'Onay bekleniyor' not in v2.onayli_sozlesme_metni
    approved_bytes = bytes(v2.ek1_docx_snapshot), bytes(v2.ek2_docx_snapshot)
    v2.eczane.ad = 'Değişen Eczane'; v2.eczane.save()
    device = v2.cihaz_planlari.get().cihazlar.get(); device.model = 'Değişen Model'; device.save()
    for index, kind in enumerate(('EK1', 'EK2')):
        assert generate_contract_docx(v2, kind)[0] == approved_bytes[index]
        response = client.get(f'/api/abonelik/sozlesmelerim/{v2.pk}/metin/?belge_turu={kind}')
        assert response.status_code == 200 and response.data['dondurulmus']
        assert ('CİHAZ TESLİM' in response.data['html']) == (kind == 'EK2')
    assert admin_client.patch(f'/api/abonelik/sozlesmeler/{v2.pk}/', {'aylik_kullanim_bedeli': '1'}, format='json').status_code == 400
    assert admin_client.put(f'/api/abonelik/sozlesmeler/{v2.pk}/cihaz-planlari/', [], format='json').status_code == 400
    # Başarılı isteğin ağ nedeniyle tekrarı kanıtı veya kodu değiştirmez.
    assert client.post(f'/api/abonelik/sozlesmelerim/{v2.pk}/onayla/', _payload(v2, kod=code), format='json').status_code == 200
    url = f'/api/abonelik/sozlesmeler/{v2.pk}/'
    assert admin_client.delete(url).status_code == 204
    archived = Sozlesme.tum_kayitlar.get(pk=v2.pk)
    assert archived.silinme_tarihi and archived.silen_id
    assert archived.onay_kaniti == v2.onay_kaniti
    assert (bytes(archived.ek1_docx_snapshot), bytes(archived.ek2_docx_snapshot)) == approved_bytes
    assert admin_client.get(url + 'metin/').status_code == 200
    assert client.get(f'/api/abonelik/sozlesmelerim/{v2.pk}/metin/').status_code == 404
    assert admin_client.post(url + 'geri-al/').status_code == 200
    assert client.get(f'/api/abonelik/sozlesmelerim/{v2.pk}/metin/').status_code == 200


def test_deleted_contract_excluded_from_pharmacy_billing_and_updates(v2, pharmacist, admin_client, sms):
    _, client = pharmacist
    code = _send(v2, client, sms)
    url = f'/api/abonelik/sozlesmeler/{v2.pk}/'
    services.faturala_ayri(sozlesme_id=v2.pk, bugun=services.add_months(v2.baslangic_tarihi.replace(day=15), 1))
    previous = list(v2.faturalar.values_list('pk', 'tutar', 'durum'))
    assert previous
    assert client.delete(url).status_code == 403
    assert admin_client.delete(url).status_code == 204
    assert not Sozlesme.objects.filter(pk=v2.pk).exists()
    assert not v2.eczane.sozlesmeler.filter(pk=v2.pk).exists()
    assert services.eczane_aktif_sozlesme(v2.eczane_id) is None
    assert client.get('/api/abonelik/hesabim/').data['sozlesme'] is None
    assert admin_client.patch(url + '?silinen=1', {'notlar': 'test'}, format='json').status_code == 404
    assert services.faturala_ayri(sozlesme_id=v2.pk, bugun=v2.kullanim_bedeli_baslangic) == 0
    assert list(v2.faturalar.values_list('pk', 'tutar', 'durum')) == previous
    for filter_query, expected in [('', False), ('?silinen=1', True), ('?silinen=tumu', True)]:
        rows = admin_client.get('/api/abonelik/sozlesmeler/' + filter_query).json()
        rows = rows if isinstance(rows, list) else rows['results']
        assert any(row['id'] == v2.pk for row in rows) == expected
    assert client.post(url + 'geri-al/').status_code == 403
    assert admin_client.post(url + 'geri-al/').status_code == 200
    assert client.post(f'/api/abonelik/sozlesmelerim/{v2.pk}/onayla/', _payload(v2, kod=code), format='json').status_code == 400


def test_restoring_contract_cannot_overlap_replacement(v2, admin_client):
    url = f'/api/abonelik/sozlesmeler/{v2.pk}/'
    assert admin_client.delete(url).status_code == 204
    result = admin_client.post('/api/abonelik/sozlesmeler/', {
        'eczane': v2.eczane_id, 'baslangic_tarihi': str(v2.baslangic_tarihi),
        'sozlesme_tipi_ay': 24, 'oteleme_ay': 3,
    }, format='json')
    assert result.status_code == 201, result.data
    assert admin_client.post(url + 'geri-al/').status_code == 409
    assert Sozlesme.objects.get(eczane=v2.eczane).pk == result.data['id']


def test_sms_ack_code_expiry_attempts_and_document_changes(v2, pharmacist, sms, admin_client):
    _, client = pharmacist
    url = f'/api/abonelik/sozlesmelerim/{v2.pk}/onayla/'
    send_url = f'/api/abonelik/sozlesmelerim/{v2.pk}/onay-kodu/'
    assert client.post(send_url, _payload(v2, onemli_hukumler_okundu=False), format='json').status_code == 400
    assert not sms
    code = _send(v2, client, sms)
    assert client.post(send_url, _payload(v2), format='json').status_code == 400
    for _ in range(5):
        assert client.post(url, _payload(v2, kod='abcdef'), format='json').status_code == 400
    assert SozlesmeSMSDogrulama.objects.get(sozlesme=v2).deneme == 5
    assert client.post(url, _payload(v2, kod=code), format='json').status_code == 400
    challenge = SozlesmeSMSDogrulama.objects.get(sozlesme=v2)
    challenge.gonderildi -= dt.timedelta(seconds=61); challenge.save()
    code = _send(v2, client, sms)
    SozlesmeSMSDogrulama.objects.filter(sozlesme=v2).update(son_gecerlilik=timezone.now() - dt.timedelta(seconds=1))
    assert client.post(url, _payload(v2, kod=code), format='json').status_code == 400
    SozlesmeSMSDogrulama.objects.filter(sozlesme=v2).update(son_gecerlilik=timezone.now() + dt.timedelta(minutes=1))
    assert admin_client.patch(f'/api/abonelik/sozlesmeler/{v2.pk}/', {'depozito': '3000'}, format='json').status_code == 200
    assert client.post(url, _payload(v2, kod=code), format='json').status_code == 400
    v2.refresh_from_db()
    assert v2.eczaci_onay_tarihi is None


def test_missing_sms_provider_does_not_fake_a_sent_code(v2, pharmacist, settings):
    settings.CONTRACT_SMS_BACKEND = ''
    _, client = pharmacist
    r = client.post(f'/api/abonelik/sozlesmelerim/{v2.pk}/onay-kodu/', _payload(v2), format='json')
    assert r.status_code == 400 and 'yapılandırılmadı' in r.data['detail']
    assert not SozlesmeSMSDogrulama.objects.filter(sozlesme=v2).exists()


@pytest.mark.parametrize('route', ['metin', 'belge-olustur', 'onay-kodu', 'onayla'])
def test_another_pharmacy_cannot_read_or_approve(v2, eczane_b, route):
    other = get_user_model().objects.create_user(username='other-v2', rol='pharmacist', eczane=eczane_b)
    client = APIClient(); client.force_authenticate(user=other)
    method = client.post if route.startswith('onay') else client.get
    assert method(f'/api/abonelik/sozlesmelerim/{v2.pk}/{route}/').status_code == 404


def test_ek2_upload_does_not_bypass_sms(v2, admin_client, monkeypatch):
    storage = MagicMock(); storage.upload_file.return_value = 'sozlesmeler/ek2.pdf'
    monkeypatch.setattr('apps.core.services.storage_service.StorageService', lambda: storage)
    r = admin_client.post(f'/api/abonelik/sozlesmeler/{v2.pk}/islak-imza-yukle/', {
        'belge_turu': 'EK2', 'belge': SimpleUploadedFile('ek2.pdf', b'%PDF-test', content_type='application/pdf')})
    assert r.status_code == 200
    v2.refresh_from_db()
    assert v2.imza_tipi == 'DIJITAL' and v2.onay_gerekli and v2.eczaci_onay_tarihi is None
    assert v2.gercek_imza_tarihi == v2.baslangic_tarihi


@pytest.mark.parametrize('data', [{'oteleme_ay': 7}, {'depozito': '-1'}, {'gercek_imza_tarihi': '2020-01-01'}, {'imza_tipi': 'GECERSIZ'}])
def test_v2_constraints(v2, admin_client, data):
    assert admin_client.patch(f'/api/abonelik/sozlesmeler/{v2.pk}/', data, format='json').status_code == 400


@pytest.mark.parametrize("months", [1, 2])
def test_device_deferral_minimum_three_months(v2, admin_client, months):
    plan = v2.cihaz_planlari.get()
    result = admin_client.patch(f'/api/abonelik/sozlesmeler/{v2.pk}/', {
        'cihaz_planlari': [{'id': plan.pk, 'oteleme_ay': months}],
    }, format='json')
    assert result.status_code == 400 and 'oteleme_ay' in str(result.data)
    plan.refresh_from_db()
    assert plan.oteleme_ay != months


def test_billing_starts_at_activation_plus_deferral(v2):
    assert not Fatura.objects.filter(sozlesme=v2, tip='KULLANIM_BEDELI').exists()
    start = v2.kullanim_bedeli_baslangic
    issue = services.aylik_kesim_tarihi(start)
    services.faturala_ayri(bugun=issue - dt.timedelta(days=1), sozlesme_id=v2.pk)
    assert not Fatura.objects.filter(sozlesme=v2, tip='KULLANIM_BEDELI').exists()
    services.faturala_ayri(bugun=issue, sozlesme_id=v2.pk)
    assert Fatura.objects.filter(sozlesme=v2, tip='KULLANIM_BEDELI').earliest('hizmet_baslangic').hizmet_baslangic == start
    plan = v2.cihaz_planlari.get()
    assert services.cihaz_donem_tarihi(plan, 1).day == 15
    assert sum(Fatura.objects.filter(cihaz_plani=plan).values_list('matrah', flat=True)) == Decimal('50500.00')


@pytest.mark.parametrize('peer,forwarded,expected', [
    ('10.42.0.124', '8.8.8.8, 10.42.0.5', '8.8.8.8'),
    ('8.8.4.4', '1.1.1.1', '8.8.4.4'),
    ('10.42.0.124', 'spoof, 8.8.8.8', '10.42.0.124'),
    ('10.42.0.124', '1.1.1.1, 8.8.8.8', '8.8.8.8'),
    ('10.42.0.124', '2001:4860:4860::8888', '2001:4860:4860::8888'),
])
def test_client_ip_uses_only_trusted_proxy_chain(settings, peer, forwarded, expected):
    settings.TRUSTED_PROXY_CIDRS = ['10.42.0.0/16']
    request = RequestFactory().get('/', REMOTE_ADDR=peer, HTTP_X_FORWARDED_FOR=forwarded)
    assert get_client_ip(request) == expected


def test_contract_downloads_as_word_and_pdf(v2, pharmacist):
    _, client = pharmacist
    url = f'/api/abonelik/sozlesmelerim/{v2.pk}/belge-olustur/?belge_turu=EK2'
    r = client.get(url)
    assert r.status_code == 200, getattr(r, 'data', None)
    assert r['Content-Type'].endswith('wordprocessingml.document')
    assert b''.join(r.streaming_content).startswith(b'PK')
    response = client.get(url + '&dosya_tipi=pdf')
    assert response.status_code == 200 and b''.join(response.streaming_content).startswith(b'%PDF-')


def test_releasing_next_version_does_not_replace_existing_text(v2, monkeypatch):
    before = generate_contract_docx(v2, 'EK1')[0]
    monkeypatch.setattr('apps.abonelik.contract_versions.CURRENT_VERSION', 'NEXT-VERSION')
    assert generate_contract_docx(v2, 'EK1')[0] == before


def test_serial_and_selected_screen_must_match(v2, admin_client):
    plan = v2.cihaz_planlari.get()
    response = admin_client.patch(f'/api/abonelik/sozlesmeler/{v2.pk}/', {
        'cihaz_planlari': [{'id': plan.pk, 'tip': 'SATILIK', 'cihaz_bilgisi': '15.6 inç FHD kiosk',
                           'cihazlar': list(plan.cihazlar.values_list('pk', flat=True)), 'adet': 1}],
    }, format='json')
    assert response.status_code == 400 and 'cihazlar' in response.data


def test_new_draft_content_is_html_escaped(v2, admin_client, pharmacist):
    _, client = pharmacist
    response = admin_client.patch(f'/api/pharmacies/{v2.eczane_id}/',
        {'ad': '<img src=x onerror=alert(1)>'}, format='json')
    assert response.status_code == 200
    html = client.get(f'/api/abonelik/sozlesmelerim/{v2.pk}/metin/').data['html']
    assert '<img' not in html and '&lt;img' in html


def test_contract_fields_come_from_pharmacy_and_company(admin_client, eczane, eczane_kimlik):
    from apps.sirket.models import BankaHesabi, SirketProfili
    company, _ = SirketProfili.objects.get_or_create(sabit_anahtar="EISA", defaults={"ticari_unvan": "Test AŞ"})
    bank = BankaHesabi.objects.create(sirket=company, iban="TR330006100519786457841326",
                                     hesap_sahibi="Test AŞ", banka_adi="Şirket Bankası", varsayilan=True)
    stale = {"eczane_unvani": "Eski", "eczaci_adi": "Yanlış", "eczane_adresi": "Başka adres",
             "eczaci_sms_telefon": "05329999999", "odeme_banka": "Başka banka", "odeme_iban": "TR00"}
    response = admin_client.post("/api/pharmacies/", {
        **eczane_kimlik, "ad": "Kart Eczanesi", "il": eczane.il_id, "ilce": eczane.ilce_id,
        "telefon": "03121234567", "eczaci_sms_telefon": "05321112233", "banka_adi": "Eczane Bankası",
        "sozlesme": {**stale, "sozlesme_tipi_ay": 24, "baslangic_tarihi": str(timezone.localdate())},
    }, format="json")
    assert response.status_code == 201, response.data
    c = Sozlesme.objects.get(eczane_id=response.data["id"])
    assert c.eczane_unvani == "Kart Eczanesi" and c.eczaci_adi == eczane_kimlik["sahip_adi"]
    assert c.eczane_adresi == eczane_kimlik["adres"] and c.eczaci_sms_telefon == "+905321112233"
    assert (c.odeme_iban, c.odeme_banka) == (bank.iban, bank.banka_adi)
    edited = admin_client.patch(f"/api/abonelik/sozlesmeler/{c.pk}/", stale, format="json")
    assert edited.status_code == 200 and all(edited.data[k] == getattr(c, k) for k in stale)


def test_card_update_refreshes_unsigned_document_and_revokes_code(admin_client, v2, pharmacist, sms):
    _send(v2, pharmacist[1], sms)
    previous = v2.belge_hash
    response = admin_client.patch(f"/api/pharmacies/{v2.eczane_id}/", {
        "sahip_adi": "Ecz. Yeni İsim", "adres": "Yeni adres", "eczaci_sms_telefon": "05421234567",
    }, format="json")
    assert response.status_code == 200, response.data
    v2.refresh_from_db()
    assert v2.eczaci_sms_telefon == "+905421234567" and v2.belge_hash != previous
    assert SozlesmeSMSDogrulama.objects.get(sozlesme=v2).son_gecerlilik <= timezone.now()
    html = contract_preview_html(v2)[0]
    assert "Ecz. Yeni İsim" in html and "Yeni adres" in html


@pytest.mark.parametrize("signed", ["sms", "wet"])
def test_card_update_leaves_signed_document_unchanged(admin_client, v2, signed):
    if signed == "sms":
        v2.eczaci_onay_tarihi = timezone.now()
    else:
        v2.islak_imza_url = "signed.pdf"
    v2.save()
    original = bytes(v2.ek1_docx_snapshot), v2.belge_hash, v2.eczane_unvani, v2.eczaci_sms_telefon
    response = admin_client.patch(f"/api/pharmacies/{v2.eczane_id}/", {
        "ad": "Başka Unvan", "telefon": "05421234567",
    }, format="json")
    assert response.status_code == 200
    v2.refresh_from_db()
    assert (bytes(v2.ek1_docx_snapshot), v2.belge_hash, v2.eczane_unvani, v2.eczaci_sms_telefon) == original


@pytest.mark.parametrize("method", ["EIMZA", "MOBIL"])
def test_unavailable_methods_only_in_text(admin_client, v2, method):
    text, _ = contract_preview_html(v2)
    assert "mobil imza veya e-imza" in text and "birinin kullanılması yeterlidir" in text
    url = f"/api/abonelik/sozlesmeler/{v2.pk}/"
    assert admin_client.patch(url, {"imza_tipi": method}, format="json").status_code == 400
    assert admin_client.post(url + "islak-imza-yukle/", {
        "belge_turu": "EK2", "imza_tipi": method, "belge": SimpleUploadedFile("test.pdf", b"%PDF-test")
    }).status_code == 400


def test_wet_contract_approval(admin_client, v2, pharmacist, monkeypatch):
    method = "ISLAK"
    url = f"/api/abonelik/sozlesmeler/{v2.pk}/"
    updated = admin_client.patch(url, {"imza_tipi": method}, format="json")
    assert updated.status_code == 200, updated.data
    assert updated.data["imza_tipi"] == method and not updated.data["onay_gerekli"]
    v2.refresh_from_db()
    assert pharmacist[1].post(f"/api/abonelik/sozlesmelerim/{v2.pk}/onay-kodu/", _payload(v2), format="json").status_code == 400
    storage = MagicMock()
    storage.upload_file.return_value = "sozlesmeler/imza.pdf"
    monkeypatch.setattr("apps.core.services.storage_service.StorageService", lambda: storage)
    def upload():
        return admin_client.post(url + "islak-imza-yukle/", {
            "belge": SimpleUploadedFile("imza.pdf", b"%PDF-test", content_type="application/pdf")})
    assert upload().status_code == 200
    assert upload().status_code == 400
    assert admin_client.patch(url, {"imza_tipi": "DIJITAL"}, format="json").status_code == 400
    v2.refresh_from_db()
    assert v2.imza_tipi == method and not v2.eczaci_onay_tarihi and v2.islak_imza_url


def test_delivery_code_is_independent(admin_client, v2, pharmacist, sms):
    from apps.sirket.models import SirketProfili
    SirketProfili.objects.update_or_create(sabit_anahtar="EISA", defaults={"ticari_unvan": "Test AŞ"})
    path = f"/api/abonelik/sozlesmeler/{v2.pk}/teslim-formu/"
    info = admin_client.get(path).data
    data = dict(info["form"], version=0, imza_tipi="DIJITAL", kontroller=info["checks"], hasar="yok")
    response = admin_client.post(path, data, format="json")
    assert response.status_code == 200, response.data
    client = pharmacist[1]
    own = f"/api/abonelik/sozlesmelerim/{v2.pk}/"
    notice = client.get(own + "metin/?belge_turu=EK2").data
    assert not notice["eksik_alanlar"], notice
    payload = dict(belge_turu="EK2", belge_hash=notice["belge_hash"], teslim_okundu=True)
    result = client.post(own + "onay-kodu/", payload, format="json")
    assert result.status_code == 200, result.data
    code = re.search(r"onay kodunuz: ([0-9]{6})", sms[-1]["message"]).group(1)
    assert client.post(own + "onayla/", _payload(v2, kod=code), format="json").status_code == 400
    assert client.post(own + "onayla/", dict(payload, kod=code), format="json").status_code == 200
    v2.refresh_from_db()
    assert not v2.eczaci_onay_tarihi and v2.ek2_onay_kaniti["surum"] == 1
    assert not admin_client.get(path).data["editable"]


def test_snapshot_prices_and_warranty(eczane, admin_client):
    from apps.abonelik.contract_versions import default_matrix
    from apps.abonelik.models import FiyatTanimi
    from apps.belgeler.services import context
    matrix = default_matrix()
    matrix["21.5"]["2"] = "52400.00"
    row = FiyatTanimi.objects.create(gecerlilik_baslangic=timezone.localdate(), cihaz_fiyatlari=matrix,
                                    abonelik_bedeli=4100)
    device = FizikselCihaz.objects.create(seri_no="PRICE01", model="FHD", ekran_boyutu="21.5")
    assert device.garanti_ay == 24
    device.garanti_ay = 36
    device.save()
    response = admin_client.post("/api/abonelik/sozlesmeler/", {
        "eczane": eczane.pk, "sozlesme_tipi_ay": 24, "baslangic_tarihi": str(timezone.localdate()),
        "imza_tipi": "ISLAK", "cihaz_planlari": [{"tip": "SATILIK", "cihazlar": [device.pk],
            "taksit_sayisi": 2, "taksit_gunu": 15}]}, format="json")
    assert response.status_code == 201, response.data
    contract = Sozlesme.objects.get(pk=response.data["id"])
    assert contract.imza_tipi == "ISLAK"
    assert contract.cihaz_planlari.get().toplam_tutar == Decimal("52400")
    row.cihaz_fiyatlari = default_matrix()
    row.save()
    contract.refresh_from_db()
    text, _ = contract_preview_html(contract)
    assert "52.400,00 TL" in text and "36 ay" in text and "4.100,00 TL" in text
    assert "52.400,00 TL" in context(contract)["tablo.cihaz_fiyatlari"]

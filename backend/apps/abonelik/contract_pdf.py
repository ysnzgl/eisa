"""DOCX'in sayfa, tablo ve yazı stillerini koruyarak PDF üretir."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from django.conf import settings

from .contract_docx import ContractTemplateError, generate_contract_docx


def generate_contract_pdf(contract, kind):
    content, missing = generate_contract_docx(contract, kind)
    executable = getattr(settings, "CONTRACT_LIBREOFFICE_BIN", "") or shutil.which("libreoffice") or shutil.which("soffice")
    if not executable:
        raise ContractTemplateError("PDF dönüştürücü kurulu değil. Sunucuda LibreOffice yapılandırılmalıdır.")
    with tempfile.TemporaryDirectory(prefix="eisa-contract-") as directory:
        work = Path(directory)
        source = work / "belge.docx"
        source.write_bytes(content)
        env = {**os.environ, "HOME": str(work), "TMPDIR": str(work)}
        try:
            result = subprocess.run([
                executable, f"-env:UserInstallation={(work / 'profile').as_uri()}",
                "--headless", "--nologo", "--nodefault", "--nolockcheck", "--norestore",
                "--convert-to", "pdf:writer_pdf_Export", "--outdir", str(work), str(source),
            ], capture_output=True, timeout=25, env=env, check=False,
               creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
        except (OSError, subprocess.TimeoutExpired) as exc:
            raise ContractTemplateError("PDF oluşturulamadı; lütfen tekrar deneyin.") from exc
        output = work / "belge.pdf"
        if result.returncode or not output.is_file():
            raise ContractTemplateError("PDF oluşturulamadı; dönüştürücü ayarlarını kontrol edin.")
        pdf = output.read_bytes()
        if not pdf.startswith(b"%PDF-"):
            raise ContractTemplateError("Geçerli PDF üretilemedi.")
        return pdf, missing

"""Shared, offline HTML subset for editable Word files and paginated A4 outputs."""

import base64
import io
from html import escape
from pathlib import Path
from threading import RLock

import nh3
from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Mm, Pt
from lxml import html
from PIL import Image as Raster
from pypdf import PdfWriter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Image,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from reportlab.platypus.doctemplate import LayoutError
from rest_framework.exceptions import ValidationError

LOCK = RLock()
for suffix in ("", "-Bold", "-Oblique", "-BoldOblique"):
    pdfmetrics.registerFont(
        TTFont("Eisa" + suffix, str(Path(__file__).parent / "fonts" / f"DejaVuSans{suffix}.ttf"))
    )
pdfmetrics.registerFontFamily(
    "Eisa", normal="Eisa", bold="Eisa-Bold", italic="Eisa-Oblique", boldItalic="Eisa-BoldOblique"
)

for suffix in ("", "-Bold", "-Italic", "-BoldItalic"):
    pdfmetrics.registerFont(
        TTFont("Serif" + suffix, str(Path(__file__).parent / "fonts" / f"DejaVuSerif{suffix}.ttf"))
    )
pdfmetrics.registerFontFamily(
    "Serif", normal="Serif", bold="Serif-Bold", italic="Serif-Italic", boldItalic="Serif-BoldItalic"
)


def picture(node):
    try:
        prefix, raw = node.get("src", "").split(",", 1)
        if prefix not in ("data:image/png;base64", "data:image/jpeg;base64"):
            raise ValueError
        buf = io.BytesIO(base64.b64decode(raw, validate=True))
        with Raster.open(buf) as im:
            if im.format not in ("JPEG", "PNG") or im.width * im.height > 8000000:
                raise ValueError
            w, h = im.size
            im.verify()
        scale = min(140 / w, 100 / h, 0.26)
        buf.seek(0)
        return buf, w * scale, h * scale
    except (ValueError, OSError, SyntaxError, Raster.DecompressionBombError) as exc:
        raise ValidationError(
            {"detail": "Geçersiz görsel. En fazla 8 megapiksel PNG veya JPEG kullanın."}
        ) from exc


TAGS = set(
    "img p h1 h2 h3 h4 h5 h6 div article section span br strong b i em u s hr table thead tbody tr td th ul ol li blockquote".split()
)


def clean(source):
    return nh3.clean(
        source,
        tags=TAGS,
        url_schemes={"data"},
        attributes={"img": {"src"}, "*": {"style", "data-condition"}, "td": {"colspan"}, "th": {"colspan"}, "table": {"data-border"}},
        filter_style_properties={"text-align", "font-size", "font-family"},
    )


def blocks(source):
    tree = html.fragment_fromstring(clean(source), create_parent="article")
    for node in tree.iterdescendants():
        if any(a.tag in ("table", "li") for a in node.iterancestors()):
            continue
        if node.tag in ("img", "table", "p", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "li"):
            yield node


def chunks(node, styles=()):
    if node.tag == "br":
        yield "\n", styles
    if node.text:
        yield node.text, styles
    for child in node:
        if child.tag == "p" and child.getprevious() is not None:
            yield "\n", styles
        yield from chunks(child, (*styles, child.tag))
        if child.tail:
            yield child.tail, styles


def runs(node):
    if node.tag == "li":
        parent = node.getparent()
        yield (f"{parent.index(node) + 1}. " if parent.tag == "ol" else "• "), False, False, False
    for value, styles in chunks(node):
        yield value, bool({"strong", "b"} & set(styles)), bool({"em", "i"} & set(styles)), "u" in styles


def style(node):
    attrs = dict(k.strip().lower().split(":", 1) for k in node.get("style", "").split(";") if ":" in k)
    align = {"center": 1, "right": 2, "justify": 4}.get(
        attrs.get("text-align", "").strip(), 1 if node.tag == "h1" else 0
    )
    size = {"h1": 14, "h2": 11, "h3": 10}.get(node.tag, 9.5)
    try:
        size = max(7, min(30, float(attrs["font-size"].strip().removesuffix("pt"))))
    except (KeyError, ValueError):
        pass
    return align, size


def rows(node):
    grid = []
    for tr in node.xpath("./tr|./tbody/tr|./thead/tr"):
        cells = tr.xpath("./td|./th")
        if cells:
            grid.append(cells)
    return grid


def word(data, ref="", *, template=False):
    doc = Document()
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Mm(210), Mm(297)
    sec.left_margin = sec.right_margin = Mm(19)
    sec.top_margin = sec.bottom_margin = Mm(23)
    heading = sec.header.paragraphs[0]
    heading.add_run().add_picture(str(Path(__file__).with_name("logo.png")), width=Mm(23))
    heading.add_run("   " + data["header"] + "    " + ref).font.size = Pt(9)
    foot = sec.footer.paragraphs[0]
    foot.text = data["footer"] + "     •     Sayfa "
    field = OxmlElement("w:fldSimple")
    field.set(qn("w:instr"), "PAGE")
    foot._p.append(field)

    def mark(p, name):
        start = OxmlElement("w:bookmarkStart")
        end = OxmlElement("w:bookmarkEnd")
        start.set(qn("w:name"), name)
        for el in (start, end):
            el.set(qn("w:id"), str(bookmark_id))
            p._p.append(el)

    bookmark_id = 0

    def fill(p, node, cell=False):
        nonlocal bookmark_id
        if template and node.get("data-condition"):
            bookmark_id += 1
            mark(p, f"eisa_condition_{node.get('data-condition')}_{bookmark_id}")
        align, size = style(node)
        p.alignment = 3 if align == 4 else align
        p.paragraph_format.space_after = Pt(3 if cell else 6)
        p.paragraph_format.keep_with_next = node.tag.startswith("h")
        for value, b, i, u in runs(node):
            r = p.add_run(value)
            r.bold, r.italic, r.underline = b or node.tag.startswith("h"), i, u
            r.font.size = Pt(8 if cell else size)
            r.font.name = "Times New Roman" if "serif" in node.get("style", "").lower() else "Arial"

    for idx, source in enumerate(data["parts"]):
        if idx:
            divider = doc.add_page_break()
            if template:
                bookmark_id += 1
                mark(divider, f"eisa_section_{idx}")
        for node in blocks(source):
            if node.tag == "img":
                buf, w, h = picture(node)
                doc.add_picture(buf, width=Mm(w), height=Mm(h))
            elif node.tag == "table":
                grid = rows(node)
                if not grid:
                    continue
                table = doc.add_table(rows=0, cols=max(map(len, grid)))
                if node.get("data-border") == "none":
                    borders = OxmlElement("w:tblBorders")
                    for side in ("top", "left", "bottom", "right", "insideH", "insideV"):
                        edge = OxmlElement("w:" + side)
                        edge.set(qn("w:val"), "nil")
                        borders.append(edge)
                    table._tbl.tblPr.append(borders)
                else:
                    table.style = "Table Grid"
                for row in grid:
                    cells = table.add_row().cells
                    for cell, element in zip(cells, row):
                        fill(cell.paragraphs[0], element, True)
            elif node.tag == "hr":
                doc.add_page_break()
            else:
                fill(doc.add_paragraph(), node)
    out = io.BytesIO()
    doc.save(out)
    return out.getvalue()


def paragraph(node, cell=False):
    heading = node.tag.startswith("h")
    align, size = style(node)
    size = 8 if cell else size
    text = ""
    for value, b, i, u in runs(node):
        value = escape(value).replace("\n", "<br/>")
        for tag, active in (("b", b), ("i", i), ("u", u)):
            if active:
                value = f"<{tag}>{value}</{tag}>"
        text += value
    name = "Serif" if "serif" in node.get("style", "").lower() else "Eisa"
    return Paragraph(
        text or "&#160;",
        ParagraphStyle(
            "eisa",
            fontName=name + "-Bold" if heading else name,
            fontSize=size,
            leading=size * 1.4,
            alignment=align,
            textColor=colors.HexColor("#103753" if heading else "#162638"),
            spaceBefore=7 if heading else 0,
            spaceAfter=0 if cell else 5,
            keepWithNext=heading,
            allowOrphans=0,
        ),
    )


def pdf(data, ref=""):
    out = io.BytesIO()
    doc = SimpleDocTemplate(
        out,
        pagesize=A4,
        title=ref or "e-isa",
        author="e-isa",
        topMargin=23 * mm,
        bottomMargin=22 * mm,
        leftMargin=17 * mm,
        rightMargin=17 * mm,
    )

    def frame(canvas, doc):
        canvas.saveState()
        canvas.setFillColorRGB(0.04, 0.26, 0.35)
        canvas.setFont("Eisa-Bold", 11)
        canvas.drawImage(
            str(Path(__file__).with_name("logo.png")), 19 * mm, 280 * mm, 26 * mm, 8.67 * mm, mask="auto"
        )
        if data["header"] != "e-isa":
            canvas.setFont("Eisa-Bold", 8)
            canvas.drawString(48 * mm, 282 * mm, data["header"][:38])
        canvas.setFont("Eisa", 8)
        canvas.drawRightString(191 * mm, 281 * mm, ref[:55])
        canvas.setStrokeColorRGB(0.13, 0.54, 0.54)
        for y in (278, 18):
            canvas.line(19 * mm, y * mm, 191 * mm, y * mm)
        canvas.drawString(19 * mm, 12 * mm, data["footer"][:82])
        canvas.drawRightString(191 * mm, 12 * mm, f"Sayfa {doc.page}")
        canvas.restoreState()

    story = []
    for idx, source in enumerate(data["parts"]):
        if idx:
            story.append(PageBreak())
        for node in blocks(source):
            if node.tag == "img":
                buf, w, h = picture(node)
                story.append(Image(buf, width=w * mm, height=h * mm))
            elif node.tag == "hr":
                story.append(PageBreak())
            elif node.tag == "table":
                grid = rows(node)
                if not grid:
                    continue
                n = max(map(len, grid))
                cells = [[paragraph(c, True) for c in row] + [""] * (n - len(row)) for row in grid]
                formatting = [
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
                if node.get("data-border") != "none":
                    formatting.extend([
                        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#afc3ce")),
                        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e7f2f4")),
                    ])
                if "İmza" in node.text_content() or "İMZA" in node.text_content():
                    formatting.append(("BOTTOMPADDING", (0, -1), (-1, -1), 35))
                story.extend(
                    [
                        Table(
                            cells,
                            colWidths=[(doc.width - 13) / n] * n,
                            repeatRows=int(len(grid) > 2),
                            splitInRow=1,
                            style=TableStyle(formatting),
                        ),
                        Spacer(1, 6),
                    ]
                )
            else:
                story.append(paragraph(node))
    with LOCK:
        try:
            doc.build(story, onFirstPage=frame, onLaterPages=frame)
        except (ValueError, IndexError, TypeError, RuntimeError, LayoutError) as exc:
            raise ValidationError({"detail": "Sayfa düzenini ve tablo boyutlarını kontrol edin."}) from exc
    return out.getvalue()


def merge(*documents):
    writer = PdfWriter()
    for blob in documents:
        writer.append(io.BytesIO(bytes(blob)))
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()

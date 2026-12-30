"""Shared, offline HTML subset for editable Word files and paginated A4 outputs."""

import base64
import io
import re
from html import escape
from pathlib import Path
from threading import RLock

import nh3
from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Mm, Pt, RGBColor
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
    HRFlowable,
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
LOGO = Path(__file__).with_name("logo.png")
LOGO_WIDTH_MM = 22.225  # Word header width (800100 EMU)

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
        filter_style_properties={
            "text-align", "font-size", "font-family", "border-top", "border-bottom",
            "color", "background-color", "margin-top", "margin-bottom", "margin-left", "text-indent",
        },
    )


def blocks(source):
    tree = html.fragment_fromstring(clean(source), create_parent="article")
    for node in tree.iterdescendants():
        if any(a.tag in ("table", "li") for a in node.iterancestors()):
            continue
        if node.tag in ("img", "table", "p", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "li"):
            yield node


def css(node):
    rules = {}
    for rule in node.get("style", "").split(";"):
        key, _, value = rule.partition(":")
        rules[key.strip().lower()] = value.strip()
    return rules


def css_color(value):
    if re.fullmatch(r"#[a-fA-F0-9]{6}", value):
        return value
    match = re.fullmatch(r"rgb\((\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})\)", value)
    if match:
        return "#" + "".join(f"{min(int(v), 255):02x}" for v in match.groups())


def points(value, default, minimum=0, maximum=144):
    if re.fullmatch(r"\d{1,3}(?:\.\d+)?pt", value):
        return max(minimum, min(maximum, float(value[:-2])))
    return default


def indents(node):
    attrs = css(node)
    left = points(attrs.get("margin-left", ""), 0)
    first = attrs.get("text-indent", "")
    offset = points(first.removeprefix("-"), 0)
    return left, -min(offset, left) if first.startswith("-") else offset


def runs(node, styles=frozenset(), attrs=None):
    attrs = {**(attrs or {}), **css(node)}
    styles = styles | {node.tag}
    if node.tag == "li":
        parent = node.getparent()
        yield (f"{parent.index(node) + 1}. " if parent.tag == "ol" else "• "), styles, attrs
    if node.tag == "br":
        yield "\n", styles, attrs
    if node.text:
        yield node.text, styles, attrs
    for child in node:
        if child.tag == "p" and child.getprevious() is not None:
            yield "\n", styles, attrs
        yield from runs(child, styles, attrs)
        if child.tail:
            yield child.tail, styles, attrs


def style(node, cell):
    attrs = css(node)
    if cell and node.find("p") is not None:
        attrs.update(css(node.find("p")))
    align = {"center": 1, "right": 2, "justify": 4}.get(
        attrs.get("text-align"), 1 if node.tag == "h1" else 0
    )
    size = 8 if cell else {"h1": 14, "h2": 11, "h3": 10}.get(node.tag, 9.5)
    return (align, points(attrs.get("font-size", ""), size, 1),
            points(attrs.get("margin-top", ""), 7 if node.tag.startswith("h") else 0),
            points(attrs.get("margin-bottom", ""), 0 if cell else 5))


def family(attrs):
    name = attrs.get("font-family", "").strip("'\"")
    if name.lower() == "serif":
        return "Times New Roman"
    return name if re.fullmatch(r"[\w -]{1,64}", name) else "Arial"


def shade(element, bg):
    if bg:
        fill = OxmlElement("w:shd")
        fill.set(qn("w:fill"), bg[1:])
        element.append(fill)


def paragraph_borders(node):
    for rule in node.get("style", "").split(";"):
        name, _, value = rule.partition(":")
        if name.strip() not in ("border-top", "border-bottom"):
            continue
        # Browsers serialize hex colors as rgb() when the editor saves HTML.
        match = re.fullmatch(
            r"(\d{1,2}(?:\.\d+)?|\.\d+)pt\s+solid\s+(?:#([a-fA-F0-9]{6})|rgb\((\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})\))",
            value.strip(),
        )
        if match:
            color = match[2] or "".join(f"{min(int(v), 255):02x}" for v in match.groups()[2:])
            yield name.strip().split("-")[1], max(.25, min(12, float(match[1]))), color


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
    sec.header_distance = Mm(9)
    heading = sec.header.paragraphs[0]
    heading.add_run().add_picture(str(LOGO), width=Mm(LOGO_WIDTH_MM))
    label = "" if data["header"] == "e-isa" else data["header"]
    heading.add_run("   " + label + "    " + ref).font.size = Pt(9)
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
        align, size, before, after = style(node, cell)
        p.alignment = 3 if align == 4 else align
        left, offset = indents(node)
        p.paragraph_format.left_indent = Pt(left)
        p.paragraph_format.first_line_indent = Pt(offset)
        p.paragraph_format.space_before = Pt(before)
        p.paragraph_format.space_after = Pt(after)
        p.paragraph_format.keep_with_next = node.tag.startswith("h")
        edges = OxmlElement("w:pBdr")
        for side, width, color in paragraph_borders(node):
            edge = OxmlElement("w:" + side)
            edge.set(qn("w:val"), "single")
            edge.set(qn("w:sz"), str(round(width * 8)))
            edge.set(qn("w:color"), color)
            edges.append(edge)
        if len(edges):
            p._p.get_or_add_pPr().append(edges)
        for value, tags, attrs in runs(node):
            r = p.add_run(value)
            r.bold = bool(tags & {"strong", "b"}) or node.tag.startswith("h")
            r.italic, r.underline = bool(tags & {"em", "i"}), "u" in tags
            r.font.strike = "s" in tags
            r.font.size = Pt(points(attrs.get("font-size", ""), size, 1))
            r.font.name = family(attrs)
            ink = css_color(attrs.get("color", ""))
            if ink:
                r.font.color.rgb = RGBColor.from_string(ink[1:])
            if not cell or attrs.get("background-color") != css(node).get("background-color"):
                shade(r._r.get_or_add_rPr(), css_color(attrs.get("background-color", "")))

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
                        shade(cell._tc.get_or_add_tcPr(), css_color(css(element).get("background-color", "")))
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
    align, size, before, after = style(node, cell)
    text = ""
    left, offset = indents(node)
    largest = size
    for value, tags, attrs in runs(node):
        value = escape(value).replace("\n", "<br/>")
        for tag, active in (("b", heading or tags & {"strong", "b"}), ("i", tags & {"em", "i"}),
                            ("u", "u" in tags), ("strike", "s" in tags)):
            if active:
                value = f"<{tag}>{value}</{tag}>"
        name = "Serif" if family(attrs).lower() in ("times new roman", "georgia", "cambria") else "Eisa"
        pt = points(attrs.get("font-size", ""), size, 1)
        largest = max(largest, pt)
        ink = css_color(attrs.get("color", "")) or "#000000"
        bg = css_color(attrs.get("background-color", ""))
        back = f' backColor="{bg}"' if bg and not cell else ""
        text += f'<font name="{name}" size="{pt}" color="{ink}"{back}>{value}</font>'
    return Paragraph(
        text or "&#160;",
        ParagraphStyle(
            "eisa",
            fontName="Eisa",
            fontSize=size,
            leading=largest * 1.3,
            leftIndent=left,
            firstLineIndent=offset,
            alignment=align,
            spaceBefore=before,
            spaceAfter=after,
            keepWithNext=heading,
            allowOrphans=0,
        ),
    )


def pdf(data, ref="", *, title=""):
    out = io.BytesIO()
    doc = SimpleDocTemplate(
        out,
        pagesize=A4,
        title=title or ref or "e-isa",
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
            str(LOGO), 19 * mm, 279 * mm, LOGO_WIDTH_MM * mm, 9.525 * mm,
            preserveAspectRatio=True, mask="auto"
        )
        if data["header"] != "e-isa":
            canvas.setFont("Eisa-Bold", 8)
            canvas.drawString(48 * mm, 282 * mm, data["header"][:38])
        canvas.setFont("Eisa", 8)
        canvas.drawRightString(191 * mm, 281 * mm, ref[:55])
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
                for y, row in enumerate(grid):
                    for x, element in enumerate(row):
                        bg = css_color(css(element).get("background-color", ""))
                        if bg:
                            formatting.append(("BACKGROUND", (x, y), (x, y), colors.HexColor(bg)))
                if node.get("data-border") != "none":
                    formatting.extend([
                        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#afc3ce")),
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
                lines = {
                    side: HRFlowable(width="100%", thickness=width, color=colors.HexColor("#" + color))
                    for side, width, color in paragraph_borders(node)
                }
                if "top" in lines:
                    story.append(lines["top"])
                if node.text_content() or not lines:
                    story.append(paragraph(node))
                if "bottom" in lines:
                    story.append(lines["bottom"])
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

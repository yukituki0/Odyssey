import sys
from docx import Document
from docx.shared import Pt, RGBColor, Mm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from content import BLOCKS

doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Mm(210), Mm(297)
sec.left_margin = sec.right_margin = Mm(25)
sec.top_margin, sec.bottom_margin = Mm(20), Mm(15)

def font(run, size, bold=False, color=None, face='함초롬바탕'):
    run.font.size = Pt(size); run.bold = bold; run.font.name = face
    run._element.rPr.rFonts.set(qn('w:eastAsia'), face)
    if color: run.font.color.rgb = RGBColor.from_string(color)

def para(text, size=10.5, bold=False, color=None, face='함초롬바탕', align=None, before=0, after=4, indent=None):
    p = doc.add_paragraph()
    if align: p.alignment = align
    pf = p.paragraph_format; pf.space_before = Pt(before); pf.space_after = Pt(after); pf.line_spacing = 1.4
    if indent: pf.left_indent = Pt(indent); pf.first_line_indent = Pt(-indent)
    font(p.add_run(text), size, bold, color, face)
    return p

def shade(cell, hexcolor):
    tcPr = cell._element.get_or_add_tcPr()
    s = OxmlElement('w:shd'); s.set(qn('w:val'), 'clear'); s.set(qn('w:color'), 'auto'); s.set(qn('w:fill'), hexcolor); tcPr.append(s)

W = 160  # mm
for blk in BLOCKS:
    k = blk[0]
    if k == 'title': para(blk[1], 20, True, face='함초롬돋움', align=WD_ALIGN_PARAGRAPH.CENTER, after=2)
    elif k == 'sub': para(blk[1], 11, color='555555', face='함초롬돋움', align=WD_ALIGN_PARAGRAPH.CENTER, after=14)
    elif k == 'h': para(blk[1], 13, True, '1F3864', '함초롬돋움', before=16, after=6)
    elif k == 'p': para(blk[1], before=4, after=4)
    elif k == 'b': para('○ ' + blk[1], indent=14, after=2)
    elif k == 'note': para(blk[1], 9.5, color='555555', before=4)
    elif k == 'table':
        widths, rows = blk[1], blk[2]
        t = doc.add_table(rows=len(rows), cols=len(widths)); t.style = 'Table Grid'; t.alignment = WD_TABLE_ALIGNMENT.CENTER
        money = len(widths) == 5
        for r, row in enumerate(rows):
            for c, txt in enumerate(row):
                cell = t.cell(r, c); cell.width = Mm(W * widths[c] / 100)
                p = cell.paragraphs[0]
                head = r == 0
                if head or c == 0: p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                if money and c >= 2 and not head: p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
                bold = head or txt in ('소계', '합계', '예비비 (10%)') or row[0] == '합계'
                font(p.add_run(txt), 10, bold, face='함초롬돋움' if bold else '함초롬바탕')
                if head: shade(cell, 'DCE3EE')
                elif row[0] == '합계' or (money and row[0] == ''): shade(cell, 'F2F2F2')
doc.save(sys.argv[1])

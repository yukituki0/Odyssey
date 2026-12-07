# 계획안 만들기:  python3 tools/plan/make_plan.py docs/odyssey-plan
#   → docs/odyssey-plan.hwpx (한글), docs/odyssey-plan.docx (예비)
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from hwpx import Doc
from content import TITLE, DEPT, LEADERS, LINES, ITEMS, RESERVE

FONTS = ['맑은 고딕', '한양신명조', '함초롬바탕']
#        크기, 글꼴, 굵게, 색        — 원본 양식에서 읽은 값
CHARS = [(10, 2, False, '#000000'),   # 0 기본
         (24, 0, True, '#000000'),    # 1 제목 (맑은 고딕 24 굵게)
         (15, 1, True, '#000000'),    # 2 부서 (한양신명조 15 굵게)
         (12, 1, False, '#000000'),   # 3 부장·차장 / 본문 (한양신명조 12)
         (13, 1, True, '#000000'),    # 4 Ⅰ. (한양신명조 13 굵게)
         (12, 1, True, '#000000'),    # 5 활동명 (한양신명조 12 굵게)
         (10, 2, False, '#000000'),   # 6 표 글 (함초롬바탕 10)
         (11, 2, True, '#000000'),    # 7 표 숫자 (함초롬바탕 11 굵게)
         (11, 2, True, '#FF0000'),    # 8 표 합계 (빨강)
         (10, 2, True, '#000000')]    # 9 표 머리
#        정렬, 줄간격, 위, 아래, 왼쪽, 들여쓰기
PARAS = [('JUSTIFY', 160, 0, 0, 0, 0),         # 0
         ('CENTER', 160, 0, 0, 0, 0),          # 1
         ('RIGHT', 160, 0, 0, 0, 0),           # 2 부서·부장 (원본: 오른쪽)
         ('LEFT', 160, 1200, 300, 0, 0),       # 3 Ⅰ.
         ('LEFT', 160, 0, 300, 2000, 0),       # 4 활동명
         ('LEFT', 160, 800, 0, 4000, 0),       # 5 가. 소제목
         ('LEFT', 160, 0, 0, 5400, -1400),     # 6 - 항목 (내어쓰기)
         ('LEFT', 160, 0, 0, 7400, -1200),     # 7 안쪽 항목
         ('LEFT', 130, 0, 0, 0, 0),            # 8 표 칸 왼쪽
         ('CENTER', 130, 0, 0, 0, 0),          # 9 표 칸 가운데
         ('RIGHT', 130, 0, 0, 0, 0)]           # 10 표 칸 오른쪽

won = lambda n: f'{n:,}'


def build_hwpx(path):
    d = Doc(FONTS, CHARS, PARAS, margin_lr=8640)
    d.table([1], [[('', 1, 0, 1)], [(TITLE, 1, 1, 6)], [('', 1, 0, 1)]], border=1, height=[283, 3970, 283])
    d.p('', 0, 0)
    d.p(DEPT, 2, 2)
    d.p(LEADERS, 2, 3)
    for ln in LINES:
        k = ln[0]
        if k == 'h1': d.p(ln[1], 3, 4)
        elif k == 'act': d.p(ln[1], 4, 5)
        elif k == 'sub': d.p(ln[1], 5, 3)
        elif k == 'b': d.p('- ' + ln[1], 6, 3)
        elif k == 'b2': d.p(ln[1], 7, 3)
        elif k == 'items':
            H = lambda t: (t, 9, 9, 4)
            rows = [[H('품명'), H('목적'), H('링크'), H('단가(원)'), H('수량'), H('합계(원)')]]
            sub = 0
            for name, why, url, price, qty in ITEMS:
                sub += price * qty
                rows.append([(name, 8, 6, 3), (why, 8, 6, 3), (url, 8, 6, 3),
                             (won(price), 10, 7, 3), (str(qty), 9, 7, 3), (won(price * qty), 10, 8, 3)])
            res = round(sub * RESERVE)
            S = lambda t, c=7, p=10: (t, p, c, 5)
            rows.append([S('소계', 9, 9), S(''), S(''), S(''), S(''), S(won(sub), 8)])
            rows.append([S(f'예비비({int(RESERVE * 100)}%)', 9, 9), S('가격 변동·추가 소품 대비', 6, 8), S(''), S(''), S(''), S(won(res), 8)])
            rows.append([S('합계', 9, 9), S(''), S(''), S(''), S(''), S(won(sub + res), 8)])
            d.table([4800, 11000, 10600, 3600, 2200, 4400], rows, border=3, height=1300)
    d.save(path, TITLE)
    return d


def build_docx(path):
    from docx import Document
    from docx.shared import Pt, Mm, RGBColor
    from docx.enum.text import WD_ALIGN_PARAGRAPH as A
    from docx.oxml.ns import qn
    from docx.oxml import OxmlElement
    doc = Document()
    s = doc.sections[0]
    s.page_width, s.page_height = Mm(210), Mm(297)
    s.left_margin = s.right_margin = Mm(30.5); s.top_margin, s.bottom_margin = Mm(20), Mm(15)

    def run(p, t, size, face, bold=False, color=None):
        r = p.add_run(t); r.font.size = Pt(size); r.bold = bold; r.font.name = face
        r._element.rPr.rFonts.set(qn('w:eastAsia'), face)
        if color: r.font.color.rgb = RGBColor.from_string(color)

    def para(t, size=12, face='한양신명조', bold=False, align=A.LEFT, left=0, hang=0, before=0, after=0):
        p = doc.add_paragraph(); p.alignment = align
        f = p.paragraph_format; f.space_before = Pt(before); f.space_after = Pt(after); f.line_spacing = 1.45
        f.left_indent = Pt(left); f.first_line_indent = Pt(-hang)
        run(p, t, size, face, bold)

    def shade(cell, c):
        tcPr = cell._element.get_or_add_tcPr(); e = OxmlElement('w:shd')
        e.set(qn('w:val'), 'clear'); e.set(qn('w:color'), 'auto'); e.set(qn('w:fill'), c); tcPr.append(e)

    t = doc.add_table(rows=1, cols=1)
    c = t.cell(0, 0); p = c.paragraphs[0]; p.alignment = A.CENTER
    f = p.paragraph_format; f.space_before = Pt(18); f.space_after = Pt(18)
    run(p, TITLE, 24, '맑은 고딕', True)
    tcPr = c._element.get_or_add_tcPr(); b = OxmlElement('w:tcBorders')
    for side in ['top', 'bottom']:
        e = OxmlElement(f'w:{side}'); e.set(qn('w:val'), 'single'); e.set(qn('w:sz'), '18'); b.append(e)
    tcPr.append(b)
    para('', 10)
    para(DEPT, 15, bold=True, align=A.RIGHT)
    para(LEADERS, 12, align=A.RIGHT)
    for ln in LINES:
        k = ln[0]
        if k == 'h1': para(ln[1], 13, bold=True, before=12, after=3)
        elif k == 'act': para(ln[1], 12, bold=True, left=20, after=3)
        elif k == 'sub': para(ln[1], 12, left=40, before=8)
        elif k == 'b': para('- ' + ln[1], 12, left=54, hang=14)
        elif k == 'b2': para(ln[1], 12, left=74, hang=12)
        elif k == 'items':
            rows = [['품명', '목적', '링크', '단가(원)', '수량', '합계(원)']]
            sub = 0
            for name, why, url, price, qty in ITEMS:
                sub += price * qty; rows.append([name, why, url, won(price), str(qty), won(price * qty)])
            res = round(sub * RESERVE)
            rows += [['소계', '', '', '', '', won(sub)], [f'예비비({int(RESERVE * 100)}%)', '가격 변동·추가 소품 대비', '', '', '', won(res)], ['합계', '', '', '', '', won(sub + res)]]
            tb = doc.add_table(rows=len(rows), cols=6); tb.style = 'Table Grid'
            W = [28, 45, 42, 16, 10, 20]
            for r, row in enumerate(rows):
                for ci, txt in enumerate(row):
                    cell = tb.cell(r, ci); cell.width = Mm(W[ci] * 149 / sum(W))
                    p = cell.paragraphs[0]
                    p.alignment = A.CENTER if r == 0 or ci == 4 else (A.RIGHT if ci in (3, 5) else A.LEFT)
                    red = ci == 5 and r > 0
                    run(p, txt, 11 if ci >= 3 and r > 0 else 10, '함초롬바탕', r == 0 or ci >= 3 or r >= len(rows) - 3, 'FF0000' if red else None)
                    if r == 0: shade(cell, 'E7E6E6')
                    elif r >= len(rows) - 3: shade(cell, 'F2F2F2')
    doc.save(path)


if __name__ == '__main__':
    base = sys.argv[1]
    build_hwpx(base + '.hwpx')
    build_docx(base + '.docx')
    print('ok', base)

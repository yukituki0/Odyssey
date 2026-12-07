# 표준 라이브러리만으로 HWPX(OWPML) 만들기
import sys, zipfile
from xml.sax.saxutils import escape
from content import TITLE, BLOCKS

NS = ('xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" '
      'xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" '
      'xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" '
      'xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" '
      'xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" '
      'xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" '
      'xmlns:hhs="http://www.hancom.co.kr/hwpml/2011/history" '
      'xmlns:hm="http://www.hancom.co.kr/hwpml/2011/master-page" '
      'xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf" '
      'xmlns:dc="http://purl.org/dc/elements/1.1/" '
      'xmlns:opf="http://www.idpf.org/2007/opf/" '
      'xmlns:ooxmlchart="http://www.hancom.co.kr/hwpml/2016/ooxmlchart" '
      'xmlns:hwpunitchar="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar" '
      'xmlns:epub="http://www.idpf.org/2007/ops" '
      'xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0"')
XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>'
LANGS = ['HANGUL', 'LATIN', 'HANJA', 'JAPANESE', 'OTHER', 'SYMBOL', 'USER']
FONTS = ['함초롬바탕', '함초롬돋움']

# ── 글자 모양: (크기pt, 글꼴id, 굵게, 색)
CHARS = [
    (10.5, 0, False, '#000000'),  # 0 본문
    (20, 1, True, '#000000'),     # 1 제목
    (13, 1, True, '#1F3864'),     # 2 큰 제목(장)
    (10, 0, False, '#000000'),    # 3 표 본문
    (10, 1, True, '#000000'),     # 4 표 머리
    (9.5, 0, False, '#555555'),   # 5 주석
    (11, 1, False, '#555555'),    # 6 부제
]
# ── 문단 모양: (정렬, 줄간격%, 위 여백, 아래 여백, 왼쪽, 들여쓰기)  단위 HWPUNIT(1pt=100)
PARAS = [
    ('JUSTIFY', 160, 0, 0, 0, 0),        # 0 본문
    ('CENTER', 160, 0, 0, 0, 0),         # 1 가운데
    ('LEFT', 160, 1800, 600, 0, 0),      # 2 장 제목
    ('LEFT', 140, 0, 0, 0, 0),           # 3 표 칸 왼쪽
    ('CENTER', 140, 0, 0, 0, 0),         # 4 표 칸 가운데
    ('JUSTIFY', 160, 200, 0, 1400, -1400),  # 5 글머리 (내어쓰기)
    ('LEFT', 150, 200, 200, 0, 0),       # 6 주석·소제목
    ('RIGHT', 140, 0, 0, 0, 0),          # 7 표 칸 오른쪽
]

def char_pr(i, size, font, bold, color):
    f = ' '.join(f'{k}="{font}"' for k in ['hangul', 'latin', 'hanja', 'japanese', 'other', 'symbol', 'user'])
    def same(v): return ' '.join(f'{k}="{v}"' for k in ['hangul', 'latin', 'hanja', 'japanese', 'other', 'symbol', 'user'])
    return (f'<hh:charPr id="{i}" height="{int(size*100)}" textColor="{color}" shadeColor="none" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="2">'
            f'<hh:fontRef {f}/><hh:ratio {same(100)}/><hh:spacing {same(0)}/><hh:relSz {same(100)}/><hh:offset {same(0)}/>'
            + ('<hh:bold/>' if bold else '') +
            '<hh:underline type="NONE" shape="SOLID" color="#000000"/><hh:strikeout shape="NONE" color="#000000"/>'
            '<hh:outline type="NONE"/><hh:shadow type="NONE" color="#B2B2B2" offsetX="10" offsetY="10"/></hh:charPr>')

def para_pr(i, align, ls, prev, nxt, left, indent):
    return (f'<hh:paraPr id="{i}" tabPrIDRef="0" condense="0" fontLineHeight="0" snapToGrid="1" suppressLineNumbers="0" checked="0">'
            f'<hh:align horizontal="{align}" vertical="BASELINE"/><hh:heading type="NONE" idRef="0" level="0"/>'
            '<hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="KEEP_WORD" widowOrphan="0" keepWithNext="0" keepLines="0" pageBreakBefore="0" lineWrap="BREAK"/>'
            '<hh:autoSpacing eAsianEng="0" eAsianNum="0"/>'
            f'<hh:margin><hc:intent value="{indent}" unit="HWPUNIT"/><hc:left value="{left}" unit="HWPUNIT"/><hc:right value="0" unit="HWPUNIT"/>'
            f'<hc:prev value="{prev}" unit="HWPUNIT"/><hc:next value="{nxt}" unit="HWPUNIT"/></hh:margin>'
            f'<hh:lineSpacing type="PERCENT" value="{ls}" unit="HWPUNIT"/>'
            '<hh:border borderFillIDRef="2" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="0" connect="0" ignoreMargin="0"/></hh:paraPr>')

def border_fill(i, line, fill=None):
    b = ''.join(f'<hh:{s}Border type="{line}" width="0.12 mm" color="#000000"/>' for s in ['left', 'right', 'top', 'bottom'])
    f = f'<hc:fillBrush><hc:winBrush faceColor="{fill}" hatchColor="#999999" alpha="0"/></hc:fillBrush>' if fill else ''
    return (f'<hh:borderFill id="{i}" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0">'
            '<hh:slash type="NONE" Crooked="0" isCounter="0"/><hh:backSlash type="NONE" Crooked="0" isCounter="0"/>'
            f'{b}<hh:diagonal type="SOLID" width="0.1 mm" color="#000000"/>{f}</hh:borderFill>')

def header():
    faces = ''.join(
        f'<hh:fontface lang="{l}" fontCnt="{len(FONTS)}">' +
        ''.join(f'<hh:font id="{i}" face="{n}" type="TTF" isEmbedded="0"/>' for i, n in enumerate(FONTS)) +
        '</hh:fontface>' for l in LANGS)
    bfs = [border_fill(1, 'NONE'), border_fill(2, 'NONE'), border_fill(3, 'SOLID'), border_fill(4, 'SOLID', '#DCE3EE'), border_fill(5, 'SOLID', '#F2F2F2')]
    return (XML + f'<hh:head {NS} version="1.4" secCnt="1">'
            '<hh:beginNum page="1" footnote="1" endnote="1" pic="1" tbl="1" equation="1"/>'
            '<hh:refList>'
            f'<hh:fontfaces itemCnt="{len(LANGS)}">{faces}</hh:fontfaces>'
            f'<hh:borderFills itemCnt="{len(bfs)}">{"".join(bfs)}</hh:borderFills>'
            f'<hh:charProperties itemCnt="{len(CHARS)}">{"".join(char_pr(i, *c) for i, c in enumerate(CHARS))}</hh:charProperties>'
            '<hh:tabProperties itemCnt="1"><hh:tabPr id="0" autoTabLeft="0" autoTabRight="0"/></hh:tabProperties>'
            f'<hh:paraProperties itemCnt="{len(PARAS)}">{"".join(para_pr(i, *p) for i, p in enumerate(PARAS))}</hh:paraProperties>'
            '<hh:styles itemCnt="1"><hh:style id="0" type="PARA" name="바탕글" engName="Normal" paraPrIDRef="0" charPrIDRef="0" nextStyleIDRef="0" langID="1042" lockForm="0"/></hh:styles>'
            '</hh:refList>'
            '<hh:compatibleDocument targetProgram="HWP201X"><hh:layoutCompatibility/></hh:compatibleDocument>'
            '<hh:docOption><hh:linkinfo path="" pageInherit="0" footnoteInherit="0"/></hh:docOption>'
            '<hh:trackchageConfig flags="56"/>'
            '</hh:head>')

PAGE_W, MARGIN = 59528, 7087  # A4, 좌우 25mm
BODY_W = PAGE_W - MARGIN * 2
_pid = [1000]
def pid():
    _pid[0] += 1
    return _pid[0]

def para(text, ppr, cpr, inner=''):
    t = f'<hp:t>{escape(text)}</hp:t>' if text else '<hp:t/>'
    return (f'<hp:p id="{pid()}" paraPrIDRef="{ppr}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">'
            f'<hp:run charPrIDRef="{cpr}">{inner}{t}</hp:run></hp:p>')

_tid = [2000]
def table(widths, rows):
    _tid[0] += 1
    ws = [round(BODY_W * w / 100) for w in widths]
    ws[-1] = BODY_W - sum(ws[:-1])
    RH = 1800
    is_money = len(widths) == 5
    trs = []
    for r, row in enumerate(rows):
        tcs = []
        for c, txt in enumerate(row):
            head = r == 0
            total = (not head) and row[0] == '' and txt in ('소계', '예비비 (10%)', '합계')
            bf = 4 if head else (5 if (row[0] in ('합계',) or (is_money and row[0] == '')) else 3)
            if head: ppr, cpr = 4, 4
            elif is_money and c >= 2: ppr, cpr = 7, 3
            elif c == 0 or (len(row) == 3 and c == 1 and widths[1] <= 30): ppr, cpr = 4, 3
            else: ppr, cpr = 3, 3
            if total or (row[0] == '합계'): cpr = 4
            tcs.append(
                f'<hp:tc name="" header="{1 if head else 0}" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="{bf}">'
                '<hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">'
                + para(txt, ppr, cpr) +
                '</hp:subList>'
                f'<hp:cellAddr colAddr="{c}" rowAddr="{r}"/><hp:cellSpan colSpan="1" rowSpan="1"/>'
                f'<hp:cellSz width="{ws[c]}" height="{RH}"/><hp:cellMargin left="510" right="510" top="141" bottom="141"/></hp:tc>')
        trs.append('<hp:tr>' + ''.join(tcs) + '</hp:tr>')
    tbl = (f'<hp:tbl id="{_tid[0]}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="{len(rows)}" colCnt="{len(widths)}" cellSpacing="0" borderFillIDRef="3" noAdjust="0">'
           f'<hp:sz width="{BODY_W}" widthRelTo="ABSOLUTE" height="{RH*len(rows)}" heightRelTo="ABSOLUTE" protect="0"/>'
           '<hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>'
           '<hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:inMargin left="510" right="510" top="141" bottom="141"/>'
           + ''.join(trs) + '</hp:tbl>')
    return (f'<hp:p id="{pid()}" paraPrIDRef="1" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">'
            f'<hp:run charPrIDRef="0">{tbl}<hp:t/></hp:run></hp:p>')

SEC_PR = ('<hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="8000" tabStopVal="4000" tabStopUnit="HWPUNIT" outlineShapeIDRef="0" memoShapeIDRef="0" textVerticalWidthHead="0" masterPageCnt="0">'
          '<hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/>'
          '<hp:startNum pageStartsOn="BOTH" page="0" pic="0" tbl="0" equation="0"/>'
          '<hp:visibility hideFirstHeader="0" hideFirstFooter="0" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="0" hideFirstEmptyLine="0" showLineNumber="0"/>'
          '<hp:lineNumberShape restartType="0" countBy="0" distance="0" startNumber="0"/>'
          f'<hp:pagePr landscape="WIDELY" width="{PAGE_W}" height="84186" gutterType="LEFT_ONLY">'
          f'<hp:margin header="2835" footer="2835" gutter="0" left="{MARGIN}" right="{MARGIN}" top="5669" bottom="4252"/></hp:pagePr>'
          '<hp:footNotePr><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/>'
          '<hp:noteLine length="-1" type="SOLID" width="0.12 mm" color="#000000"/><hp:noteSpacing betweenNotes="283" belowLine="567" aboveLine="850"/>'
          '<hp:numbering type="CONTINUOUS" newNum="1"/><hp:placement place="EACH_COLUMN" beneathText="0"/></hp:footNotePr>'
          '<hp:endNotePr><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/>'
          '<hp:noteLine length="14692344" type="SOLID" width="0.12 mm" color="#000000"/><hp:noteSpacing betweenNotes="0" belowLine="567" aboveLine="850"/>'
          '<hp:numbering type="CONTINUOUS" newNum="1"/><hp:placement place="END_OF_DOCUMENT" beneathText="0"/></hp:endNotePr>'
          '<hp:pageBorderFill type="BOTH" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill>'
          '<hp:pageBorderFill type="EVEN" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill>'
          '<hp:pageBorderFill type="ODD" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill>'
          '</hp:secPr><hp:ctrl><hp:colPr id="" type="NEWSPAPER" layout="LEFT" colCount="1" sameSz="1" sameGap="0"/></hp:ctrl>')

def section():
    out = []
    first = True
    for blk in BLOCKS:
        k = blk[0]
        if k == 'title':
            out.append(para(blk[1], 1, 1, SEC_PR if first else ''))
        elif k == 'sub':
            out.append(para(blk[1], 1, 6)); out.append(para('', 0, 0))
        elif k == 'h':
            out.append(para(blk[1], 2, 2))
        elif k == 'p':
            out.append(para(blk[1], 6, 0))
        elif k == 'b':
            out.append(para('○ ' + blk[1], 5, 0))
        elif k == 'note':
            out.append(para(blk[1], 6, 5))
        elif k == 'table':
            out.append(table(blk[1], blk[2]))
        first = False
    return XML + f'<hs:sec {NS}>' + ''.join(out) + '</hs:sec>'

def build(path):
    files = {
        'version.xml': XML + '<hv:HCFVersion xmlns:hv="http://www.hancom.co.kr/hwpml/2011/version" tagetApplication="WORDPROCESSOR" major="5" minor="1" micro="1" buildNumber="0" os="1" xmlVersion="1.4" application="Hancom Office Hangul" appVersion="12, 0, 0, 0"/>',
        'META-INF/container.xml': XML + '<ocf:container xmlns:ocf="urn:oasis:names:tc:opendocument:xmlns:container" xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf"><ocf:rootfiles><ocf:rootfile full-path="Contents/content.hpf" media-type="application/hwpml-package+xml"/><ocf:rootfile full-path="Preview/PrvText.txt" media-type="text/plain"/></ocf:rootfiles></ocf:container>',
        'META-INF/manifest.xml': XML + '<odf:manifest xmlns:odf="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"/>',
        'Contents/content.hpf': XML + f'<opf:package {NS} version="" unique-identifier="" id=""><opf:metadata><opf:title>{escape(TITLE)}</opf:title><opf:language>ko</opf:language></opf:metadata>'
            '<opf:manifest><opf:item id="header" href="Contents/header.xml" media-type="application/xml"/><opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/><opf:item id="settings" href="settings.xml" media-type="application/xml"/></opf:manifest>'
            '<opf:spine><opf:itemref idref="header" linear="yes"/><opf:itemref idref="section0" linear="yes"/></opf:spine></opf:package>',
        'Contents/header.xml': header(),
        'Contents/section0.xml': section(),
        'settings.xml': XML + '<ha:HWPApplicationSetting xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0"><ha:CaretPosition listIDRef="0" paraIDRef="0" pos="0"/></ha:HWPApplicationSetting>',
        'Preview/PrvText.txt': TITLE,
    }
    with zipfile.ZipFile(path, 'w') as z:
        z.writestr(zipfile.ZipInfo('mimetype'), 'application/hwp+zip', compress_type=zipfile.ZIP_STORED)
        for name, data in files.items():
            z.writestr(name, data.encode('utf-8'), compress_type=zipfile.ZIP_DEFLATED)

if __name__ == '__main__':
    build(sys.argv[1])

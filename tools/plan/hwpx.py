# 표준 라이브러리만으로 HWPX(OWPML) 문서 만들기 — 작은 도우미
import zipfile
from xml.sax.saxutils import escape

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
KEYS = ['hangul', 'latin', 'hanja', 'japanese', 'other', 'symbol', 'user']


class Doc:
    """fonts: 글꼴 이름 목록 / chars: (pt, 글꼴번호, 굵게, 색) / paras: (정렬, 줄간격%, 위, 아래, 왼쪽, 들여쓰기)  ※ 여백 단위 HWPUNIT(1pt=100)"""

    def __init__(self, fonts, chars, paras, margin_lr=8504, margin_top=5669, margin_bottom=4252):
        self.fonts, self.chars, self.paras = fonts, chars, paras
        self.page_w, self.page_h = 59528, 84186
        self.mlr, self.mt, self.mb = margin_lr, margin_top, margin_bottom
        self.body_w = self.page_w - 2 * margin_lr
        self.body = []
        self._pid, self._tid = 1000, 2000

    # ── header.xml
    def _char(self, i, size, font, bold, color):
        same = lambda v: ' '.join(f'{k}="{v}"' for k in KEYS)
        return (f'<hh:charPr id="{i}" height="{int(size * 100)}" textColor="{color}" shadeColor="none" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="2">'
                f'<hh:fontRef {same(font)}/><hh:ratio {same(100)}/><hh:spacing {same(0)}/><hh:relSz {same(100)}/><hh:offset {same(0)}/>'
                + ('<hh:bold/>' if bold else '') +
                '<hh:underline type="NONE" shape="SOLID" color="#000000"/><hh:strikeout shape="NONE" color="#000000"/>'
                '<hh:outline type="NONE"/><hh:shadow type="NONE" color="#B2B2B2" offsetX="10" offsetY="10"/></hh:charPr>')

    def _para(self, i, align, ls, prev, nxt, left, indent):
        return (f'<hh:paraPr id="{i}" tabPrIDRef="0" condense="0" fontLineHeight="0" snapToGrid="1" suppressLineNumbers="0" checked="0">'
                f'<hh:align horizontal="{align}" vertical="BASELINE"/><hh:heading type="NONE" idRef="0" level="0"/>'
                '<hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="KEEP_WORD" widowOrphan="0" keepWithNext="0" keepLines="0" pageBreakBefore="0" lineWrap="BREAK"/>'
                '<hh:autoSpacing eAsianEng="0" eAsianNum="0"/>'
                f'<hh:margin><hc:intent value="{indent}" unit="HWPUNIT"/><hc:left value="{left}" unit="HWPUNIT"/><hc:right value="0" unit="HWPUNIT"/>'
                f'<hc:prev value="{prev}" unit="HWPUNIT"/><hc:next value="{nxt}" unit="HWPUNIT"/></hh:margin>'
                f'<hh:lineSpacing type="PERCENT" value="{ls}" unit="HWPUNIT"/>'
                '<hh:border borderFillIDRef="2" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="0" connect="0" ignoreMargin="0"/></hh:paraPr>')

    @staticmethod
    def _bf(i, sides, fill=None, width='0.12 mm'):
        b = ''.join(f'<hh:{s}Border type="{sides.get(s, "NONE")}" width="{width}" color="#000000"/>' for s in ['left', 'right', 'top', 'bottom'])
        f = f'<hc:fillBrush><hc:winBrush faceColor="{fill}" hatchColor="#999999" alpha="0"/></hc:fillBrush>' if fill else ''
        return (f'<hh:borderFill id="{i}" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0">'
                '<hh:slash type="NONE" Crooked="0" isCounter="0"/><hh:backSlash type="NONE" Crooked="0" isCounter="0"/>'
                f'{b}<hh:diagonal type="SOLID" width="0.1 mm" color="#000000"/>{f}</hh:borderFill>')

    # 테두리 번호: 1·2 없음, 3 실선, 4 실선+머리 음영, 5 실선+합계 음영, 6 위아래 굵은 선(제목 상자)
    def header(self):
        faces = ''.join(f'<hh:fontface lang="{l}" fontCnt="{len(self.fonts)}">' +
                        ''.join(f'<hh:font id="{i}" face="{n}" type="TTF" isEmbedded="0"/>' for i, n in enumerate(self.fonts)) +
                        '</hh:fontface>' for l in LANGS)
        all4 = {s: 'SOLID' for s in ['left', 'right', 'top', 'bottom']}
        bfs = [self._bf(1, {}), self._bf(2, {}), self._bf(3, all4), self._bf(4, all4, '#E7E6E6'), self._bf(5, all4, '#F2F2F2'),
               self._bf(6, {'top': 'SOLID', 'bottom': 'SOLID'}, None, '0.7 mm')]
        return (XML + f'<hh:head {NS} version="1.4" secCnt="1">'
                '<hh:beginNum page="1" footnote="1" endnote="1" pic="1" tbl="1" equation="1"/><hh:refList>'
                f'<hh:fontfaces itemCnt="{len(LANGS)}">{faces}</hh:fontfaces>'
                f'<hh:borderFills itemCnt="{len(bfs)}">{"".join(bfs)}</hh:borderFills>'
                f'<hh:charProperties itemCnt="{len(self.chars)}">{"".join(self._char(i, *c) for i, c in enumerate(self.chars))}</hh:charProperties>'
                '<hh:tabProperties itemCnt="1"><hh:tabPr id="0" autoTabLeft="0" autoTabRight="0"/></hh:tabProperties>'
                f'<hh:paraProperties itemCnt="{len(self.paras)}">{"".join(self._para(i, *p) for i, p in enumerate(self.paras))}</hh:paraProperties>'
                '<hh:styles itemCnt="1"><hh:style id="0" type="PARA" name="바탕글" engName="Normal" paraPrIDRef="0" charPrIDRef="0" nextStyleIDRef="0" langID="1042" lockForm="0"/></hh:styles>'
                '</hh:refList><hh:compatibleDocument targetProgram="HWP201X"><hh:layoutCompatibility/></hh:compatibleDocument>'
                '<hh:docOption><hh:linkinfo path="" pageInherit="0" footnoteInherit="0"/></hh:docOption><hh:trackchageConfig flags="56"/></hh:head>')

    # ── section0.xml
    def _sec_pr(self):
        pbf = ''.join(f'<hp:pageBorderFill type="{t}" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill>' for t in ['BOTH', 'EVEN', 'ODD'])
        note = lambda place, ln: (f'<hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/>'
                                  f'<hp:noteLine length="{ln}" type="SOLID" width="0.12 mm" color="#000000"/><hp:noteSpacing betweenNotes="283" belowLine="567" aboveLine="850"/>'
                                  f'<hp:numbering type="CONTINUOUS" newNum="1"/><hp:placement place="{place}" beneathText="0"/>')
        return ('<hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="8000" tabStopVal="4000" tabStopUnit="HWPUNIT" outlineShapeIDRef="0" memoShapeIDRef="0" textVerticalWidthHead="0" masterPageCnt="0">'
                '<hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/><hp:startNum pageStartsOn="BOTH" page="0" pic="0" tbl="0" equation="0"/>'
                '<hp:visibility hideFirstHeader="0" hideFirstFooter="0" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="0" hideFirstEmptyLine="0" showLineNumber="0"/>'
                '<hp:lineNumberShape restartType="0" countBy="0" distance="0" startNumber="0"/>'
                f'<hp:pagePr landscape="WIDELY" width="{self.page_w}" height="{self.page_h}" gutterType="LEFT_ONLY">'
                f'<hp:margin header="4252" footer="4252" gutter="0" left="{self.mlr}" right="{self.mlr}" top="{self.mt}" bottom="{self.mb}"/></hp:pagePr>'
                f'<hp:footNotePr>{note("EACH_COLUMN", -1)}</hp:footNotePr><hp:endNotePr>{note("END_OF_DOCUMENT", 14692344)}</hp:endNotePr>{pbf}'
                '</hp:secPr><hp:ctrl><hp:colPr id="" type="NEWSPAPER" layout="LEFT" colCount="1" sameSz="1" sameGap="0"/></hp:ctrl>')

    def _p(self, text, ppr, cpr, inner=''):
        self._pid += 1
        t = f'<hp:t>{escape(text)}</hp:t>' if text else '<hp:t/>'
        return (f'<hp:p id="{self._pid}" paraPrIDRef="{ppr}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">'
                f'<hp:run charPrIDRef="{cpr}">{inner}{t}</hp:run></hp:p>')

    def p(self, text, ppr=0, cpr=0):
        self.body.append(('p', text, ppr, cpr))

    def table(self, widths, rows, border=3, height=1600):
        """rows: 칸 목록. 칸 = (글, 문단번호, 글자번호, 테두리번호) 또는 None(빈칸 기본)"""
        self.body.append(('t', widths, rows, border, height))

    def _table(self, widths, rows, border, height):
        self._tid += 1
        tot = sum(widths)
        ws = [round(self.body_w * w / tot) for w in widths]
        ws[-1] = self.body_w - sum(ws[:-1])
        trs = []
        for r, row in enumerate(rows):
            tcs = []
            for c, cell in enumerate(row):
                txt, ppr, cpr, bf = cell
                h = height[r] if isinstance(height, list) else height
                tcs.append(f'<hp:tc name="" header="0" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="{bf}">'
                           '<hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">'
                           + ''.join(self._p(t, ppr, cpr) for t in txt.split('\n')) +
                           f'</hp:subList><hp:cellAddr colAddr="{c}" rowAddr="{r}"/><hp:cellSpan colSpan="1" rowSpan="1"/>'
                           f'<hp:cellSz width="{ws[c]}" height="{h}"/><hp:cellMargin left="510" right="510" top="141" bottom="141"/></hp:tc>')
            trs.append('<hp:tr>' + ''.join(tcs) + '</hp:tr>')
        total_h = sum(height) if isinstance(height, list) else height * len(rows)
        tbl = (f'<hp:tbl id="{self._tid}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="{len(rows)}" colCnt="{len(widths)}" cellSpacing="0" borderFillIDRef="{border}" noAdjust="0">'
               f'<hp:sz width="{self.body_w}" widthRelTo="ABSOLUTE" height="{total_h}" heightRelTo="ABSOLUTE" protect="0"/>'
               '<hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>'
               '<hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:inMargin left="510" right="510" top="141" bottom="141"/>'
               + ''.join(trs) + '</hp:tbl>')
        self._pid += 1
        return (f'<hp:p id="{self._pid}" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">'
                f'<hp:run charPrIDRef="0">{tbl}<hp:t/></hp:run></hp:p>')

    def section(self):
        out = []
        for i, b in enumerate(self.body):
            sec = self._sec_pr() if i == 0 else ''
            if b[0] == 'p':
                out.append(self._p(b[1], b[2], b[3], sec))
            else:
                if i == 0: out.append(self._p('', 0, 0, sec))
                out.append(self._table(*b[1:]))
        return XML + f'<hs:sec {NS}>' + ''.join(out) + '</hs:sec>'

    def save(self, path, title):
        files = {
            'version.xml': XML + '<hv:HCFVersion xmlns:hv="http://www.hancom.co.kr/hwpml/2011/version" tagetApplication="WORDPROCESSOR" major="5" minor="1" micro="1" buildNumber="0" os="1" xmlVersion="1.4" application="Hancom Office Hangul" appVersion="12, 0, 0, 0"/>',
            'META-INF/container.xml': XML + '<ocf:container xmlns:ocf="urn:oasis:names:tc:opendocument:xmlns:container" xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf"><ocf:rootfiles><ocf:rootfile full-path="Contents/content.hpf" media-type="application/hwpml-package+xml"/><ocf:rootfile full-path="Preview/PrvText.txt" media-type="text/plain"/></ocf:rootfiles></ocf:container>',
            'META-INF/manifest.xml': XML + '<odf:manifest xmlns:odf="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"/>',
            'Contents/content.hpf': XML + f'<opf:package {NS} version="" unique-identifier="" id=""><opf:metadata><opf:title>{escape(title)}</opf:title><opf:language>ko</opf:language></opf:metadata>'
                '<opf:manifest><opf:item id="header" href="Contents/header.xml" media-type="application/xml"/><opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/><opf:item id="settings" href="settings.xml" media-type="application/xml"/></opf:manifest>'
                '<opf:spine><opf:itemref idref="header" linear="yes"/><opf:itemref idref="section0" linear="yes"/></opf:spine></opf:package>',
            'Contents/header.xml': self.header(),
            'Contents/section0.xml': self.section(),
            'settings.xml': XML + '<ha:HWPApplicationSetting xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0"><ha:CaretPosition listIDRef="0" paraIDRef="0" pos="0"/></ha:HWPApplicationSetting>',
            'Preview/PrvText.txt': title,
        }
        with zipfile.ZipFile(path, 'w') as z:
            z.writestr(zipfile.ZipInfo('mimetype'), 'application/hwp+zip', compress_type=zipfile.ZIP_STORED)
            for name, data in files.items():
                z.writestr(name, data.encode('utf-8'), compress_type=zipfile.ZIP_DEFLATED)

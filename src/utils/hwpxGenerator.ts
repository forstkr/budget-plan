import JSZip from 'jszip';
import type { AppSettings } from '../types';
import { buildPlainTextDraft, buildStructuredDraft, type RenderedDraftInput } from './draftFormatter';

const HWPX_NAMESPACES = [
  'xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app"',
  'xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph"',
  'xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph"',
  'xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section"',
  'xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core"',
  'xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head"',
  'xmlns:hhs="http://www.hancom.co.kr/hwpml/2011/history"',
  'xmlns:hm="http://www.hancom.co.kr/hwpml/2011/master-page"',
  'xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf"',
  'xmlns:dc="http://purl.org/dc/elements/1.1/"',
  'xmlns:opf="http://www.idpf.org/2007/opf/"',
  'xmlns:ooxmlchart="http://www.hancom.co.kr/hwpml/2016/ooxmlchart"',
  'xmlns:hwpunitchar="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar"',
  'xmlns:epub="http://www.idpf.org/2007/ops"',
  'xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0"',
].join(' ');

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getHangulFontName(font: AppSettings['docFontFamily']): { name: string; familyType: string } {
  switch (font) {
    case 'myeongjo':
      return { name: '함초롬바탕', familyType: 'FCAT_MYUNGJO' };
    case 'malgun':
      return { name: '맑은 고딕', familyType: 'FCAT_GOTHIC' };
    case 'hamchorom':
    default:
      return { name: '함초롬돋움', familyType: 'FCAT_GOTHIC' };
  }
}

function buildVersionXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
    '<hv:HCFVersion xmlns:hv="http://www.hancom.co.kr/hwpml/2011/version" ' +
    'tagetApplication="WORDPROCESSOR" major="5" minor="1" micro="1" buildNumber="0" ' +
    'os="1" xmlVersion="1.5" application="Hancom Office Hangul" ' +
    'appVersion="13, 0, 0, 1408 WIN32LEWindows_10"/>'
  );
}

function buildSettingsXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
    '<ha:HWPApplicationSetting xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" ' +
    'xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0">' +
    '<ha:CaretPosition listIDRef="0" paraIDRef="0" pos="0"/>' +
    '</ha:HWPApplicationSetting>'
  );
}

function buildContainerXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
    '<ocf:container xmlns:ocf="urn:oasis:names:tc:opendocument:xmlns:container" ' +
    'xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf">' +
    '<ocf:rootfiles>' +
    '<ocf:rootfile full-path="Contents/content.hpf" media-type="application/hwpml-package+xml"/>' +
    '<ocf:rootfile full-path="Preview/PrvText.txt" media-type="text/plain"/>' +
    '<ocf:rootfile full-path="META-INF/container.rdf" media-type="application/rdf+xml"/>' +
    '</ocf:rootfiles>' +
    '</ocf:container>'
  );
}

function buildManifestXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
    '<odf:manifest xmlns:odf="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"/>'
  );
}

function buildContainerRdf(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
    '<rdf:Description rdf:about="">' +
    '<ns0:hasPart xmlns:ns0="http://www.hancom.co.kr/hwpml/2016/meta/pkg#" rdf:resource="Contents/header.xml"/>' +
    '</rdf:Description>' +
    '<rdf:Description rdf:about="Contents/header.xml">' +
    '<rdf:type rdf:resource="http://www.hancom.co.kr/hwpml/2016/meta/pkg#HeaderFile"/>' +
    '</rdf:Description>' +
    '<rdf:Description rdf:about="">' +
    '<ns0:hasPart xmlns:ns0="http://www.hancom.co.kr/hwpml/2016/meta/pkg#" rdf:resource="Contents/section0.xml"/>' +
    '</rdf:Description>' +
    '<rdf:Description rdf:about="Contents/section0.xml">' +
    '<rdf:type rdf:resource="http://www.hancom.co.kr/hwpml/2016/meta/pkg#SectionFile"/>' +
    '</rdf:Description>' +
    '<rdf:Description rdf:about="">' +
    '<rdf:type rdf:resource="http://www.hancom.co.kr/hwpml/2016/meta/pkg#Document"/>' +
    '</rdf:Description>' +
    '</rdf:RDF>'
  );
}

function buildContentHpf(title: string, nowIso: string): string {
  const safeTitle = escapeXml(title || '기안문');
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
    `<opf:package ${HWPX_NAMESPACES} version="" unique-identifier="" id="">` +
    '<opf:metadata>' +
    `<opf:title>${safeTitle}</opf:title>` +
    '<opf:language>ko</opf:language>' +
    '<opf:meta name="creator" content="text">budget-plan</opf:meta>' +
    `<opf:meta name="subject" content="text">${safeTitle}</opf:meta>` +
    '<opf:meta name="description" content="text">예산플랜 기안문</opf:meta>' +
    '<opf:meta name="lastsaveby" content="text">budget-plan</opf:meta>' +
    `<opf:meta name="CreatedDate" content="text">${nowIso}</opf:meta>` +
    `<opf:meta name="ModifiedDate" content="text">${nowIso}</opf:meta>` +
    `<opf:meta name="date" content="text">${nowIso}</opf:meta>` +
    '<opf:meta name="keyword" content="text">기안문,예산</opf:meta>' +
    '</opf:metadata>' +
    '<opf:manifest>' +
    '<opf:item id="header" href="Contents/header.xml" media-type="application/xml"/>' +
    '<opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/>' +
    '<opf:item id="settings" href="settings.xml" media-type="application/xml"/>' +
    '</opf:manifest>' +
    '<opf:spine>' +
    '<opf:itemref idref="header" linear="yes"/>' +
    '<opf:itemref idref="section0" linear="yes"/>' +
    '</opf:spine>' +
    '</opf:package>'
  );
}

function buildHeaderXml(fontChoice: AppSettings['docFontFamily']): string {
  const font = getHangulFontName(fontChoice);
  const langs = ['HANGUL', 'LATIN', 'HANJA', 'JAPANESE', 'OTHER', 'SYMBOL', 'USER'];

  const fontfacesXml = langs
    .map(
      (lang) =>
        `<hh:fontface lang="${lang}" fontCnt="2">` +
        `<hh:font id="0" face="${escapeXml(font.name)}" type="TTF" isEmbedded="0">` +
        `<hh:typeInfo familyType="${font.familyType}" weight="6" proportion="4" contrast="0" strokeVariation="1" armStyle="1" letterform="1" midline="1" xHeight="1"/>` +
        '</hh:font>' +
        '<hh:font id="1" face="함초롬바탕" type="TTF" isEmbedded="0">' +
        '<hh:typeInfo familyType="FCAT_MYUNGJO" weight="6" proportion="4" contrast="0" strokeVariation="1" armStyle="1" letterform="1" midline="1" xHeight="1"/>' +
        '</hh:font>' +
        '</hh:fontface>',
    )
    .join('');

  const buildCharPr = (id: number, bold: boolean) =>
    `<hh:charPr id="${id}" height="1100" textColor="#000000" shadeColor="none" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="2">` +
    '<hh:fontRef hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>' +
    '<hh:ratio hangul="100" latin="100" hanja="100" japanese="100" other="100" symbol="100" user="100"/>' +
    '<hh:spacing hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>' +
    '<hh:relSz hangul="100" latin="100" hanja="100" japanese="100" other="100" symbol="100" user="100"/>' +
    '<hh:offset hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>' +
    (bold ? '<hh:bold/>' : '') +
    '<hh:underline type="NONE" shape="SOLID" color="#000000"/>' +
    '<hh:strikeout shape="NONE" color="#000000"/>' +
    '<hh:outline type="NONE"/>' +
    '<hh:shadow type="NONE" color="#C0C0C0" offsetX="10" offsetY="10"/>' +
    '</hh:charPr>';

  const buildParaPr = (opts: {
    id: number;
    left: number;
    intent: number;
    prev: number;
    next: number;
    lineSpacing: number;
    borderFillId: number;
    borderOffsetBottom?: number;
  }) => {
    const marginBlock =
      '<hh:margin>' +
      `<hc:intent value="${opts.intent}" unit="HWPUNIT"/>` +
      `<hc:left value="${opts.left}" unit="HWPUNIT"/>` +
      '<hc:right value="0" unit="HWPUNIT"/>' +
      `<hc:prev value="${opts.prev}" unit="HWPUNIT"/>` +
      `<hc:next value="${opts.next}" unit="HWPUNIT"/>` +
      '</hh:margin>' +
      `<hh:lineSpacing type="PERCENT" value="${opts.lineSpacing}" unit="HWPUNIT"/>`;

    return (
      `<hh:paraPr id="${opts.id}" tabPrIDRef="0" condense="0" fontLineHeight="0" snapToGrid="1" suppressLineNumbers="0" checked="0" textDir="LTR">` +
      '<hh:align horizontal="LEFT" vertical="BASELINE"/>' +
      '<hh:heading type="NONE" idRef="0" level="0"/>' +
      '<hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="BREAK_WORD" widowOrphan="0" keepWithNext="0" keepLines="0" pageBreakBefore="0" lineWrap="BREAK"/>' +
      '<hh:autoSpacing eAsianEng="0" eAsianNum="0"/>' +
      '<hp:switch>' +
      '<hp:case hp:required-namespace="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar">' +
      marginBlock +
      '</hp:case>' +
      '<hp:default>' +
      marginBlock +
      '</hp:default>' +
      '</hp:switch>' +
      `<hh:border borderFillIDRef="${opts.borderFillId}" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="${opts.borderOffsetBottom ?? 0}" connect="0" ignoreMargin="0"/>` +
      '</hh:paraPr>'
    );
  };

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
    `<hh:head ${HWPX_NAMESPACES} version="1.5" secCnt="1">` +
    '<hh:beginNum page="1" footnote="1" endnote="1" pic="1" tbl="1" equation="1"/>' +
    '<hh:refList>' +
    `<hh:fontfaces itemCnt="${langs.length}">${fontfacesXml}</hh:fontfaces>` +
    '<hh:borderFills itemCnt="3">' +
    // 1: 페이지 기본 테두리(없음)
    '<hh:borderFill id="1" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0">' +
    '<hh:slash type="NONE" Crooked="0" isCounter="0"/>' +
    '<hh:backSlash type="NONE" Crooked="0" isCounter="0"/>' +
    '<hh:leftBorder type="NONE" width="0.1 mm" color="#000000"/>' +
    '<hh:rightBorder type="NONE" width="0.1 mm" color="#000000"/>' +
    '<hh:topBorder type="NONE" width="0.1 mm" color="#000000"/>' +
    '<hh:bottomBorder type="NONE" width="0.1 mm" color="#000000"/>' +
    '<hh:diagonal type="SOLID" width="0.1 mm" color="#000000"/>' +
    '</hh:borderFill>' +
    // 2: 글자/문단 기본 테두리(없음)
    '<hh:borderFill id="2" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0">' +
    '<hh:slash type="NONE" Crooked="0" isCounter="0"/>' +
    '<hh:backSlash type="NONE" Crooked="0" isCounter="0"/>' +
    '<hh:leftBorder type="NONE" width="0.1 mm" color="#000000"/>' +
    '<hh:rightBorder type="NONE" width="0.1 mm" color="#000000"/>' +
    '<hh:topBorder type="NONE" width="0.1 mm" color="#000000"/>' +
    '<hh:bottomBorder type="NONE" width="0.1 mm" color="#000000"/>' +
    '<hh:diagonal type="SOLID" width="0.1 mm" color="#000000"/>' +
    '<hc:fillBrush><hc:winBrush faceColor="none" hatchColor="#999999" alpha="0"/></hc:fillBrush>' +
    '</hh:borderFill>' +
    // 3: 제목 하단 구분선 (0.4mm 실선)
    '<hh:borderFill id="3" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0">' +
    '<hh:slash type="NONE" Crooked="0" isCounter="0"/>' +
    '<hh:backSlash type="NONE" Crooked="0" isCounter="0"/>' +
    '<hh:leftBorder type="NONE" width="0.1 mm" color="#000000"/>' +
    '<hh:rightBorder type="NONE" width="0.1 mm" color="#000000"/>' +
    '<hh:topBorder type="NONE" width="0.1 mm" color="#000000"/>' +
    '<hh:bottomBorder type="SOLID" width="0.4 mm" color="#000000"/>' +
    '<hh:diagonal type="NONE" width="0.1 mm" color="#000000"/>' +
    '<hc:fillBrush><hc:winBrush faceColor="none" hatchColor="#999999" alpha="0"/></hc:fillBrush>' +
    '</hh:borderFill>' +
    '</hh:borderFills>' +
    '<hh:charProperties itemCnt="2">' +
    buildCharPr(0, false) +
    buildCharPr(1, true) +
    '</hh:charProperties>' +
    '<hh:tabProperties itemCnt="1">' +
    '<hh:tabPr id="0" autoTabLeft="0" autoTabRight="0"/>' +
    '</hh:tabProperties>' +
    '<hh:numberings itemCnt="1">' +
    '<hh:numbering id="1" start="0">' +
    '<hh:paraHead start="1" level="1" align="LEFT" useInstWidth="1" autoIndent="1" widthAdjust="0" textOffsetType="PERCENT" textOffset="50" numFormat="DIGIT" charPrIDRef="4294967295" checkable="0">^1.</hh:paraHead>' +
    '</hh:numbering>' +
    '</hh:numberings>' +
    '<hh:paraProperties itemCnt="3">' +
    // 0: 기본 문단
    buildParaPr({ id: 0, left: 0, intent: 0, prev: 0, next: 0, lineSpacing: 160, borderFillId: 2 }) +
    // 1: 제목 문단 (하단 구분선)
    buildParaPr({
      id: 1,
      left: 0,
      intent: 0,
      prev: 0,
      next: 400,
      lineSpacing: 160,
      borderFillId: 3,
      borderOffsetBottom: 300,
    }) +
    // 2: 번호 항목 문단 (내어쓰기 적용 — 긴 예산과목 줄바꿈 정렬)
    buildParaPr({
      id: 2,
      left: 6900,
      intent: -6900,
      prev: 0,
      next: 120,
      lineSpacing: 160,
      borderFillId: 2,
    }) +
    '</hh:paraProperties>' +
    '<hh:styles itemCnt="1">' +
    '<hh:style id="0" type="PARA" name="바탕글" engName="Normal" paraPrIDRef="0" charPrIDRef="0" nextStyleIDRef="0" langID="1042" lockForm="0"/>' +
    '</hh:styles>' +
    '</hh:refList>' +
    '<hh:compatibleDocument targetProgram="HWP201X"><hh:layoutCompatibility/></hh:compatibleDocument>' +
    '<hh:docOption><hh:linkinfo path="" pageInherit="0" footnoteInherit="0"/></hh:docOption>' +
    '<hh:metaTag/>' +
    '<hh:trackchageConfig flags="56"/>' +
    '</hh:head>'
  );
}

interface HwpxParagraphSpec {
  text: string;
  paraPrId?: number;
  charPrId?: number;
}

function buildSection0Xml(paragraphs: HwpxParagraphSpec[]): string {
  const secPrBlock =
    '<hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="8000" tabStopVal="4000" tabStopUnit="HWPUNIT" outlineShapeIDRef="1" memoShapeIDRef="0" textVerticalWidthHead="0" masterPageCnt="0">' +
    '<hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/>' +
    '<hp:startNum pageStartsOn="BOTH" page="0" pic="0" tbl="0" equation="0"/>' +
    '<hp:visibility hideFirstHeader="0" hideFirstFooter="0" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="0" hideFirstEmptyLine="0" showLineNumber="0"/>' +
    '<hp:lineNumberShape restartType="0" countBy="0" distance="0" startNumber="0"/>' +
    '<hp:pagePr landscape="WIDELY" width="59528" height="84186" gutterType="LEFT_ONLY">' +
    '<hp:margin header="4252" footer="4252" gutter="0" left="8504" right="8504" top="5668" bottom="4252"/>' +
    '</hp:pagePr>' +
    '<hp:footNotePr>' +
    '<hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/>' +
    '<hp:noteLine length="-1" type="SOLID" width="0.12 mm" color="#000000"/>' +
    '<hp:noteSpacing betweenNotes="283" belowLine="567" aboveLine="850"/>' +
    '<hp:numbering type="CONTINUOUS" newNum="1"/>' +
    '<hp:placement place="EACH_COLUMN" beneathText="0"/>' +
    '</hp:footNotePr>' +
    '<hp:endNotePr>' +
    '<hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/>' +
    '<hp:noteLine length="14692344" type="SOLID" width="0.12 mm" color="#000000"/>' +
    '<hp:noteSpacing betweenNotes="0" belowLine="567" aboveLine="850"/>' +
    '<hp:numbering type="CONTINUOUS" newNum="1"/>' +
    '<hp:placement place="END_OF_DOCUMENT" beneathText="0"/>' +
    '</hp:endNotePr>' +
    '<hp:pageBorderFill type="BOTH" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER">' +
    '<hp:offset left="1417" right="1417" top="1417" bottom="1417"/>' +
    '</hp:pageBorderFill>' +
    '<hp:pageBorderFill type="EVEN" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER">' +
    '<hp:offset left="1417" right="1417" top="1417" bottom="1417"/>' +
    '</hp:pageBorderFill>' +
    '<hp:pageBorderFill type="ODD" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER">' +
    '<hp:offset left="1417" right="1417" top="1417" bottom="1417"/>' +
    '</hp:pageBorderFill>' +
    '</hp:secPr>' +
    '<hp:ctrl><hp:colPr id="" type="NEWSPAPER" layout="LEFT" colCount="1" sameSz="1" sameGap="0"/></hp:ctrl>';

  const safeParas: HwpxParagraphSpec[] =
    paragraphs.length > 0 ? paragraphs : [{ text: '', paraPrId: 0, charPrId: 0 }];

  const parasXml = safeParas
    .map((p, idx) => {
      const paraPrId = p.paraPrId ?? 0;
      const charPrId = p.charPrId ?? 0;
      const textXml = p.text ? `<hp:t>${escapeXml(p.text)}</hp:t>` : '<hp:t/>';

      if (idx === 0) {
        return (
          `<hp:p id="0" paraPrIDRef="${paraPrId}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">` +
          `<hp:run charPrIDRef="0">${secPrBlock}</hp:run>` +
          `<hp:run charPrIDRef="${charPrId}">${textXml}</hp:run>` +
          '</hp:p>'
        );
      }

      return (
        `<hp:p id="${idx}" paraPrIDRef="${paraPrId}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">` +
        `<hp:run charPrIDRef="${charPrId}">${textXml}</hp:run>` +
        '</hp:p>'
      );
    })
    .join('');

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
    `<hs:sec ${HWPX_NAMESPACES}>${parasXml}</hs:sec>`
  );
}

/**
 * 기안문 데이터를 KS X 6101 표준 HWPX(ZIP+XML) Uint8Array로 생성
 */
export async function generateDraftHwpxBytes(input: RenderedDraftInput): Promise<Uint8Array> {
  const doc = buildStructuredDraft(input);
  const paragraphs: HwpxParagraphSpec[] = [];

  // 1. 공문서 헤더 (수신 / 경유 / 제목 + 하단 구분선)
  paragraphs.push({ text: `수신  ${doc.recipient}`, paraPrId: 0, charPrId: 0 });
  paragraphs.push({ text: doc.via ? `(경유)  ${doc.via}` : '(경유)', paraPrId: 0, charPrId: 0 });
  paragraphs.push({ text: `제목  ${doc.title}`, paraPrId: 1, charPrId: 0 });

  // 2. 본문 서두
  if (doc.introLines.length > 0) {
    for (const line of doc.introLines) {
      paragraphs.push({ text: line, paraPrId: 0, charPrId: 0 });
    }
    paragraphs.push({ text: '', paraPrId: 0, charPrId: 0 });
  }

  // 3. 번호 항목 (1. 예 산 액 ~ 6. 예산과목 ~ 추가항목)
  for (const item of doc.items) {
    const contentLines = item.content.split('\n');
    const charPrId = item.isBold ? 1 : 0;
    const firstLine = `${item.number}. ${item.label}: ${contentLines[0] ?? ''}`;
    paragraphs.push({ text: firstLine, paraPrId: 2, charPrId });
    for (let i = 1; i < contentLines.length; i += 1) {
      paragraphs.push({ text: contentLines[i], paraPrId: 2, charPrId });
    }
  }

  paragraphs.push({ text: '', paraPrId: 0, charPrId: 0 });

  // 4. 붙임 ... 끝.
  for (const line of doc.attachmentLines) {
    paragraphs.push({ text: line, paraPrId: 0, charPrId: 0 });
  }

  const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const previewText = buildPlainTextDraft(input, true);

  const zip = new JSZip();
  // OCF 표준: mimetype은 반드시 압축 없이(STORE) 최상위 첫 항목으로 저장
  zip.file('mimetype', 'application/hwp+zip', { compression: 'STORE' });
  zip.file('version.xml', buildVersionXml(), { compression: 'DEFLATE' });
  zip.file('settings.xml', buildSettingsXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.xml', buildContainerXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/manifest.xml', buildManifestXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.rdf', buildContainerRdf(), { compression: 'DEFLATE' });
  zip.file('Contents/content.hpf', buildContentHpf(doc.title, nowIso), { compression: 'DEFLATE' });
  zip.file('Contents/header.xml', buildHeaderXml(input.settings.docFontFamily), {
    compression: 'DEFLATE',
  });
  zip.file('Contents/section0.xml', buildSection0Xml(paragraphs), { compression: 'DEFLATE' });
  zip.file('Preview/PrvText.txt', previewText, { compression: 'DEFLATE' });

  return zip.generateAsync({
    type: 'uint8array',
    mimeType: 'application/hwp+zip',
  });
}

/**
 * 생성된 HWPX 파일을 브라우저에서 즉시 다운로드
 */
export async function downloadDraftHwpx(input: RenderedDraftInput): Promise<string> {
  const bytes = await generateDraftHwpxBytes(input);
  const safeBase = (input.title || '기안문')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .slice(0, 60);
  const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const filename = `${safeBase}_${dateTag}.hwpx`;

  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/hwp+zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return filename;
}

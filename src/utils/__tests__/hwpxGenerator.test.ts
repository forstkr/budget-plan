import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import type { RenderedDraftInput } from '../draftFormatter';
import { generateDraftHwpxBytes } from '../hwpxGenerator';

const SAMPLE_DRAFT: RenderedDraftInput = {
  title: 'PC 유지보수 & 소모품 <구입> 건의',
  introText: '행정업무용 PC 유지보수 & 소모품 <구입>을 아래와 같이 추진하고자 합니다.',
  budgetAmount: 6600000,
  spentAmount: 1976340,
  requiredAmount: 2735000,
  detailLabel: '구입내역',
  detailContent: '붙임 참조',
  accountCode: '활기찬 행정운영, 정보통신 인프라구축, 201)일반운영비, 01)사무관리비',
  settings: {
    appendJeong: false,
    budgetLabelStyle: '예 산 액',
    boldRequiredAmount: true,
  },
};

/**
 * Lightweight strict XML well-formedness check for Node test environment
 */
function assertWellFormedXml(xml: string, filename: string): void {
  expect(xml.startsWith('<?xml '), `${filename} should start with XML declaration`).toBe(true);
  const body = xml.replace(/^<\?xml[^?]*\?>\s*/, '');
  const tagPattern = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[A-Za-z_][\w:.-]*="[^"]*")*)\s*(\/?)>/g;

  const stack: string[] = [];
  let lastIndex = 0;
  let rootCount = 0;

  for (const match of body.matchAll(tagPattern)) {
    const index = match.index ?? 0;
    const textBetween = body.slice(lastIndex, index);
    expect(textBetween, `${filename} contains raw '<' or '>' in text`).not.toMatch(/[<>]/);
    expect(
      textBetween.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, ''),
      `${filename} contains unescaped '&' in text`,
    ).not.toContain('&');

    const [, isClosing, tagName, , isSelfClosing] = match;
    if (isClosing) {
      const opened = stack.pop();
      expect(opened, `${filename} mismatched closing tag </${tagName}>`).toBe(tagName);
    } else {
      if (stack.length === 0) rootCount += 1;
      if (!isSelfClosing) {
        stack.push(tagName);
      }
    }
    lastIndex = index + match[0].length;
  }

  const trailing = body.slice(lastIndex).trim();
  expect(trailing, `${filename} has unparsed trailing content`).toBe('');
  expect(stack, `${filename} has unclosed XML tags`).toEqual([]);
  expect(rootCount, `${filename} must have exactly one root element`).toBe(1);
}

describe('hwpxGenerator', () => {
  it('generates a valid KS X 6101 HWPX container with uncompressed mimetype, DotumChe 12pt, and body-only XML', async () => {
    const bytes = await generateDraftHwpxBytes(SAMPLE_DRAFT);
    expect(bytes.byteLength).toBeGreaterThan(500);

    // OCF ZIP header check: first entry must be 'mimetype' stored uncompressed (method === 0)
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    expect(view.getUint32(0, true)).toBe(0x04034b50); // PK\x03\x04
    const compressionMethod = view.getUint16(8, true);
    expect(compressionMethod).toBe(0); // STORE (uncompressed)
    const nameLen = view.getUint16(26, true);
    const firstEntryName = new TextDecoder().decode(bytes.slice(30, 30 + nameLen));
    expect(firstEntryName).toBe('mimetype');

    const zip = await JSZip.loadAsync(bytes);
    const expectedEntries = [
      'mimetype',
      'version.xml',
      'settings.xml',
      'META-INF/container.xml',
      'META-INF/manifest.xml',
      'META-INF/container.rdf',
      'Contents/content.hpf',
      'Contents/header.xml',
      'Contents/section0.xml',
      'Preview/PrvText.txt',
    ];

    for (const entry of expectedEntries) {
      expect(zip.file(entry), `Missing HWPX entry: ${entry}`).not.toBeNull();
    }

    const mimetype = await zip.file('mimetype')!.async('string');
    expect(mimetype).toBe('application/hwp+zip');

    // Validate XML well-formedness for every XML/HPF/RDF part
    for (const xmlEntry of expectedEntries.filter((e) => /\.(xml|hpf|rdf)$/.test(e))) {
      const content = await zip.file(xmlEntry)!.async('string');
      assertWellFormedXml(content, xmlEntry);
    }

    // Check content.hpf keeps escaped title metadata
    const contentHpf = await zip.file('Contents/content.hpf')!.async('string');
    expect(contentHpf).toContain('<opf:title>PC 유지보수 &amp; 소모품 &lt;구입&gt; 건의</opf:title>');

    // Check header.xml: DotumChe across all 7 languages, 12pt (height="1200"), hanging indent 7400/-7400, no Hamchorom
    const headerXml = await zip.file('Contents/header.xml')!.async('string');
    const langs = ['HANGUL', 'LATIN', 'HANJA', 'JAPANESE', 'OTHER', 'SYMBOL', 'USER'];
    for (const lang of langs) {
      expect(headerXml).toContain(
        `<hh:fontface lang="${lang}" fontCnt="1"><hh:font id="0" face="돋움체"`,
      );
    }
    expect(headerXml).not.toContain('함초롬돋움');
    expect(headerXml).not.toContain('함초롬바탕');
    expect(headerXml).toContain('<hh:charPr id="0" height="1200"');
    expect(headerXml).toContain('<hh:charPr id="1" height="1200"');
    expect(headerXml).toContain('<hh:bold/>');
    expect(headerXml).toContain('<hc:left value="7400" unit="HWPUNIT"/>');
    expect(headerXml).toContain('<hc:intent value="-7400" unit="HWPUNIT"/>');
    expect(headerXml).not.toContain('width="0.4 mm"');
    expect(headerXml).not.toContain('borderFill id="3"');

    // Check section0.xml: body only (no 수신/(경유)/제목/붙임/끝.), secPr & colPr in <hp:p id="0">
    const sectionXml = await zip.file('Contents/section0.xml')!.async('string');
    expect(sectionXml).not.toContain('수신');
    expect(sectionXml).not.toContain('(경유)');
    expect(sectionXml).not.toContain('제목');
    expect(sectionXml).not.toContain('끝.');
    expect(sectionXml).not.toContain('PC 유지보수 &amp; 소모품 &lt;구입&gt; 건의');

    // First paragraph must include secPr and colPr
    const firstParaMatch = sectionXml.match(/<hp:p id="0"[\s\S]*?<\/hp:p>/);
    expect(firstParaMatch).not.toBeNull();
    expect(firstParaMatch![0]).toContain('<hp:secPr');
    expect(firstParaMatch![0]).toContain('<hp:colPr');

    // XML escaping in body intro
    expect(sectionXml).toContain(
      '행정업무용 PC 유지보수 &amp; 소모품 &lt;구입&gt;을 아래와 같이 추진하고자 합니다.',
    );

    // Bold run on item 3 (charPrIDRef="1") and hanging-indent paraPrIDRef="1"
    expect(sectionXml).toContain(
      '<hp:run charPrIDRef="1"><hp:t>3. 소 요 액: 금2,735,000원(금이백칠십삼만오천원)</hp:t></hp:run>',
    );
    expect(sectionXml).toContain('paraPrIDRef="1"');
    expect(sectionXml).not.toContain('paraPrIDRef="2"');
    expect(sectionXml).not.toContain('borderFillIDRef="3"');

    // Preview text should also be body-only
    const prvText = await zip.file('Preview/PrvText.txt')!.async('string');
    expect(prvText).not.toContain('수신');
    expect(prvText).not.toContain('(경유)');
    expect(prvText).toContain('1. 예 산 액: 금6,600,000원(금육백육십만원)');
    expect(prvText).toContain('6. 예산과목:');
  });

  it('keeps secPr and colPr in first paragraph even when introText is empty', async () => {
    const bytes = await generateDraftHwpxBytes({
      ...SAMPLE_DRAFT,
      introText: '',
      detailLabel: '',
      detailContent: '',
      accountCode: '',
    });

    const zip = await JSZip.loadAsync(bytes);
    const sectionXml = await zip.file('Contents/section0.xml')!.async('string');
    assertWellFormedXml(sectionXml, 'Contents/section0.xml');

    const firstParaMatch = sectionXml.match(/<hp:p id="0"[\s\S]*?<\/hp:p>/);
    expect(firstParaMatch).not.toBeNull();
    expect(firstParaMatch![0]).toContain('<hp:secPr');
    expect(firstParaMatch![0]).toContain('<hp:colPr');
    expect(firstParaMatch![0]).toContain('1. 예 산 액: 금6,600,000원(금육백육십만원)');
  });
});

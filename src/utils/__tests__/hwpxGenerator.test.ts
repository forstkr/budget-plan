import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import type { RenderedDraftInput } from '../draftFormatter';
import { generateDraftHwpxBytes } from '../hwpxGenerator';

const SAMPLE_DRAFT: RenderedDraftInput = {
  recipient: '내부결재',
  via: '',
  title: 'PC 유지보수 & 소모품 <구입> 건의',
  introText: '행정업무용 PC 유지보수에 필요한 부품을 아래와 같이 구입하고자 합니다.',
  budgetAmount: 6600000,
  spentAmount: 1976340,
  requiredAmount: 2735000,
  detailLabel: '구입내역',
  detailContent: '붙임 참조',
  accountCode: '활기찬 행정운영, 정보통신 인프라구축, 201)일반운영비, 01)사무관리비',
  extraItems: [],
  attachments: ['견적서 1부.'],
  settings: {
    appendJeong: false,
    budgetLabelStyle: '예 산 액',
    boldRequiredAmount: true,
    docFontFamily: 'hamchorom',
  },
};

describe('hwpxGenerator', () => {
  it('generates a valid KS X 6101 HWPX ZIP container with all required XML parts', async () => {
    const bytes = await generateDraftHwpxBytes(SAMPLE_DRAFT);
    expect(bytes.byteLength).toBeGreaterThan(500);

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

    const headerXml = await zip.file('Contents/header.xml')!.async('string');
    expect(headerXml).toContain('<hh:bold/>');
    expect(headerXml).toContain('width="0.4 mm"');

    const sectionXml = await zip.file('Contents/section0.xml')!.async('string');
    // XML escaping check
    expect(sectionXml).toContain('PC 유지보수 &amp; 소모품 &lt;구입&gt; 건의');
    // Bold run on item 3 (charPrIDRef="1")
    expect(sectionXml).toContain(
      '<hp:run charPrIDRef="1"><hp:t>3. 소 요 액: 금2,735,000원(금이백칠십삼만오천원)</hp:t></hp:run>',
    );
    // Title paragraph uses divider style (paraPrIDRef="1")
    expect(sectionXml).toContain('paraPrIDRef="1"');
    // Section settings present in first paragraph
    expect(sectionXml).toContain('<hp:secPr');
  });
});

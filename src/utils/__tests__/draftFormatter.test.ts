import { describe, expect, it } from 'vitest';
import {
  buildPlainTextDraft,
  buildRichHtmlDraft,
  buildStructuredDraft,
  type RenderedDraftInput,
} from '../draftFormatter';

const SAMPLE_INPUT: RenderedDraftInput = {
  title: 'PC 유지보수를 위한 부품 및 소모품 구입 건의',
  introText: '행정업무용 PC 유지보수에 필요한 부품을 아래와 같이 구입하고자 합니다.',
  budgetAmount: 6600000,
  spentAmount: 1976340,
  requiredAmount: 2735000,
  detailLabel: '구입내역',
  detailContent: '붙임 참조',
  accountCode:
    '활기찬 행정운영, 정보통신 인프라구축, 행정전산망 유지관리, 201)일반운영비, 01)사무관리비',
  settings: {
    budgetLabelStyle: '예 산 액',
    boldRequiredAmount: true,
  },
};

describe('draftFormatter', () => {
  it('builds body-only plain text draft without header, title, divider, or attachments', () => {
    const plain = buildPlainTextDraft(SAMPLE_INPUT);

    expect(plain).not.toContain('수신');
    expect(plain).not.toContain('(경유)');
    expect(plain).not.toContain('제목');
    expect(plain).not.toContain('────');
    expect(plain).not.toContain('끝.');
    expect(plain).not.toContain('PC 유지보수를 위한 부품 및 소모품 구입 건의');

    expect(plain).toContain('행정업무용 PC 유지보수에 필요한 부품을 아래와 같이 구입하고자 합니다.');
    expect(plain).toContain('1. 예 산 액: 금6,600,000원(금육백육십만원)');
    expect(plain).toContain('2. 기지출액: 금1,976,340원(금일백구십칠만육천삼백사십원)');
    expect(plain).toContain('3. 소 요 액: 금2,735,000원(금이백칠십삼만오천원)');
    expect(plain).toContain('4. 지출잔액: 금1,888,660원(금일백팔십팔만팔천육백육십원)');
    expect(plain).toContain('5. 구입내역: 붙임 참조');
    expect(plain).toContain(
      '6. 예산과목: 활기찬 행정운영, 정보통신 인프라구축, 행정전산망 유지관리, 201)일반운영비, 01)사무관리비',
    );
  });

  it('omits intro, item 5, and item 6 when empty', () => {
    const plain = buildPlainTextDraft({
      ...SAMPLE_INPUT,
      introText: '   ',
      detailLabel: '',
      detailContent: '',
      accountCode: '',
      settings: {
        budgetLabelStyle: '사업예산',
        boldRequiredAmount: true,
      },
    });

    const lines = plain.split('\n');
    expect(lines).toHaveLength(4);
    expect(lines[0]).toBe('1. 사업예산: 금6,600,000원(금육백육십만원)');
    expect(lines[3]).toBe('4. 지출잔액: 금1,888,660원(금일백팔십팔만팔천육백육십원)');
  });

  it('builds rich HTML pinned to DotumChe 12pt with 160% line-height on all paragraphs and blank line after intro', () => {
    const html = buildRichHtmlDraft(SAMPLE_INPUT);

    expect(html).toContain(
      "font-family: '돋움체', 'DotumChe', '돋움', 'Dotum', monospace, sans-serif; font-size: 12pt; line-height: 160%;",
    );
    expect(html).not.toContain('line-height: 1.65');
    expect(html).not.toContain('함초롬돋움');
    expect(html).not.toContain('수신');
    expect(html).not.toContain('(경유)');
    expect(html).not.toContain('끝.');

    const pTags = html.match(/<p [^>]*>/g) ?? [];
    // intro (1) + blank line (1) + items 1..6 (6) = 8 paragraphs
    expect(pTags).toHaveLength(8);
    for (const tag of pTags) {
      expect(tag).toContain('line-height: 160%;');
      expect(tag).toContain('font-size: 12pt;');
    }

    // Blank line between intro sentence and item 1
    expect(html).toMatch(
      /구입하고자 합니다\.<\/p>\n<p style="[^"]*line-height: 160%;[^"]*">&nbsp;<\/p>\n<p style="[^"]*">1\. 예 산 액:/,
    );
    // Bold emphasis on item 3
    expect(html).toContain('3. 소 요 액: 금2,735,000원(금이백칠십삼만오천원)</strong></p>');
  });

  it('preserves BigInt precision for 16-digit amounts', () => {
    const structured = buildStructuredDraft({
      ...SAMPLE_INPUT,
      introText: '',
      budgetAmount: 9007199254740995n,
      spentAmount: 1000000000000000n,
      requiredAmount: 5n,
      detailLabel: '',
      detailContent: '',
      accountCode: '',
    });

    expect(structured.balance).toBe(8007199254740990n);
    expect(structured.items[0].content).toContain('금9,007,199,254,740,995원');
    expect(structured.items[3].content).toContain('금8,007,199,254,740,990원');
  });

  it('formats a single attachment without numbering and appends 끝. in plain text and rich HTML', () => {
    const input: RenderedDraftInput = {
      ...SAMPLE_INPUT,
      attachmentsText: '구입내역서 1부.',
    };
    const plain = buildPlainTextDraft(input);
    const html = buildRichHtmlDraft(input);

    expect(plain).toContain('\n\n붙임  구입내역서 1부.  끝.');
    expect(html).toContain('붙임&nbsp;&nbsp;구입내역서 1부.&nbsp;&nbsp;끝.</p>');
    const pTags = html.match(/<p [^>]*>/g) ?? [];
    // intro(1) + blank(1) + items(6) + blank(1) + attachment(1) = 10
    expect(pTags).toHaveLength(10);
    for (const tag of pTags) {
      expect(tag).toContain('line-height: 160%;');
      expect(tag).toContain('font-size: 12pt;');
    }
  });

  it('numbers multiple attachments cleanly and appends 끝. on the final line', () => {
    const input: RenderedDraftInput = {
      ...SAMPLE_INPUT,
      attachmentsText: '구입내역서 1부.\n견적서 1부.',
    };
    const plain = buildPlainTextDraft(input);
    const html = buildRichHtmlDraft(input);

    expect(plain).toContain('\n\n붙임  1. 구입내역서 1부.\n      2. 견적서 1부.  끝.');
    expect(html).toContain('붙임&nbsp;&nbsp;1. 구입내역서 1부.</p>');
    expect(html).toContain('&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;2. 견적서 1부.&nbsp;&nbsp;끝.</p>');
  });
});

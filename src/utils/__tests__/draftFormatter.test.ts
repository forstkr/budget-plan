import { describe, expect, it } from 'vitest';
import {
  buildPlainTextDraft,
  buildRichHtmlDraft,
  formatOfficialAttachments,
  type RenderedDraftInput,
} from '../draftFormatter';

const SAMPLE_INPUT: RenderedDraftInput = {
  recipient: '내부결재',
  via: '',
  title: 'PC 유지보수를 위한 부품 및 소모품 구입 건의',
  introText: '행정업무용 PC 유지보수에 필요한 부품을 아래와 같이 구입하고자 합니다.',
  budgetAmount: 6600000,
  spentAmount: 1976340,
  requiredAmount: 2735000,
  detailLabel: '구입내역',
  detailContent: '붙임 참조',
  accountCode: '활기찬 행정운영, 정보통신 인프라구축, 행정전산망 유지관리, 201)일반운영비, 01)사무관리비',
  extraItems: [],
  attachments: ['견적서 1부.'],
  settings: {
    appendJeong: false,
    budgetLabelStyle: '예 산 액',
    boldRequiredAmount: true,
    docFontFamily: 'hamchorom',
  },
};

describe('draftFormatter', () => {
  it('formats attachments according to official Korean document rules', () => {
    expect(formatOfficialAttachments([])).toEqual(['끝.']);
    expect(formatOfficialAttachments(['견적서 1부'])).toEqual(['붙임  견적서 1부.  끝.']);
    expect(formatOfficialAttachments(['견적서 1부.', '구입내역서 1부'])).toEqual([
      '붙임  1. 견적서 1부.',
      '      2. 구입내역서 1부.  끝.',
    ]);
  });

  it('builds plain text draft matching official layout', () => {
    const plain = buildPlainTextDraft(SAMPLE_INPUT, true);
    expect(plain).toContain('수신  내부결재');
    expect(plain).toContain('(경유)');
    expect(plain).toContain('제목  PC 유지보수를 위한 부품 및 소모품 구입 건의');
    expect(plain).toContain('3. 소 요 액: 금2,735,000원(금이백칠십삼만오천원)');
    expect(plain).toContain('5. 구입내역: 붙임 참조');
    expect(plain).toContain('붙임  견적서 1부.  끝.');
  });

  it('builds rich HTML with bold emphasis on item 3', () => {
    const html = buildRichHtmlDraft(SAMPLE_INPUT, true);
    expect(html).toContain('<strong>3. 소 요 액: 금2,735,000원(금이백칠십삼만오천원)</strong>');
  });
});

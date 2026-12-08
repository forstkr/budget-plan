import type { AppSettings, ExtraDraftItem } from '../types';
import { formatKoreanCurrency } from './koreanCurrency';

export interface RenderedDraftInput {
  recipient: string;
  via: string;
  title: string;
  introText: string;
  budgetAmount: number;
  spentAmount: number;
  requiredAmount: number;
  detailLabel: string;
  detailContent: string;
  accountCode: string;
  extraItems: ExtraDraftItem[];
  attachments: string[];
  settings: Pick<AppSettings, 'appendJeong' | 'budgetLabelStyle' | 'boldRequiredAmount' | 'docFontFamily'>;
}

export interface NumberedLine {
  number: number;
  label: string;
  content: string;
  isBold: boolean;
}

export interface StructuredDraft {
  recipient: string;
  via: string;
  title: string;
  introLines: string[];
  items: NumberedLine[];
  attachmentLines: string[];
  balance: number;
  isOverBudget: boolean;
}

/**
 * 예산과목 등 긴 문장을 공문서 줄바꿈 보기 좋게 분리할 때 사용
 */
export function buildStructuredDraft(input: RenderedDraftInput): StructuredDraft {
  const balance = input.budgetAmount - input.spentAmount - input.requiredAmount;
  const { appendJeong, budgetLabelStyle, boldRequiredAmount } = input.settings;

  const items: NumberedLine[] = [
    {
      number: 1,
      label: budgetLabelStyle,
      content: formatKoreanCurrency(input.budgetAmount, appendJeong),
      isBold: false,
    },
    {
      number: 2,
      label: '기지출액',
      content: formatKoreanCurrency(input.spentAmount, appendJeong),
      isBold: false,
    },
    {
      number: 3,
      label: '소 요 액',
      content: formatKoreanCurrency(input.requiredAmount, appendJeong),
      isBold: boldRequiredAmount,
    },
    {
      number: 4,
      label: '지출잔액',
      content: formatKoreanCurrency(balance, appendJeong),
      isBold: false,
    },
  ];

  let nextNum = 5;

  if (input.detailLabel.trim() || input.detailContent.trim()) {
    items.push({
      number: nextNum++,
      label: input.detailLabel.trim() || '구입내역',
      content: input.detailContent.trim() || '붙임 참조',
      isBold: false,
    });
  }

  if (input.accountCode.trim()) {
    items.push({
      number: nextNum++,
      label: '예산과목',
      content: input.accountCode.trim(),
      isBold: false,
    });
  }

  for (const extra of input.extraItems) {
    if (extra.label.trim() || extra.content.trim()) {
      items.push({
        number: nextNum++,
        label: extra.label.trim() || '기타사항',
        content: extra.content.trim(),
        isBold: false,
      });
    }
  }

  const cleanedAttachments = input.attachments
    .map((a) => a.trim())
    .filter((a) => a.length > 0);

  const attachmentLines = formatOfficialAttachments(cleanedAttachments);

  const introLines = input.introText
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line, idx, arr) => !(idx === arr.length - 1 && line === ''));

  return {
    recipient: input.recipient.trim() || '내부결재',
    via: input.via.trim(),
    title: input.title.trim() || '제목 없음',
    introLines,
    items,
    attachmentLines,
    balance,
    isOverBudget: balance < 0,
  };
}

/**
 * 행정업무의 운영 및 혁신에 관한 규정(공문서 작성 기준)에 따른 '붙임' 표기
 * - 0개: '끝.'
 * - 1개: '붙임  견적서 1부.  끝.'
 * - 2개 이상:
 *   '붙임  1. 견적서 1부.'
 *   '      2. 구입내역서 1부.  끝.'
 */
export function formatOfficialAttachments(attachments: string[]): string[] {
  if (attachments.length === 0) {
    return ['끝.'];
  }

  const ensurePeriod = (text: string) =>
    text.endsWith('.') ? text : `${text}.`;

  if (attachments.length === 1) {
    return [`붙임  ${ensurePeriod(attachments[0])}  끝.`];
  }

  return attachments.map((item, idx) => {
    const normalized = ensurePeriod(item);
    const isLast = idx === attachments.length - 1;
    const suffix = isLast ? '  끝.' : '';
    if (idx === 0) {
      return `붙임  1. ${normalized}${suffix}`;
    }
    return `      ${idx + 1}. ${normalized}${suffix}`;
  });
}

/**
 * 순수 텍스트 공문서 포맷 (온나라/메모장/이메일 붙여넣기용)
 */
export function buildPlainTextDraft(input: RenderedDraftInput, includeHeader = true): string {
  const doc = buildStructuredDraft(input);
  const lines: string[] = [];

  if (includeHeader) {
    lines.push(`수신  ${doc.recipient}`);
    lines.push(doc.via ? `(경유)  ${doc.via}` : '(경유)');
    lines.push(`제목  ${doc.title}`);
    lines.push('────────────────────────────────────────');
  }

  if (doc.introLines.length > 0) {
    lines.push(...doc.introLines);
    lines.push('');
  }

  for (const item of doc.items) {
    const prefix = `${item.number}. ${item.label}: `;
    const contentLines = item.content.split('\n');
    if (contentLines.length === 1) {
      lines.push(`${prefix}${contentLines[0]}`);
    } else {
      lines.push(`${prefix}${contentLines[0]}`);
      const indent = ' '.repeat(11);
      for (let i = 1; i < contentLines.length; i += 1) {
        lines.push(`${indent}${contentLines[i]}`);
      }
    }
  }

  lines.push('');
  lines.push(...doc.attachmentLines);

  return lines.join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getFontStack(font: AppSettings['docFontFamily']): string {
  switch (font) {
    case 'myeongjo':
      return '"함초롬바탕", "휴먼명조", "Batang", serif';
    case 'malgun':
      return '"맑은 고딕", "Malgun Gothic", sans-serif';
    case 'hamchorom':
    default:
      return '"함초롬돋움", "맑은 고딕", "Malgun Gothic", sans-serif';
  }
}

/**
 * 서식 포함 HTML 생성 (ClipboardItem text/html로 온나라·한글·Word에 굵은 글씨 유지 붙여넣기)
 */
export function buildRichHtmlDraft(input: RenderedDraftInput, includeHeader = true): string {
  const doc = buildStructuredDraft(input);
  const fontStack = getFontStack(input.settings.docFontFamily);

  const headerHtml = includeHeader
    ? `<div style="margin-bottom:10pt;padding-bottom:6pt;border-bottom:1px solid #000000;">
  <p style="margin:0 0 3pt 0;">수신&nbsp;&nbsp;${escapeHtml(doc.recipient)}</p>
  <p style="margin:0 0 3pt 0;">(경유)${doc.via ? `&nbsp;&nbsp;${escapeHtml(doc.via)}` : ''}</p>
  <p style="margin:0;">제목&nbsp;&nbsp;${escapeHtml(doc.title)}</p>
</div>`
    : '';

  const introHtml =
    doc.introLines.length > 0
      ? `<p style="margin:0 0 12pt 0;">${doc.introLines.map(escapeHtml).join('<br/>')}</p>`
      : '';

  const itemsHtml = doc.items
    .map((item) => {
      const contentHtml = item.content.split('\n').map(escapeHtml).join('<br/>');
      const lineText = `${item.number}. ${escapeHtml(item.label)}: ${contentHtml}`;
      if (item.isBold) {
        return `<p style="margin:0 0 4pt 0;font-weight:700;"><strong>${lineText}</strong></p>`;
      }
      return `<p style="margin:0 0 4pt 0;">${lineText}</p>`;
    })
    .join('\n');

  const attachHtml = doc.attachmentLines
    .map((line) => `<p style="margin:0 0 2pt 0;">${escapeHtml(line).replace(/  /g, '&nbsp;&nbsp;')}</p>`)
    .join('\n');

  return `<div style="font-family:${fontStack};font-size:11pt;line-height:1.65;color:#000000;">
${headerHtml}
${introHtml}
<div style="margin-bottom:14pt;">
${itemsHtml}
</div>
<div>
${attachHtml}
</div>
</div>`;
}

/**
 * 서식 포함 복사 (브라우저 ClipboardItem 지원 시 text/html + text/plain 동시 기록)
 */
export async function copyRichDraftToClipboard(
  input: RenderedDraftInput,
  includeHeader = true,
): Promise<'rich' | 'plain'> {
  const plain = buildPlainTextDraft(input, includeHeader);
  const html = buildRichHtmlDraft(input, includeHeader);

  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return 'rich';
    } catch {
      // fallback to plain text below
    }
  }

  await navigator.clipboard.writeText(plain);
  return 'plain';
}

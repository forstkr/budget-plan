import type { AppSettings } from '../types';
import { formatKoreanCurrency } from './koreanCurrency';

export const DOC_FONT_FAMILY = "'돋움체', 'DotumChe', '돋움', 'Dotum', monospace, sans-serif";

export interface RenderedDraftInput {
  title?: string;
  introText: string;
  budgetAmount: number | bigint;
  spentAmount: number | bigint;
  requiredAmount: number | bigint;
  detailLabel: string;
  detailContent: string;
  accountCode: string;
  attachmentsText?: string;
  settings: Pick<AppSettings, 'budgetLabelStyle' | 'boldRequiredAmount'>;
}

export interface NumberedLine {
  number: number;
  label: string;
  content: string;
  isBold: boolean;
}

export interface StructuredDraft {
  title: string;
  introLines: string[];
  items: NumberedLine[];
  attachmentLines: string[];
  balance: bigint;
  isOverBudget: boolean;
}

function toBigInt(value: number | bigint): bigint {
  return typeof value === 'bigint' ? value : BigInt(Math.trunc(value));
}

function parseAttachmentLines(raw?: string): string[] {
  if (!raw || !raw.trim()) return [];
  const rawLines = raw
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (rawLines.length === 0) return [];

  if (rawLines.length === 1) {
    const clean = rawLines[0].replace(/^붙임\s*/, '').trim();
    const withEnd = /끝\.?\s*$/.test(clean) ? clean : `${clean}  끝.`;
    return [withEnd];
  }

  return rawLines.map((line, idx) => {
    const clean = line.replace(/^붙임\s*/, '').replace(/^\d+\.\s*/, '').trim();
    const numbered = `${idx + 1}. ${clean}`;
    if (idx === rawLines.length - 1) {
      return /끝\.?\s*$/.test(numbered) ? numbered : `${numbered}  끝.`;
    }
    return numbered;
  });
}

/**
 * 기안문 본문 전용 구조 생성 (본문 첫 문장 + 1. 예 산 액 ~ 6. 예산과목 + 선택 붙임)
 */
export function buildStructuredDraft(input: RenderedDraftInput): StructuredDraft {
  const budget = toBigInt(input.budgetAmount);
  const spent = toBigInt(input.spentAmount);
  const required = toBigInt(input.requiredAmount);
  const balance = budget - spent - required;
  const { budgetLabelStyle, boldRequiredAmount } = input.settings;

  const items: NumberedLine[] = [
    {
      number: 1,
      label: budgetLabelStyle,
      content: formatKoreanCurrency(budget),
      isBold: false,
    },
    {
      number: 2,
      label: '기지출액',
      content: formatKoreanCurrency(spent),
      isBold: false,
    },
    {
      number: 3,
      label: '소 요 액',
      content: formatKoreanCurrency(required),
      isBold: boldRequiredAmount,
    },
    {
      number: 4,
      label: '지출잔액',
      content: formatKoreanCurrency(balance),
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

  const trimmedIntro = input.introText.trim();
  const introLines = trimmedIntro
    ? input.introText
        .split('\n')
        .map((line) => line.trimEnd())
        .filter((line, idx, arr) => !(idx === arr.length - 1 && line === ''))
    : [];

  const attachmentLines = parseAttachmentLines(input.attachmentsText);

  return {
    title: input.title?.trim() || '기안문',
    introLines,
    items,
    attachmentLines,
    balance,
    isOverBudget: balance < 0n,
  };
}

/**
 * 순수 텍스트 기안문 본문 포맷 (온나라/메모장/이메일 붙여넣기용)
 */
export function buildPlainTextDraft(input: RenderedDraftInput): string {
  const doc = buildStructuredDraft(input);
  const lines: string[] = [];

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

  if (doc.attachmentLines.length > 0) {
    lines.push('');
    lines.push(`붙임  ${doc.attachmentLines[0]}`);
    for (let i = 1; i < doc.attachmentLines.length; i += 1) {
      lines.push(`      ${doc.attachmentLines[i]}`);
    }
  }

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

function preserveDoubleSpacesHtml(text: string): string {
  return escapeHtml(text).replace(/  /g, '&nbsp;&nbsp;');
}

/**
 * 서식 포함 HTML 생성 (돋움체 12pt, 전 문단 줄 간격 160% 고정, 본문 첫 문장 뒤 빈 줄 포함, 3번 소요액 볼드 유지)
 */
export function buildRichHtmlDraft(input: RenderedDraftInput): string {
  const doc = buildStructuredDraft(input);
  const pStyle = `font-family: ${DOC_FONT_FAMILY}; font-size: 12pt; line-height: 160%; color: #000000; margin: 0; padding: 0;`;
  const boldPStyle = `${pStyle} font-weight: 700;`;

  const paragraphs: string[] = [];

  if (doc.introLines.length > 0) {
    for (const line of doc.introLines) {
      const content = line.length > 0 ? escapeHtml(line) : '&nbsp;';
      paragraphs.push(`<p style="${pStyle}">${content}</p>`);
    }
    // 온나라/웹한글 붙여넣기 시 본문 첫 문장과 1번 항목 사이 한 줄 엔터 보장
    paragraphs.push(`<p style="${pStyle}">&nbsp;</p>`);
  }

  for (const item of doc.items) {
    const contentLines = item.content.split('\n');
    const firstLine = `${item.number}. ${escapeHtml(item.label)}: ${escapeHtml(contentLines[0] ?? '')}`;
    if (item.isBold) {
      paragraphs.push(
        `<p style="${boldPStyle}"><strong style="font-family: ${DOC_FONT_FAMILY}; font-size: 12pt; line-height: 160%; font-weight: 700;">${firstLine}</strong></p>`,
      );
    } else {
      paragraphs.push(`<p style="${pStyle}">${firstLine}</p>`);
    }

    for (let i = 1; i < contentLines.length; i += 1) {
      const extraLine = contentLines[i] ? escapeHtml(contentLines[i]) : '&nbsp;';
      if (item.isBold) {
        paragraphs.push(
          `<p style="${boldPStyle}"><strong style="font-family: ${DOC_FONT_FAMILY}; font-size: 12pt; line-height: 160%; font-weight: 700;">${extraLine}</strong></p>`,
        );
      } else {
        paragraphs.push(`<p style="${pStyle}">${extraLine}</p>`);
      }
    }
  }

  if (doc.attachmentLines.length > 0) {
    paragraphs.push(`<p style="${pStyle}">&nbsp;</p>`);
    paragraphs.push(
      `<p style="${pStyle}">붙임&nbsp;&nbsp;${preserveDoubleSpacesHtml(doc.attachmentLines[0])}</p>`,
    );
    for (let i = 1; i < doc.attachmentLines.length; i += 1) {
      paragraphs.push(
        `<p style="${pStyle}">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;${preserveDoubleSpacesHtml(doc.attachmentLines[i])}</p>`,
      );
    }
  }

  return `<div style="font-family: ${DOC_FONT_FAMILY}; font-size: 12pt; line-height: 160%; color: #000000;">
${paragraphs.join('\n')}
</div>`;
}

/**
 * 서식 포함 복사 (브라우저 ClipboardItem 지원 시 text/html + text/plain 동시 기록)
 */
export async function copyRichDraftToClipboard(
  input: RenderedDraftInput,
): Promise<'rich' | 'plain'> {
  const plain = buildPlainTextDraft(input);
  const html = buildRichHtmlDraft(input);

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

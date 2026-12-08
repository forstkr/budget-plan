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
  settings: Pick<AppSettings, 'appendJeong' | 'budgetLabelStyle' | 'boldRequiredAmount'>;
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
  balance: bigint;
  isOverBudget: boolean;
}

function toBigInt(value: number | bigint): bigint {
  return typeof value === 'bigint' ? value : BigInt(Math.trunc(value));
}

/**
 * 기안문 본문 전용 구조 생성 (본문 첫 문장 + 1. 예 산 액 ~ 6. 예산과목)
 */
export function buildStructuredDraft(input: RenderedDraftInput): StructuredDraft {
  const budget = toBigInt(input.budgetAmount);
  const spent = toBigInt(input.spentAmount);
  const required = toBigInt(input.requiredAmount);
  const balance = budget - spent - required;
  const { appendJeong, budgetLabelStyle, boldRequiredAmount } = input.settings;

  const items: NumberedLine[] = [
    {
      number: 1,
      label: budgetLabelStyle,
      content: formatKoreanCurrency(budget, appendJeong),
      isBold: false,
    },
    {
      number: 2,
      label: '기지출액',
      content: formatKoreanCurrency(spent, appendJeong),
      isBold: false,
    },
    {
      number: 3,
      label: '소 요 액',
      content: formatKoreanCurrency(required, appendJeong),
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

  const trimmedIntro = input.introText.trim();
  const introLines = trimmedIntro
    ? input.introText
        .split('\n')
        .map((line) => line.trimEnd())
        .filter((line, idx, arr) => !(idx === arr.length - 1 && line === ''))
    : [];

  return {
    title: input.title?.trim() || '기안문',
    introLines,
    items,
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

/**
 * 서식 포함 HTML 생성 (돋움체 12pt 고정, 3번 소요액 볼드 유지)
 */
export function buildRichHtmlDraft(input: RenderedDraftInput): string {
  const doc = buildStructuredDraft(input);

  const introHtml =
    doc.introLines.length > 0
      ? `<p style="margin:0 0 12pt 0;">${doc.introLines.map(escapeHtml).join('<br/>')}</p>\n`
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

  return `<div style="font-family: ${DOC_FONT_FAMILY}; font-size: 12pt; line-height: 1.65; color: #000000;">
${introHtml}<div>
${itemsHtml}
</div>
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

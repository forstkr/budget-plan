import type { AppDataSnapshot, BudgetItem, ExpenseRecord } from '../types';
import { formatKoreanCurrency } from './koreanCurrency';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * 지출 내역을 Microsoft Excel 호환 UTF-8 BOM CSV로 다운로드
 */
export function exportExpensesToCsv(
  expenses: ExpenseRecord[],
  budgets: BudgetItem[],
  appendJeong: boolean,
): string {
  const budgetMap = new Map(budgets.map((b) => [b.id, b]));
  const headers = [
    '지출일자',
    '회계연도',
    '사업(예산)명',
    '예산과목',
    '지출건명(기안제목)',
    '지출금액(원)',
    '한글금액표기',
    '거래처',
    '결제수단',
    '상태',
    '내역',
    '비고',
  ];

  const rows = expenses.map((exp) => {
    const budget = budgetMap.get(exp.budgetId);
    return [
      exp.date,
      budget ? `${budget.fiscalYear}년` : '',
      budget ? budget.name : '(미지정)',
      budget ? budget.accountCode : '',
      exp.title,
      exp.amount,
      formatKoreanCurrency(exp.amount, appendJeong),
      exp.vendor,
      exp.paymentMethod,
      exp.status,
      exp.detailText,
      exp.memo,
    ].map(escapeCsvCell);
  });

  const csvBody = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join(
    '\r\n',
  );
  // Excel에서 한글 깨짐 방지를 위해 UTF-8 BOM 추가
  const blob = new Blob([`\uFEFF${csvBody}`], { type: 'text/csv;charset=utf-8;' });
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `예산사용내역_${dateTag}.csv`;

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

/**
 * 전체 데이터 JSON 백업 다운로드
 */
export function exportJsonBackup(snapshot: AppDataSnapshot): string {
  const json = JSON.stringify(snapshot, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `budget-plan-backup_${dateTag}.json`;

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

/**
 * JSON 백업 파일 검증 및 파싱
 */
export function parseJsonBackup(rawText: string): AppDataSnapshot {
  const parsed = JSON.parse(rawText) as Partial<AppDataSnapshot>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('올바른 JSON 백업 파일이 아닙니다.');
  }
  if (!Array.isArray(parsed.budgets) || !Array.isArray(parsed.expenses)) {
    throw new Error('예산(budgets) 또는 지출내역(expenses) 데이터가 누락되었습니다.');
  }

  return {
    version: typeof parsed.version === 'number' ? parsed.version : 1,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    budgets: parsed.budgets,
    expenses: parsed.expenses,
    customTemplates: Array.isArray(parsed.customTemplates) ? parsed.customTemplates : [],
    settings: {
      appendJeong: parsed.settings?.appendJeong ?? false,
      budgetLabelStyle: parsed.settings?.budgetLabelStyle ?? '예 산 액',
      boldRequiredAmount: parsed.settings?.boldRequiredAmount ?? true,
      selectedFiscalYear: parsed.settings?.selectedFiscalYear ?? new Date().getFullYear(),
      docFontFamily: parsed.settings?.docFontFamily ?? 'hamchorom',
    },
  };
}

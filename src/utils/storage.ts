import type { AppSettings, BudgetItem, DraftTemplate, ExpenseRecord } from '../types';

const STORAGE_KEY = 'budget-plan:v1';

export interface PersistedState {
  version: number;
  budgets: BudgetItem[];
  expenses: ExpenseRecord[];
  customTemplates: DraftTemplate[];
  settings: AppSettings;
}

export const DEFAULT_SETTINGS: AppSettings = {
  appendJeong: false,
  budgetLabelStyle: '예 산 액',
  boldRequiredAmount: true,
  selectedFiscalYear: new Date().getFullYear(),
};

export function loadPersistedState(): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || !Array.isArray(parsed.budgets) || !Array.isArray(parsed.expenses)) {
      return null;
    }
    const savedSettings = parsed.settings;
    return {
      version: parsed.version ?? 1,
      budgets: parsed.budgets,
      expenses: parsed.expenses,
      customTemplates: Array.isArray(parsed.customTemplates) ? parsed.customTemplates : [],
      settings: {
        appendJeong:
          typeof savedSettings?.appendJeong === 'boolean'
            ? savedSettings.appendJeong
            : DEFAULT_SETTINGS.appendJeong,
        budgetLabelStyle:
          savedSettings?.budgetLabelStyle === '사업예산' ||
          savedSettings?.budgetLabelStyle === '예 산 액'
            ? savedSettings.budgetLabelStyle
            : DEFAULT_SETTINGS.budgetLabelStyle,
        boldRequiredAmount:
          typeof savedSettings?.boldRequiredAmount === 'boolean'
            ? savedSettings.boldRequiredAmount
            : DEFAULT_SETTINGS.boldRequiredAmount,
        selectedFiscalYear:
          savedSettings?.selectedFiscalYear === 'all' ||
          typeof savedSettings?.selectedFiscalYear === 'number'
            ? savedSettings.selectedFiscalYear
            : DEFAULT_SETTINGS.selectedFiscalYear,
      },
    };
  } catch {
    return null;
  }
}

export function savePersistedState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage quota exceeded or restricted browsing mode
  }
}

export function clearPersistedState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

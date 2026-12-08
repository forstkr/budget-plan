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
  docFontFamily: 'hamchorom',
};

export function loadPersistedState(): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || !Array.isArray(parsed.budgets) || !Array.isArray(parsed.expenses)) {
      return null;
    }
    return {
      version: parsed.version ?? 1,
      budgets: parsed.budgets,
      expenses: parsed.expenses,
      customTemplates: Array.isArray(parsed.customTemplates) ? parsed.customTemplates : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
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

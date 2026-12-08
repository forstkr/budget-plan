import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackupModal } from './components/BackupModal';
import { BudgetModal } from './components/BudgetModal';
import { ConverterView } from './components/ConverterView';
import { DashboardView } from './components/DashboardView';
import { DraftView } from './components/DraftView';
import { ExpenseModal } from './components/ExpenseModal';
import { ExpensesView } from './components/ExpensesView';
import { Sidebar } from './components/Sidebar';
import { Toast } from './components/Toast';
import { BUILT_IN_TEMPLATES } from './data/defaultTemplates';
import { createSampleData } from './data/sampleData';
import type {
  ActiveTab,
  AppDataSnapshot,
  AppSettings,
  BudgetItem,
  DraftState,
  DraftTemplate,
  ExpenseRecord,
} from './types';
import { formatWithCommas } from './utils/koreanCurrency';
import {
  clearPersistedState,
  DEFAULT_SETTINGS,
  loadPersistedState,
  savePersistedState,
} from './utils/storage';

const CURRENT_YEAR = new Date().getFullYear();

function createInitialDraft(defaultBudget?: BudgetItem): DraftState {
  const tpl = BUILT_IN_TEMPLATES[0];
  return {
    templateId: tpl.id,
    budgetId: defaultBudget?.id ?? '',
    recipient: tpl.recipient,
    via: tpl.via,
    title: tpl.titleTemplate,
    introText: tpl.introText,
    manualBudgetAmount: defaultBudget ? formatWithCommas(defaultBudget.budgetAmount) : '6,600,000',
    manualSpentAmount: '1,976,340',
    requiredAmount: '2,735,000',
    detailLabel: tpl.detailLabel,
    detailContent: tpl.detailDefault,
    accountCode: defaultBudget?.accountCode ?? '',
    extraItems: [],
    attachments: [...tpl.attachments],
    vendor: '',
    expenseDate: new Date().toISOString().slice(0, 10),
    paymentMethod: '법인카드',
  };
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function App() {
  const initialState = useMemo(() => {
    const saved = loadPersistedState();
    if (saved) return saved;
    const sample = createSampleData();
    return {
      version: 1,
      budgets: sample.budgets,
      expenses: sample.expenses,
      customTemplates: [] as DraftTemplate[],
      settings: DEFAULT_SETTINGS,
    };
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [budgets, setBudgets] = useState<BudgetItem[]>(initialState.budgets);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(initialState.expenses);
  const [customTemplates, setCustomTemplates] = useState<DraftTemplate[]>(
    initialState.customTemplates,
  );
  const [settings, setSettings] = useState<AppSettings>(initialState.settings);
  const [draft, setDraft] = useState<DraftState>(() => createInitialDraft(initialState.budgets[0]));

  // Modals & Filters
  const [budgetModalState, setBudgetModalState] = useState<{
    open: boolean;
    editing: BudgetItem | null;
  }>({ open: false, editing: null });

  const [expenseModalState, setExpenseModalState] = useState<{
    open: boolean;
    editing: ExpenseRecord | null;
    defaultBudgetId?: string;
  }>({ open: false, editing: null });

  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [expenseBudgetFilter, setExpenseBudgetFilter] = useState('');

  // Toast
  const [toast, setToast] = useState<{ message: string; visible: boolean }>({
    message: '',
    visible: false,
  });
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToast({ message, visible: true });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 2600);
  }, []);

  // Persist to localStorage automatically
  useEffect(() => {
    savePersistedState({
      version: 1,
      budgets,
      expenses,
      customTemplates,
      settings,
    });
  }, [budgets, expenses, customTemplates, settings]);

  // Derived aggregates
  const spentByBudget = useMemo(() => {
    const map: Record<string, number> = {};
    for (const exp of expenses) {
      map[exp.budgetId] = (map[exp.budgetId] ?? 0) + exp.amount;
    }
    return map;
  }, [expenses]);

  const countByBudget = useMemo(() => {
    const map: Record<string, number> = {};
    for (const exp of expenses) {
      map[exp.budgetId] = (map[exp.budgetId] ?? 0) + 1;
    }
    return map;
  }, [expenses]);

  const availableYears = useMemo(() => {
    const set = new Set<number>([CURRENT_YEAR]);
    for (const b of budgets) set.add(b.fiscalYear);
    return Array.from(set).sort((a, b) => b - a);
  }, [budgets]);

  const visibleBudgets = useMemo(() => {
    if (settings.selectedFiscalYear === 'all') return budgets;
    return budgets.filter((b) => b.fiscalYear === settings.selectedFiscalYear);
  }, [budgets, settings.selectedFiscalYear]);

  const visibleTotalBudget = useMemo(
    () => visibleBudgets.reduce((sum, b) => sum + b.budgetAmount, 0),
    [visibleBudgets],
  );

  const visibleTotalSpent = useMemo(
    () => visibleBudgets.reduce((sum, b) => sum + (spentByBudget[b.id] ?? 0), 0),
    [visibleBudgets, spentByBudget],
  );

  const allTemplates = useMemo(
    () => [...BUILT_IN_TEMPLATES, ...customTemplates],
    [customTemplates],
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  // Budget CRUD
  const handleSaveBudget = (
    data: Omit<BudgetItem, 'id' | 'createdAt' | 'updatedAt'>,
    editingId?: string,
  ) => {
    const now = new Date().toISOString();
    if (editingId) {
      setBudgets((prev) =>
        prev.map((b) => (b.id === editingId ? { ...b, ...data, updatedAt: now } : b)),
      );
      // 연동된 기안문의 예산과목도 최신화
      setDraft((prev) =>
        prev.budgetId === editingId ? { ...prev, accountCode: data.accountCode } : prev,
      );
      notify(`'${data.name}' 예산 정보를 수정했습니다.`);
    } else {
      const created: BudgetItem = {
        ...data,
        id: createId('b'),
        createdAt: now,
        updatedAt: now,
      };
      setBudgets((prev) => [created, ...prev]);
      if (settings.selectedFiscalYear !== 'all' && settings.selectedFiscalYear !== data.fiscalYear) {
        updateSettings({ selectedFiscalYear: data.fiscalYear });
      }
      notify(`'${data.name}' 예산을 등록했습니다.`);
    }
    setBudgetModalState({ open: false, editing: null });
  };

  const handleDeleteBudget = (budget: BudgetItem) => {
    const linkedCount = countByBudget[budget.id] ?? 0;
    const msg =
      linkedCount > 0
        ? `'${budget.name}' 예산과 연결된 사용 내역 ${linkedCount}건이 함께 삭제됩니다. 계속할까요?`
        : `'${budget.name}' 예산을 삭제할까요?`;
    if (!window.confirm(msg)) return;

    setBudgets((prev) => prev.filter((b) => b.id !== budget.id));
    setExpenses((prev) => prev.filter((e) => e.budgetId !== budget.id));
    setDraft((prev) => (prev.budgetId === budget.id ? { ...prev, budgetId: '' } : prev));
    if (expenseBudgetFilter === budget.id) setExpenseBudgetFilter('');
    notify(`'${budget.name}' 예산을 삭제했습니다.`);
  };

  // Expense CRUD
  const handleSaveExpense = (
    data: Omit<ExpenseRecord, 'id' | 'createdAt'>,
    editingId?: string,
  ) => {
    if (editingId) {
      setExpenses((prev) =>
        prev.map((e) => (e.id === editingId ? { ...e, ...data } : e)),
      );
      notify(`'${data.title}' 지출 내역을 수정했습니다.`);
    } else {
      const created: ExpenseRecord = {
        ...data,
        id: createId('e'),
        createdAt: new Date().toISOString(),
      };
      setExpenses((prev) => [created, ...prev]);
      notify(`지출 내역 반영 완료 (${formatWithCommas(data.amount)}원 누적)`);
    }
    setExpenseModalState({ open: false, editing: null });
  };

  const handleDeleteExpense = (exp: ExpenseRecord) => {
    if (!window.confirm(`'${exp.title}' (${formatWithCommas(exp.amount)}원) 내역을 삭제할까요?`)) {
      return;
    }
    setExpenses((prev) => prev.filter((e) => e.id !== exp.id));
    notify('지출 내역을 삭제했습니다.');
  };

  // Cross-tab workflow helpers
  const handleOpenDraftForBudget = (budget: BudgetItem) => {
    setDraft((prev) => ({
      ...prev,
      budgetId: budget.id,
      accountCode: budget.accountCode,
      manualBudgetAmount: formatWithCommas(budget.budgetAmount),
      manualSpentAmount: formatWithCommas(spentByBudget[budget.id] ?? 0),
    }));
    setActiveTab('draft');
    notify(`'${budget.name}' 예산을 기안문에 연동했습니다.`);
  };

  const handleOpenExpenseInDraft = (exp: ExpenseRecord) => {
    const budget = budgets.find((b) => b.id === exp.budgetId);
    // 해당 지출 이전 시점 기준의 기지출액으로 보기 편하게 직접 입력 모드로도 전환 가능하도록 연동
    setDraft((prev) => ({
      ...prev,
      budgetId: budget?.id ?? '',
      title: exp.title,
      requiredAmount: formatWithCommas(exp.amount),
      detailContent: exp.detailText || '붙임 참조',
      accountCode: budget?.accountCode ?? prev.accountCode,
      attachments: exp.attachments.length > 0 ? [...exp.attachments] : ['견적서 1부.'],
      vendor: exp.vendor,
      expenseDate: exp.date,
      paymentMethod: exp.paymentMethod,
    }));
    setActiveTab('draft');
    notify(`'${exp.title}' 내역을 기안문 편집기로 불러왔습니다.`);
  };

  const handleSaveCustomTemplate = (tpl: Omit<DraftTemplate, 'id' | 'isBuiltIn'>) => {
    const created: DraftTemplate = {
      ...tpl,
      id: createId('tpl'),
      isBuiltIn: false,
    };
    setCustomTemplates((prev) => [...prev, created]);
    setDraft((prev) => ({ ...prev, templateId: created.id }));
    notify(`'${created.name}' 커스텀 템플릿을 저장했습니다.`);
  };

  const handleDeleteCustomTemplate = (templateId: string) => {
    setCustomTemplates((prev) => prev.filter((t) => t.id !== templateId));
    notify('커스텀 템플릿을 삭제했습니다.');
  };

  const handleRestoreBackup = (snapshot: AppDataSnapshot) => {
    setBudgets(snapshot.budgets);
    setExpenses(snapshot.expenses);
    setCustomTemplates(snapshot.customTemplates);
    setSettings(snapshot.settings);
    setDraft(createInitialDraft(snapshot.budgets[0]));
  };

  const handleLoadSampleData = () => {
    const sample = createSampleData();
    setBudgets(sample.budgets);
    setExpenses(sample.expenses);
    setDraft(createInitialDraft(sample.budgets[0]));
    notify('예시 예산·지출 데이터를 불러왔습니다.');
  };

  const handleResetAll = () => {
    clearPersistedState();
    setBudgets([]);
    setExpenses([]);
    setCustomTemplates([]);
    setSettings(DEFAULT_SETTINGS);
    setDraft(createInitialDraft(undefined));
    notify('모든 데이터를 초기화했습니다.');
  };

  const fiscalYearLabel =
    settings.selectedFiscalYear === 'all' ? '전체 연도' : `${settings.selectedFiscalYear}년`;

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenBackup={() => setBackupModalOpen(true)}
        budgetCount={visibleBudgets.length}
        expenseCount={expenses.length}
        totalBudget={visibleTotalBudget}
        totalSpent={visibleTotalSpent}
        fiscalYearLabel={fiscalYearLabel}
      />

      <main className="main-area">
        {activeTab === 'dashboard' && (
          <DashboardView
            budgets={visibleBudgets}
            expenses={expenses}
            spentByBudget={spentByBudget}
            countByBudget={countByBudget}
            selectedFiscalYear={settings.selectedFiscalYear}
            availableYears={availableYears}
            appendJeong={settings.appendJeong}
            onChangeFiscalYear={(year) => updateSettings({ selectedFiscalYear: year })}
            onAddBudget={() => setBudgetModalState({ open: true, editing: null })}
            onEditBudget={(budget) => setBudgetModalState({ open: true, editing: budget })}
            onDeleteBudget={handleDeleteBudget}
            onOpenDraftForBudget={handleOpenDraftForBudget}
            onAddExpenseForBudget={(budget) =>
              setExpenseModalState({ open: true, editing: null, defaultBudgetId: budget.id })
            }
            onViewExpensesForBudget={(budgetId) => {
              setExpenseBudgetFilter(budgetId);
              setActiveTab('expenses');
            }}
          />
        )}

        {activeTab === 'draft' && (
          <DraftView
            draft={draft}
            budgets={budgets}
            spentByBudget={spentByBudget}
            templates={allTemplates}
            settings={settings}
            onChangeDraft={setDraft}
            onUpdateSettings={updateSettings}
            onSaveCustomTemplate={handleSaveCustomTemplate}
            onDeleteCustomTemplate={handleDeleteCustomTemplate}
            onCommitExpense={(exp) => handleSaveExpense(exp)}
            onNotify={notify}
          />
        )}

        {activeTab === 'expenses' && (
          <ExpensesView
            budgets={budgets}
            expenses={expenses}
            initialBudgetFilter={expenseBudgetFilter}
            appendJeong={settings.appendJeong}
            onChangeBudgetFilter={setExpenseBudgetFilter}
            onAddExpense={(defaultBudgetId) =>
              setExpenseModalState({ open: true, editing: null, defaultBudgetId })
            }
            onEditExpense={(exp) => setExpenseModalState({ open: true, editing: exp })}
            onDeleteExpense={handleDeleteExpense}
            onOpenExpenseInDraft={handleOpenExpenseInDraft}
            onNotify={notify}
          />
        )}

        {activeTab === 'converter' && (
          <ConverterView
            budgets={budgets}
            spentByBudget={spentByBudget}
            settings={settings}
            onUpdateSettings={updateSettings}
            onSendToDraft={({ budgetId, manualBudgetAmount, manualSpentAmount, requiredAmount }) => {
              const found = budgets.find((b) => b.id === budgetId);
              setDraft((prev) => ({
                ...prev,
                budgetId,
                manualBudgetAmount,
                manualSpentAmount,
                requiredAmount,
                accountCode: found ? found.accountCode : prev.accountCode,
              }));
              setActiveTab('draft');
              notify('입력한 금액을 기안문 작성 화면으로 전달했습니다.');
            }}
            onNotify={notify}
          />
        )}
      </main>

      {budgetModalState.open && (
        <BudgetModal
          editingBudget={budgetModalState.editing}
          defaultFiscalYear={
            settings.selectedFiscalYear === 'all'
              ? CURRENT_YEAR
              : settings.selectedFiscalYear
          }
          appendJeong={settings.appendJeong}
          onClose={() => setBudgetModalState({ open: false, editing: null })}
          onSave={handleSaveBudget}
        />
      )}

      {expenseModalState.open && (
        <ExpenseModal
          budgets={budgets}
          spentByBudget={spentByBudget}
          editingExpense={expenseModalState.editing}
          defaultBudgetId={expenseModalState.defaultBudgetId}
          appendJeong={settings.appendJeong}
          onClose={() => setExpenseModalState({ open: false, editing: null })}
          onSave={handleSaveExpense}
        />
      )}

      {backupModalOpen && (
        <BackupModal
          budgets={budgets}
          expenses={expenses}
          customTemplates={customTemplates}
          settings={settings}
          onUpdateSettings={updateSettings}
          onRestoreBackup={handleRestoreBackup}
          onLoadSampleData={handleLoadSampleData}
          onResetAll={handleResetAll}
          onNotify={notify}
          onClose={() => setBackupModalOpen(false)}
        />
      )}

      <Toast message={toast.message} visible={toast.visible} />
    </div>
  );
}

export default App;

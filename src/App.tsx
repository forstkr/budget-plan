import { LayerProvider } from '@astryxdesign/core/Layer';
import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { Theme } from '@astryxdesign/core/theme';
import { useToast } from '@astryxdesign/core/Toast';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { defaultThemeSlug, themes } from './astryx-themes';
import { BackupModal } from './components/BackupModal';
import { BudgetModal } from './components/BudgetModal';
import { BudgetWorkspace } from './components/BudgetWorkspace';
import { DraftView } from './components/DraftView';
import { TopNav } from './components/TopNav';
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
    title: tpl.titleTemplate,
    introText: tpl.introText,
    manualBudgetAmount: defaultBudget ? formatWithCommas(defaultBudget.budgetAmount) : '6,600,000',
    manualSpentAmount: '1,976,340',
    requiredAmount: '2,735,000',
    detailLabel: tpl.detailLabel,
    detailContent: tpl.detailDefault,
    accountCode: defaultBudget?.accountCode ?? '',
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

interface AppContentProps {
  colorMode: 'light' | 'dark';
  onToggleColorMode: () => void;
}

function AppContent({ colorMode, onToggleColorMode }: AppContentProps) {
  const showToast = useToast();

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

  const [activeTab, setActiveTab] = useState<ActiveTab>('budget');
  const [budgets, setBudgets] = useState<BudgetItem[]>(initialState.budgets);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(initialState.expenses);
  const [customTemplates, setCustomTemplates] = useState<DraftTemplate[]>(
    initialState.customTemplates,
  );
  const [settings, setSettings] = useState<AppSettings>(initialState.settings);
  const [selectedBudgetId, setSelectedBudgetId] = useState<string>(
    initialState.budgets[0]?.id ?? '',
  );
  const [draft, setDraft] = useState<DraftState>(() => createInitialDraft(initialState.budgets[0]));

  const [budgetModalState, setBudgetModalState] = useState<{
    open: boolean;
    editing: BudgetItem | null;
  }>({ open: false, editing: null });
  const [backupModalOpen, setBackupModalOpen] = useState(false);

  const notify = useCallback(
    (message: string) => {
      showToast({
        body: message,
        autoHideDuration: 2600,
        uniqueID: 'budget-plan-toast',
        collisionBehavior: 'overwrite',
      });
    },
    [showToast],
  );

  useEffect(() => {
    savePersistedState({
      version: 1,
      budgets,
      expenses,
      customTemplates,
      settings,
    });
  }, [budgets, expenses, customTemplates, settings]);

  const spentByBudget = useMemo(() => {
    const map: Record<string, number> = {};
    for (const exp of expenses) {
      map[exp.budgetId] = (map[exp.budgetId] ?? 0) + exp.amount;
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

  const allTemplates = useMemo(
    () => [...BUILT_IN_TEMPLATES, ...customTemplates],
    [customTemplates],
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSaveBudget = (
    data: Omit<BudgetItem, 'id' | 'createdAt' | 'updatedAt'>,
    editingId?: string,
  ) => {
    const now = new Date().toISOString();
    if (editingId) {
      setBudgets((prev) =>
        prev.map((b) => (b.id === editingId ? { ...b, ...data, updatedAt: now } : b)),
      );
      setDraft((prev) =>
        prev.budgetId === editingId ? { ...prev, accountCode: data.accountCode } : prev,
      );
      notify(`'${data.name}' 예산을 수정했습니다.`);
    } else {
      const created: BudgetItem = {
        ...data,
        id: createId('b'),
        createdAt: now,
        updatedAt: now,
      };
      setBudgets((prev) => [created, ...prev]);
      setSelectedBudgetId(created.id);
      if (settings.selectedFiscalYear !== 'all' && settings.selectedFiscalYear !== data.fiscalYear) {
        updateSettings({ selectedFiscalYear: data.fiscalYear });
      }
      notify(`'${data.name}' 예산을 추가했습니다.`);
    }
    setBudgetModalState({ open: false, editing: null });
  };

  const handleDeleteBudget = (budget: BudgetItem) => {
    if (!window.confirm(`'${budget.name}' 예산과 연결된 사용 내역을 삭제할까요?`)) return;
    const remaining = budgets.filter((b) => b.id !== budget.id);
    setBudgets(remaining);
    setExpenses((prev) => prev.filter((e) => e.budgetId !== budget.id));
    if (selectedBudgetId === budget.id) {
      setSelectedBudgetId(remaining[0]?.id ?? '');
    }
    setDraft((prev) => (prev.budgetId === budget.id ? { ...prev, budgetId: '' } : prev));
    notify(`'${budget.name}' 예산을 삭제했습니다.`);
  };

  const handleAddExpense = (data: Omit<ExpenseRecord, 'id' | 'createdAt'>) => {
    const created: ExpenseRecord = {
      ...data,
      id: createId('e'),
      createdAt: new Date().toISOString(),
    };
    setExpenses((prev) => [created, ...prev]);
    notify(`${formatWithCommas(data.amount)}원을 사용 내역에 반영했습니다.`);
  };

  const handleDeleteExpense = (exp: ExpenseRecord) => {
    if (!window.confirm(`'${exp.title}' (${formatWithCommas(exp.amount)}원) 내역을 삭제할까요?`)) {
      return;
    }
    setExpenses((prev) => prev.filter((e) => e.id !== exp.id));
    notify('사용 내역을 삭제했습니다.');
  };

  const handleOpenDraftForBudget = (budget: BudgetItem) => {
    setSelectedBudgetId(budget.id);
    setDraft((prev) => ({
      ...prev,
      budgetId: budget.id,
      accountCode: budget.accountCode,
      manualBudgetAmount: formatWithCommas(budget.budgetAmount),
      manualSpentAmount: formatWithCommas(spentByBudget[budget.id] ?? 0),
    }));
    setActiveTab('draft');
  };

  const handleOpenExpenseInDraft = (exp: ExpenseRecord) => {
    const budget = budgets.find((b) => b.id === exp.budgetId);
    setDraft((prev) => ({
      ...prev,
      budgetId: budget?.id ?? '',
      title: exp.title,
      requiredAmount: formatWithCommas(exp.amount),
      detailContent: exp.detailText || '붙임 참조',
      accountCode: budget?.accountCode ?? prev.accountCode,
    }));
    setActiveTab('draft');
    notify('선택한 내역을 기안문으로 불러왔습니다.');
  };

  const handleSaveCustomTemplate = (tpl: Omit<DraftTemplate, 'id' | 'isBuiltIn'>) => {
    const created: DraftTemplate = {
      ...tpl,
      id: createId('tpl'),
      isBuiltIn: false,
    };
    setCustomTemplates((prev) => [...prev, created]);
    setDraft((prev) => ({ ...prev, templateId: created.id }));
    notify(`'${created.name}' 문구를 리스트박스에 저장했습니다.`);
  };

  const handleDeleteCustomTemplate = (templateId: string) => {
    setCustomTemplates((prev) => prev.filter((t) => t.id !== templateId));
    setDraft((prev) => (prev.templateId === templateId ? { ...prev, templateId: '' } : prev));
    notify('저장된 문구를 삭제했습니다.');
  };

  const handleRestoreBackup = (snapshot: AppDataSnapshot) => {
    setBudgets(snapshot.budgets);
    setExpenses(snapshot.expenses);
    setCustomTemplates(snapshot.customTemplates);
    setSettings(snapshot.settings);
    setSelectedBudgetId(snapshot.budgets[0]?.id ?? '');
    setDraft(createInitialDraft(snapshot.budgets[0]));
  };

  const handleLoadSampleData = () => {
    const sample = createSampleData();
    setBudgets(sample.budgets);
    setExpenses(sample.expenses);
    setSelectedBudgetId(sample.budgets[0]?.id ?? '');
    setDraft(createInitialDraft(sample.budgets[0]));
    notify('예시 데이터를 불러왔습니다.');
  };

  const handleResetAll = () => {
    clearPersistedState();
    setBudgets([]);
    setExpenses([]);
    setCustomTemplates([]);
    setSettings(DEFAULT_SETTINGS);
    setSelectedBudgetId('');
    setDraft(createInitialDraft(undefined));
    notify('모든 데이터를 초기화했습니다.');
  };

  return (
    <>
      <Layout
        height="auto"
        contentWidth={1080}
        header={
          <LayoutHeader hasDivider padding={0}>
            <TopNav
              activeTab={activeTab}
              colorMode={colorMode}
              onSelectTab={setActiveTab}
              onToggleColorMode={onToggleColorMode}
              onOpenBackup={() => setBackupModalOpen(true)}
            />
          </LayoutHeader>
        }
        content={
          <LayoutContent isScrollable={false} padding={5}>
            {activeTab === 'budget' && (
              <BudgetWorkspace
                budgets={visibleBudgets}
                expenses={expenses}
                selectedBudgetId={selectedBudgetId}
                selectedFiscalYear={settings.selectedFiscalYear}
                availableYears={availableYears}
                onSelectBudget={setSelectedBudgetId}
                onChangeFiscalYear={(year) => updateSettings({ selectedFiscalYear: year })}
                onAddBudget={() => setBudgetModalState({ open: true, editing: null })}
                onEditBudget={(b) => setBudgetModalState({ open: true, editing: b })}
                onDeleteBudget={handleDeleteBudget}
                onAddExpense={handleAddExpense}
                onDeleteExpense={handleDeleteExpense}
                onOpenDraftForBudget={handleOpenDraftForBudget}
                onOpenExpenseInDraft={handleOpenExpenseInDraft}
                onNotify={notify}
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
                onCommitExpense={handleAddExpense}
                onNotify={notify}
              />
            )}
          </LayoutContent>
        }
      />

      {budgetModalState.open && (
        <BudgetModal
          isOpen={budgetModalState.open}
          editingBudget={budgetModalState.editing}
          defaultFiscalYear={
            settings.selectedFiscalYear === 'all' ? CURRENT_YEAR : settings.selectedFiscalYear
          }
          onClose={() => setBudgetModalState({ open: false, editing: null })}
          onSave={handleSaveBudget}
        />
      )}

      <BackupModal
        isOpen={backupModalOpen}
        budgets={budgets}
        expenses={expenses}
        customTemplates={customTemplates}
        settings={settings}
        onRestoreBackup={handleRestoreBackup}
        onLoadSampleData={handleLoadSampleData}
        onResetAll={handleResetAll}
        onNotify={notify}
        onClose={() => setBackupModalOpen(false)}
      />
    </>
  );
}

export function App() {
  const [colorMode, setColorMode] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    document.documentElement.dataset.theme = colorMode;
    document.documentElement.style.colorScheme = colorMode;
  }, [colorMode]);

  return (
    <Theme theme={themes[defaultThemeSlug]} mode={colorMode}>
      <LayerProvider>
        <div className="app-theme-root">
          <AppContent
            colorMode={colorMode}
            onToggleColorMode={() => setColorMode((prev) => (prev === 'light' ? 'dark' : 'light'))}
          />
        </div>
      </LayerProvider>
    </Theme>
  );
}

export default App;

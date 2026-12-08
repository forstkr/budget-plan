import { Download, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import type { BudgetItem, ExpenseRecord } from '../types';
import { exportExpensesToCsv } from '../utils/csvExport';
import {
  formatKoreanCurrency,
  formatWithCommas,
  parseAmountOrNull,
  sanitizeNumericInput,
} from '../utils/koreanCurrency';

interface BudgetWorkspaceProps {
  budgets: BudgetItem[];
  expenses: ExpenseRecord[];
  selectedBudgetId: string;
  selectedFiscalYear: number | 'all';
  availableYears: number[];
  appendJeong: boolean;
  onSelectBudget: (id: string) => void;
  onChangeFiscalYear: (year: number | 'all') => void;
  onAddBudget: () => void;
  onEditBudget: (budget: BudgetItem) => void;
  onDeleteBudget: (budget: BudgetItem) => void;
  onAddExpense: (expense: Omit<ExpenseRecord, 'id' | 'createdAt'>) => void;
  onDeleteExpense: (expense: ExpenseRecord) => void;
  onOpenDraftForBudget: (budget: BudgetItem) => void;
  onOpenExpenseInDraft: (expense: ExpenseRecord) => void;
  onNotify: (msg: string) => void;
}

export function BudgetWorkspace({
  budgets,
  expenses,
  selectedBudgetId,
  selectedFiscalYear,
  availableYears,
  appendJeong,
  onSelectBudget,
  onChangeFiscalYear,
  onAddBudget,
  onEditBudget,
  onDeleteBudget,
  onAddExpense,
  onDeleteExpense,
  onOpenDraftForBudget,
  onOpenExpenseInDraft,
  onNotify,
}: BudgetWorkspaceProps) {
  const [showExpForm, setShowExpForm] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));

  const currentBudget = useMemo(
    () => budgets.find((b) => b.id === selectedBudgetId) ?? budgets[0] ?? null,
    [budgets, selectedBudgetId],
  );

  const currentExpenses = useMemo(() => {
    if (!currentBudget) return [];
    return expenses
      .filter((e) => e.budgetId === currentBudget.id)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt.localeCompare(a.createdAt)));
  }, [expenses, currentBudget]);

  const spent = useMemo(
    () => currentExpenses.reduce((sum, e) => sum + e.amount, 0),
    [currentExpenses],
  );

  const balance = currentBudget ? currentBudget.budgetAmount - spent : 0;
  const rate =
    currentBudget && currentBudget.budgetAmount > 0
      ? (spent / currentBudget.budgetAmount) * 100
      : 0;
  const clampedRate = Math.min(Math.max(rate, 0), 100);
  const fillClass = rate > 100 ? 'danger' : rate >= 80 ? 'warn' : '';

  const handleSubmitExpense = (e: FormEvent) => {
    e.preventDefault();
    if (!currentBudget || !expTitle.trim()) return;
    const amount = parseAmountOrNull(expAmount) ?? 0;
    if (amount <= 0) {
      onNotify('0원보다 큰 금액을 입력해 주세요.');
      return;
    }

    onAddExpense({
      budgetId: currentBudget.id,
      date: expDate,
      title: expTitle.trim(),
      amount,
      vendor: '',
      paymentMethod: '법인카드',
      status: '완료',
      detailText: '붙임 참조',
      attachments: ['견적서 1부.'],
      memo: '',
    });

    setExpTitle('');
    setExpAmount('');
    setShowExpForm(false);
  };

  const handleExportCsv = () => {
    const filename = exportExpensesToCsv(currentExpenses, budgets, appendJeong);
    onNotify(`엑셀(CSV) 저장 완료: ${filename}`);
  };

  return (
    <div className="page-wrap stack-lg">
      {/* Top: Budget Selector Pills */}
      <div className="section-head">
        <div className="pill-row">
          {budgets.map((b) => (
            <button
              key={b.id}
              type="button"
              className={`pill ${currentBudget?.id === b.id ? 'active' : ''}`}
              onClick={() => onSelectBudget(b.id)}
            >
              {b.name}
            </button>
          ))}
          <button
            type="button"
            id="btn-add-budget"
            className="pill pill-dashed"
            onClick={onAddBudget}
          >
            <Plus size={17} />
            <span>예산 추가</span>
          </button>
        </div>

        {availableYears.length > 1 && (
          <select
            className="select"
            style={{ width: 'auto', minWidth: 130 }}
            value={selectedFiscalYear}
            onChange={(e) => {
              const v = e.target.value;
              onChangeFiscalYear(v === 'all' ? 'all' : Number(v));
            }}
            aria-label="회계연도 선택"
          >
            <option value="all">전체 연도</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}년
              </option>
            ))}
          </select>
        )}
      </div>

      {!currentBudget ? (
        <section className="card empty-box">
          <h3>등록된 예산이 없습니다</h3>
          <p style={{ marginBottom: 20 }}>
            사업예산을 하나 등록하면 잔액 계산과 기안문 작성이 자동으로 연결됩니다.
          </p>
          <button type="button" className="btn btn-primary" onClick={onAddBudget}>
            <Plus size={18} />
            <span>첫 예산 등록하기</span>
          </button>
        </section>
      ) : (
        <>
          {/* Budget Summary Card */}
          <section className="card">
            <div className="hero-header">
              <div style={{ minWidth: 0 }}>
                <h1 className="hero-title">{currentBudget.name}</h1>
                {currentBudget.accountCode && (
                  <p className="hero-sub">{currentBudget.accountCode}</p>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onOpenDraftForBudget(currentBudget)}
                >
                  <FileText size={18} />
                  <span>기안문 쓰기</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => onEditBudget(currentBudget)}
                >
                  <Pencil size={16} />
                  <span>수정</span>
                </button>
                <button
                  type="button"
                  className="btn btn-danger-text"
                  onClick={() => onDeleteBudget(currentBudget)}
                >
                  <Trash2 size={16} />
                  <span>삭제</span>
                </button>
              </div>
            </div>

            <div className="hero-metrics">
              <div>
                <div className="metric-label">예산액</div>
                <div className="metric-value num">{formatWithCommas(currentBudget.budgetAmount)}원</div>
                <div className="metric-kor">{formatKoreanCurrency(currentBudget.budgetAmount, appendJeong)}</div>
              </div>
              <div>
                <div className="metric-label">기지출액 ({currentExpenses.length}건)</div>
                <div className="metric-value num">{formatWithCommas(spent)}원</div>
                <div className="metric-kor">{formatKoreanCurrency(spent, appendJeong)}</div>
              </div>
              <div>
                <div className="metric-label">남은 잔액</div>
                <div className={`metric-value num ${balance < 0 ? 'danger' : 'success'}`}>
                  {formatWithCommas(balance)}원
                </div>
                <div className="metric-kor">{formatKoreanCurrency(balance, appendJeong)}</div>
              </div>
            </div>

            <div>
              <div className="progress-row">
                <span>집행률</span>
                <strong className="num" style={{ color: 'var(--ink-primary)' }}>
                  {rate.toFixed(1)}%
                </strong>
              </div>
              <div className="progress-track">
                <div className={`progress-fill ${fillClass}`} style={{ width: `${clampedRate}%` }} />
              </div>
            </div>
          </section>

          {/* Simple Expense List */}
          <section className="card">
            <div className="section-head">
              <h2 className="card-title">사용 내역</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {currentExpenses.length > 0 && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={handleExportCsv}>
                    <Download size={16} />
                    <span>엑셀(CSV)</span>
                  </button>
                )}
                <button
                  type="button"
                  id="btn-toggle-exp"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowExpForm((v) => !v)}
                >
                  <Plus size={16} />
                  <span>지출 추가</span>
                </button>
              </div>
            </div>

            {showExpForm && (
              <form className="inline-exp-form" onSubmit={handleSubmitExpense}>
                <input
                  type="text"
                  className="input"
                  placeholder="지출 내용 (예: PC 유지보수 부품 구입)"
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  required
                  autoFocus
                />
                <div className="money-wrap">
                  <input
                    type="text"
                    inputMode="numeric"
                    className="input input-money"
                    style={{ fontSize: '1.1rem', padding: '11px 36px 11px 12px' }}
                    placeholder="금액"
                    value={expAmount}
                    onChange={(e) => {
                      const clean = sanitizeNumericInput(e.target.value);
                      setExpAmount(clean ? formatWithCommas(clean) : '');
                    }}
                    required
                  />
                  <span className="money-unit">원</span>
                </div>
                <input
                  type="date"
                  className="input"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  required
                />
                <button type="submit" className="btn btn-primary">
                  저장
                </button>
              </form>
            )}

            <div className="expense-list">
              {currentExpenses.length === 0 ? (
                <div className="empty-box" style={{ padding: '32px 12px' }}>
                  <p style={{ margin: 0 }}>아직 등록된 사용 내역이 없습니다.</p>
                </div>
              ) : (
                currentExpenses.map((exp) => (
                  <div key={exp.id} className="expense-row">
                    <div className="expense-main">
                      <div className="expense-title">{exp.title}</div>
                      <div className="expense-meta num">{exp.date}</div>
                    </div>

                    <div className="expense-right">
                      <span className="expense-amount num">{formatWithCommas(exp.amount)}원</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onOpenExpenseInDraft(exp)}
                      >
                        기안문
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-text btn-sm"
                        onClick={() => onDeleteExpense(exp)}
                      >
                        삭제
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

import {
  AlertTriangle,
  FilePlus2,
  FolderPlus,
  Pencil,
  Plus,
  ReceiptText,
  Trash2,
} from 'lucide-react';
import type { BudgetItem, ExpenseRecord } from '../types';
import { formatKoreanCurrency, formatWithCommas } from '../utils/koreanCurrency';

interface DashboardViewProps {
  budgets: BudgetItem[];
  expenses: ExpenseRecord[];
  spentByBudget: Record<string, number>;
  countByBudget: Record<string, number>;
  selectedFiscalYear: number | 'all';
  availableYears: number[];
  appendJeong: boolean;
  onChangeFiscalYear: (year: number | 'all') => void;
  onAddBudget: () => void;
  onEditBudget: (budget: BudgetItem) => void;
  onDeleteBudget: (budget: BudgetItem) => void;
  onOpenDraftForBudget: (budget: BudgetItem) => void;
  onAddExpenseForBudget: (budget: BudgetItem) => void;
  onViewExpensesForBudget: (budgetId: string) => void;
}

export function DashboardView({
  budgets,
  spentByBudget,
  countByBudget,
  selectedFiscalYear,
  availableYears,
  appendJeong,
  onChangeFiscalYear,
  onAddBudget,
  onEditBudget,
  onDeleteBudget,
  onOpenDraftForBudget,
  onAddExpenseForBudget,
  onViewExpensesForBudget,
}: DashboardViewProps) {
  const totalBudget = budgets.reduce((acc, b) => acc + b.budgetAmount, 0);
  const totalSpent = budgets.reduce((acc, b) => acc + (spentByBudget[b.id] ?? 0), 0);
  const totalBalance = totalBudget - totalSpent;
  const executionRate = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
  const alertCount = budgets.filter((b) => {
    const spent = spentByBudget[b.id] ?? 0;
    return b.budgetAmount > 0 && spent / b.budgetAmount >= 0.8;
  }).length;

  return (
    <>
      <header className="page-header">
        <div className="page-title-group">
          <h1>예산 관리 · 대시보드</h1>
          <p>사업별 예산과목과 집행률·지출잔액을 한눈에 관리하고 바로 기안문을 작성합니다.</p>
        </div>

        <div className="header-actions">
          <select
            id="fiscal-year-select"
            className="select"
            style={{ width: 'auto', minWidth: 120 }}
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
                {y} 회계연도
              </option>
            ))}
          </select>

          <button type="button" id="btn-add-budget" className="btn btn-primary" onClick={onAddBudget}>
            <Plus size={16} />
            <span>예산 등록</span>
          </button>
        </div>
      </header>

      <div className="page-body">
        <section className="kpi-grid" aria-label="예산 요약 지표">
          <div className="kpi-card">
            <div className="kpi-label">
              <span>총 사업예산</span>
              <span className="tag">{budgets.length}개 항목</span>
            </div>
            <div className="kpi-value num">{formatWithCommas(totalBudget)}원</div>
            <div className="kpi-sub">{formatKoreanCurrency(totalBudget, appendJeong)}</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">
              <span>총 기지출액</span>
              <span className={`tag ${executionRate > 100 ? 'tag-danger' : executionRate >= 80 ? 'tag-warning' : 'tag-accent'}`}>
                집행률 {executionRate.toFixed(1)}%
              </span>
            </div>
            <div className="kpi-value accent num">{formatWithCommas(totalSpent)}원</div>
            <div className="kpi-sub">{formatKoreanCurrency(totalSpent, appendJeong)}</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">
              <span>총 지출잔액</span>
              <span className={`tag ${totalBalance < 0 ? 'tag-danger' : 'tag-success'}`}>
                {totalBalance < 0 ? '예산 초과' : `잔여 ${(100 - Math.min(executionRate, 100)).toFixed(1)}%`}
              </span>
            </div>
            <div className={`kpi-value num ${totalBalance < 0 ? 'danger' : 'success'}`}>
              {formatWithCommas(totalBalance)}원
            </div>
            <div className="kpi-sub">{formatKoreanCurrency(totalBalance, appendJeong)}</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">
              <span>집행 주의 · 초과</span>
              {alertCount > 0 && <AlertTriangle size={15} color="#d97706" />}
            </div>
            <div className={`kpi-value num ${alertCount > 0 ? 'danger' : ''}`}>
              {alertCount}건
            </div>
            <div className="kpi-sub">집행률 80% 이상 또는 초과 예산 항목</div>
          </div>
        </section>

        {budgets.length === 0 ? (
          <div className="card empty-state">
            <FolderPlus size={36} strokeWidth={1.6} />
            <h3>등록된 예산 항목이 없습니다</h3>
            <p>
              사업예산과 예산과목을 등록해두면 지출 내역 집계와 기안문 자동 작성까지 한 번에 연결됩니다.
            </p>
            <button type="button" className="btn btn-primary" onClick={onAddBudget}>
              <Plus size={16} />
              <span>첫 예산 등록하기</span>
            </button>
          </div>
        ) : (
          <section className="budget-grid" aria-label="등록된 예산 항목 목록">
            {budgets.map((budget) => {
              const spent = spentByBudget[budget.id] ?? 0;
              const balance = budget.budgetAmount - spent;
              const rate = budget.budgetAmount > 0 ? (spent / budget.budgetAmount) * 100 : 0;
              const clampedRate = Math.min(Math.max(rate, 0), 100);
              const expCount = countByBudget[budget.id] ?? 0;
              const statusClass = rate > 100 ? 'danger' : rate >= 80 ? 'warn' : '';

              return (
                <article key={budget.id} className="budget-card">
                  <div className="budget-card-top">
                    <div style={{ minWidth: 0 }}>
                      <div className="budget-meta-row">
                        <span className="tag tag-accent num">{budget.fiscalYear}년</span>
                        {budget.department && <span className="tag">{budget.department}</span>}
                        <span className="tag num">집행 {expCount}건</span>
                        {balance < 0 && <span className="tag tag-danger">예산 초과</span>}
                      </div>
                      <h2 className="budget-name">{budget.name}</h2>
                    </div>

                    <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        title="예산 수정"
                        aria-label={`${budget.name} 수정`}
                        onClick={() => onEditBudget(budget)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-icon"
                        title="예산 삭제"
                        aria-label={`${budget.name} 삭제`}
                        onClick={() => onDeleteBudget(budget)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {budget.accountCode && (
                    <div className="budget-account" title="예산과목">
                      {budget.accountCode}
                    </div>
                  )}

                  <div className="budget-figures">
                    <div className="figure-cell">
                      <span className="figure-label">예산액</span>
                      <span className="figure-val num">{formatWithCommas(budget.budgetAmount)}원</span>
                    </div>
                    <div className="figure-cell">
                      <span className="figure-label">기지출액</span>
                      <span className="figure-val num">{formatWithCommas(spent)}원</span>
                    </div>
                    <div className="figure-cell">
                      <span className="figure-label">지출잔액</span>
                      <span className={`figure-val num ${balance < 0 ? 'danger' : 'success'}`}>
                        {formatWithCommas(balance)}원
                      </span>
                    </div>
                  </div>

                  <div className="progress-wrap">
                    <div className="progress-header">
                      <span>집행률</span>
                      <strong className="num">{rate.toFixed(1)}%</strong>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${statusClass}`}
                        style={{ width: `${clampedRate}%` }}
                      />
                    </div>
                  </div>

                  {budget.memo && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{budget.memo}</div>
                  )}

                  <div className="budget-card-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onOpenDraftForBudget(budget)}
                    >
                      <FilePlus2 size={14} />
                      <span>기안문 작성</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => onAddExpenseForBudget(budget)}
                    >
                      <Plus size={14} />
                      <span>지출 등록</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onViewExpensesForBudget(budget.id)}
                    >
                      <ReceiptText size={14} />
                      <span>내역 ({expCount})</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>
    </>
  );
}

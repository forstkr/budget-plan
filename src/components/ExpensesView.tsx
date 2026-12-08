import {
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { BudgetItem, ExpenseRecord } from '../types';
import { exportExpensesToCsv } from '../utils/csvExport';
import { formatKoreanCurrency, formatWithCommas } from '../utils/koreanCurrency';

interface ExpensesViewProps {
  budgets: BudgetItem[];
  expenses: ExpenseRecord[];
  initialBudgetFilter: string;
  appendJeong: boolean;
  onChangeBudgetFilter: (budgetId: string) => void;
  onAddExpense: (defaultBudgetId?: string) => void;
  onEditExpense: (expense: ExpenseRecord) => void;
  onDeleteExpense: (expense: ExpenseRecord) => void;
  onOpenExpenseInDraft: (expense: ExpenseRecord) => void;
  onNotify: (msg: string) => void;
}

export function ExpensesView({
  budgets,
  expenses,
  initialBudgetFilter,
  appendJeong,
  onChangeBudgetFilter,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
  onOpenExpenseInDraft,
  onNotify,
}: ExpensesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | '완료' | '기안중'>('all');

  const budgetMap = useMemo(() => new Map(budgets.map((b) => [b.id, b])), [budgets]);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses
      .filter((exp) => {
        if (initialBudgetFilter && exp.budgetId !== initialBudgetFilter) return false;
        if (statusFilter !== 'all' && exp.status !== statusFilter) return false;
        if (!q) return true;
        const budgetName = budgetMap.get(exp.budgetId)?.name.toLowerCase() ?? '';
        return (
          exp.title.toLowerCase().includes(q) ||
          exp.vendor.toLowerCase().includes(q) ||
          exp.memo.toLowerCase().includes(q) ||
          exp.date.includes(q) ||
          budgetName.includes(q)
        );
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt.localeCompare(a.createdAt)));
  }, [expenses, initialBudgetFilter, statusFilter, searchQuery, budgetMap]);

  const totalFilteredAmount = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses],
  );

  const handleExportCsv = () => {
    const filename = exportExpensesToCsv(filteredExpenses, budgets, appendJeong);
    onNotify(`사용 내역 엑셀(CSV) 저장 완료: ${filename}`);
  };

  return (
    <>
      <header className="page-header">
        <div className="page-title-group">
          <h1>예산 사용 내역 정리</h1>
          <p>사업별 지출 이력을 검색·필터링하고, 엑셀(CSV) 다운로드 또는 기안문으로 다시 불러올 수 있습니다.</p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExportCsv}
            disabled={filteredExpenses.length === 0}
          >
            <FileSpreadsheet size={15} />
            <span>엑셀(CSV) 다운로드</span>
          </button>
          <button
            type="button"
            id="btn-add-expense"
            className="btn btn-primary"
            onClick={() => onAddExpense(initialBudgetFilter || undefined)}
            disabled={budgets.length === 0}
          >
            <Plus size={16} />
            <span>지출 등록</span>
          </button>
        </div>
      </header>

      <div className="page-body">
        <div className="card">
          <div className="card-body">
            <div className="filter-bar">
              <div className="search-wrap">
                <Search size={15} className="search-icon" />
                <input
                  type="text"
                  className="input search-input"
                  placeholder="지출 건명, 거래처, 예산명, 비고 검색..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <select
                className="select"
                style={{ width: 'auto', minWidth: 210 }}
                value={initialBudgetFilter}
                onChange={(e) => onChangeBudgetFilter(e.target.value)}
                aria-label="예산 항목 필터"
              >
                <option value="">전체 예산 항목</option>
                {budgets.map((b) => (
                  <option key={b.id} value={b.id}>
                    [{b.fiscalYear}년] {b.name}
                  </option>
                ))}
              </select>

              <select
                className="select"
                style={{ width: 'auto' }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | '완료' | '기안중')}
                aria-label="상태 필터"
              >
                <option value="all">전체 상태</option>
                <option value="완료">집행완료</option>
                <option value="기안중">기안중</option>
              </select>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                background: 'var(--bg-subtle)',
                borderRadius: 8,
                border: '1px solid var(--border)',
                marginBottom: 16,
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <span style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                조회 결과 <strong className="num">{filteredExpenses.length}건</strong>
              </span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                <strong className="num" style={{ fontSize: '1rem', color: 'var(--accent)' }}>
                  합계 {formatWithCommas(totalFilteredAmount)}원
                </strong>
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                  {formatKoreanCurrency(totalFilteredAmount, appendJeong)}
                </span>
              </div>
            </div>

            {filteredExpenses.length === 0 ? (
              <div className="empty-state">
                <ReceiptText size={34} strokeWidth={1.6} />
                <h3>표시할 지출 내역이 없습니다</h3>
                <p>새 지출 내역을 등록하거나, 기안문 작성 탭에서 &apos;지출 내역에 바로 반영&apos;을 사용해 보세요.</p>
                {budgets.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onAddExpense(initialBudgetFilter || undefined)}
                  >
                    <Plus size={15} />
                    <span>지출 등록하기</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>지출일자</th>
                      <th>사업(예산)명</th>
                      <th>지출 건명 · 비고</th>
                      <th>거래처 / 결제</th>
                      <th>상태</th>
                      <th className="align-right">지출금액</th>
                      <th className="align-right">작업</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredExpenses.map((exp) => {
                      const budget = budgetMap.get(exp.budgetId);
                      return (
                        <tr key={exp.id}>
                          <td className="num" style={{ whiteSpace: 'nowrap', color: 'var(--ink-secondary)' }}>
                            {exp.date}
                          </td>
                          <td>
                            <div className="cell-title">{budget?.name ?? '(삭제된 예산)'}</div>
                            {budget && (
                              <div className="cell-sub">{budget.fiscalYear}년 · {budget.department || '기본'}</div>
                            )}
                          </td>
                          <td>
                            <div className="cell-title">{exp.title}</div>
                            {(exp.memo || exp.detailText) && (
                              <div className="cell-sub">
                                {[exp.detailText, exp.memo].filter(Boolean).join(' · ')}
                              </div>
                            )}
                          </td>
                          <td>
                            <div>{exp.vendor || '-'}</div>
                            <div className="cell-sub">{exp.paymentMethod}</div>
                          </td>
                          <td>
                            <span className={`tag ${exp.status === '완료' ? 'tag-success' : 'tag-warning'}`}>
                              {exp.status}
                            </span>
                          </td>
                          <td className="align-right num" style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ fontWeight: 700 }}>{formatWithCommas(exp.amount)}원</div>
                            <div className="cell-sub">{formatKoreanCurrency(exp.amount, appendJeong)}</div>
                          </td>
                          <td className="align-right" style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'inline-flex', gap: 2 }}>
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                title="기안문으로 불러오기"
                                aria-label="기안문으로 불러오기"
                                onClick={() => onOpenExpenseInDraft(exp)}
                              >
                                <FileText size={15} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                title="내역 수정"
                                aria-label="내역 수정"
                                onClick={() => onEditExpense(exp)}
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger-ghost btn-icon"
                                title="내역 삭제"
                                aria-label="내역 삭제"
                                onClick={() => onDeleteExpense(exp)}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

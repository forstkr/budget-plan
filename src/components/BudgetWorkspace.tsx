import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  GripVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useMemo, useState, type DragEvent, type FormEvent } from 'react';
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
  onSelectBudget: (id: string) => void;
  onReorderBudgets: (sourceId: string, targetId: string) => void;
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
  onSelectBudget,
  onReorderBudgets,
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
  const [query, setQuery] = useState('');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [draggingBudgetId, setDraggingBudgetId] = useState<string | null>(null);
  const [dragOverBudgetId, setDragOverBudgetId] = useState<string | null>(null);

  const currentBudget = useMemo(
    () => budgets.find((b) => b.id === selectedBudgetId) ?? budgets[0] ?? null,
    [budgets, selectedBudgetId],
  );

  const currentBudgetIndex = useMemo(
    () => (currentBudget ? budgets.findIndex((b) => b.id === currentBudget.id) : -1),
    [budgets, currentBudget],
  );

  const handleMoveSelectedBudget = (delta: -1 | 1) => {
    if (!currentBudget || currentBudgetIndex === -1) return;
    const target = budgets[currentBudgetIndex + delta];
    if (!target) return;
    onReorderBudgets(currentBudget.id, target.id);
  };

  const handleDragStart = (e: DragEvent<HTMLButtonElement>, budgetId: string) => {
    setDraggingBudgetId(budgetId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', budgetId);
  };

  const handleDragOver = (e: DragEvent<HTMLButtonElement>, budgetId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggingBudgetId && draggingBudgetId !== budgetId) {
      setDragOverBudgetId(budgetId);
    }
  };

  const handleDrop = (e: DragEvent<HTMLButtonElement>, targetId: string) => {
    e.preventDefault();
    const sourceId = draggingBudgetId || e.dataTransfer.getData('text/plain');
    if (sourceId && sourceId !== targetId) {
      onReorderBudgets(sourceId, targetId);
    }
    setDraggingBudgetId(null);
    setDragOverBudgetId(null);
  };

  const handleDragEnd = () => {
    setDraggingBudgetId(null);
    setDragOverBudgetId(null);
  };

  const allBudgetExpenses = useMemo(() => {
    if (!currentBudget) return [];
    return expenses
      .filter((e) => e.budgetId === currentBudget.id)
      .sort((a, b) =>
        a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt.localeCompare(a.createdAt),
      );
  }, [expenses, currentBudget]);

  const trimmedQuery = query.trim().toLowerCase();
  const visibleExpenses = useMemo(() => {
    if (!trimmedQuery) return allBudgetExpenses;
    return allBudgetExpenses.filter(
      (e) =>
        e.title.toLowerCase().includes(trimmedQuery) ||
        e.date.includes(trimmedQuery) ||
        e.memo.toLowerCase().includes(trimmedQuery),
    );
  }, [allBudgetExpenses, trimmedQuery]);

  const totalSpent = useMemo(
    () => allBudgetExpenses.reduce((sum, e) => sum + e.amount, 0),
    [allBudgetExpenses],
  );

  const visibleSpent = useMemo(
    () => visibleExpenses.reduce((sum, e) => sum + e.amount, 0),
    [visibleExpenses],
  );

  const balance = currentBudget ? currentBudget.budgetAmount - totalSpent : 0;
  const isOverBudget = balance < 0;
  const rate =
    currentBudget && currentBudget.budgetAmount > 0
      ? (totalSpent / currentBudget.budgetAmount) * 100
      : 0;
  const clampedRate = Math.min(Math.max(rate, 0), 100);
  const progressClass = rate > 100 ? 'error' : rate >= 80 ? 'warning' : '';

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
      attachments: [],
      memo: '',
    });

    setExpTitle('');
    setExpAmount('');
    setShowExpForm(false);
  };

  const handleExportCsv = () => {
    const filename = exportExpensesToCsv(visibleExpenses, budgets);
    onNotify(`엑셀(CSV) 저장 완료: ${filename}`);
  };

  return (
    <div className="workspace-frame">
      {/* Focused Budget Switcher Row */}
      <div className="switcher-row">
        <div className="switcher-left">
          {budgets.length > 0 && budgets.length <= 6 ? (
            <div className="segmented" role="tablist" aria-label="사업예산 선택 (드래그하여 순서 변경)">
              {budgets.map((b) => {
                const isSelected = currentBudget?.id === b.id;
                const isDragging = draggingBudgetId === b.id;
                const isDragOver = dragOverBudgetId === b.id && draggingBudgetId !== b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    role="tab"
                    draggable={budgets.length > 1}
                    aria-selected={isSelected}
                    title={budgets.length > 1 ? '드래그하여 순서 변경' : undefined}
                    className={[
                      'segmented-item',
                      isSelected ? 'active' : '',
                      budgets.length > 1 ? 'draggable' : '',
                      isDragging ? 'dragging' : '',
                      isDragOver ? 'drag-over' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => onSelectBudget(b.id)}
                    onDragStart={(e) => handleDragStart(e, b.id)}
                    onDragOver={(e) => handleDragOver(e, b.id)}
                    onDragLeave={() => {
                      if (dragOverBudgetId === b.id) setDragOverBudgetId(null);
                    }}
                    onDrop={(e) => handleDrop(e, b.id)}
                    onDragEnd={handleDragEnd}
                  >
                    {budgets.length > 1 && (
                      <GripVertical size={12} className="drag-grip" aria-hidden="true" />
                    )}
                    <span>{b.name}</span>
                  </button>
                );
              })}
            </div>
          ) : budgets.length > 6 ? (
            <select
              className="select select-sm"
              style={{ width: 290 }}
              aria-label="사업예산 선택"
              value={currentBudget?.id ?? ''}
              onChange={(e) => onSelectBudget(e.target.value)}
            >
              {budgets.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          ) : null}

          {budgets.length > 1 && currentBudget && (
            <div className="reorder-group" role="group" aria-label="선택한 예산 순서 이동">
              <button
                type="button"
                className="btn btn-secondary btn-sm btn-icon"
                aria-label="앞으로 이동"
                title="선택 예산 앞으로 이동"
                disabled={currentBudgetIndex <= 0}
                onClick={() => handleMoveSelectedBudget(-1)}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm btn-icon"
                aria-label="뒤로 이동"
                title="선택 예산 뒤로 이동"
                disabled={currentBudgetIndex === -1 || currentBudgetIndex >= budgets.length - 1}
                onClick={() => handleMoveSelectedBudget(1)}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}

          <button type="button" className="btn btn-secondary btn-sm" onClick={onAddBudget}>
            <Plus size={14} />
            <span>예산 추가</span>
          </button>
        </div>

        {availableYears.length > 1 && (
          <select
            className="select select-sm"
            style={{ width: 112 }}
            aria-label="회계연도 선택"
            value={String(selectedFiscalYear)}
            onChange={(e) =>
              onChangeFiscalYear(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
          >
            <option value="all">전체 연도</option>
            {availableYears.map((y) => (
              <option key={y} value={String(y)}>
                {y}년
              </option>
            ))}
          </select>
        )}
      </div>

      {!currentBudget ? (
        <div className="surface-card">
          <div className="empty-state">
            <span className="empty-icon" aria-hidden="true">
              <Wallet size={20} />
            </span>
            <h2 className="empty-title">등록된 예산이 없습니다</h2>
            <p className="empty-desc">
              사업예산을 하나 등록하면 잔액 계산과 기안문 작성이 자동으로 연결됩니다.
            </p>
            <button type="button" className="btn btn-primary" onClick={onAddBudget}>
              <Plus size={15} />
              <span>첫 예산 등록하기</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Toss-style Hero Balance Card */}
          <section className="surface-card hero-card" aria-label="선택 예산 요약">
            <div className="hero-top">
              <div className="hero-title-group">
                <h1 className="hero-title">{currentBudget.name}</h1>
                {currentBudget.accountCode && (
                  <p className="hero-account">{currentBudget.accountCode}</p>
                )}
              </div>

              <div className="hero-actions">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-icon"
                  aria-label="예산 수정"
                  title="예산 수정"
                  onClick={() => onEditBudget(currentBudget)}
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-icon"
                  aria-label="예산 삭제"
                  title="예산 삭제"
                  onClick={() => onDeleteBudget(currentBudget)}
                >
                  <Trash2 size={15} />
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onOpenDraftForBudget(currentBudget)}
                >
                  <FileText size={14} />
                  <span>기안문 쓰기</span>
                </button>
              </div>
            </div>

            <div className="balance-block">
              <div className="balance-label-row">
                <span>남은 잔액</span>
                {isOverBudget && <span className="badge-error">예산 초과</span>}
              </div>

              <div className={`hero-balance-amount ${isOverBudget ? 'amount-over-budget' : ''}`}>
                {formatWithCommas(balance)}원
              </div>
            </div>

            <div className="progress-block">
              <div className="progress-header">
                <span className="progress-label">집행률</span>
                <span className="progress-value">{rate.toFixed(1)}%</span>
              </div>
              <div
                className="progress-track"
                role="progressbar"
                aria-label="예산 집행률"
                aria-valuenow={Number(rate.toFixed(1))}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={`progress-fill ${progressClass}`}
                  style={{ width: `${clampedRate}%` }}
                />
              </div>
            </div>

            <div className="meta-strip">
              <div className="meta-pair">
                <span className="meta-key">총 예산</span>
                <span className="meta-val">{formatWithCommas(currentBudget.budgetAmount)}원</span>
              </div>
              <div className="meta-pair">
                <span className="meta-key">기지출 ({allBudgetExpenses.length}건)</span>
                <span className="meta-val">{formatWithCommas(totalSpent)}원</span>
              </div>
            </div>
          </section>

          {/* Focused Expense Ledger Card */}
          <section className="surface-card ledger-card" aria-label="지출 내역">
            <div className="ledger-header">
              <div className="ledger-title-group">
                <h2 className="ledger-title">지출 내역</h2>
                <span className="ledger-count">{visibleExpenses.length}건</span>
              </div>

              <div className="ledger-controls">
                <div className="search-wrap">
                  <span className="search-icon" aria-hidden="true">
                    <Search size={14} />
                  </span>
                  <input
                    type="text"
                    className="input input-sm search-input"
                    aria-label="사용 내역 검색"
                    placeholder="건명·일자 검색"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {query && (
                    <button
                      type="button"
                      className="search-clear"
                      aria-label="검색어 지우기"
                      onClick={() => setQuery('')}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                {visibleExpenses.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    title="엑셀(CSV) 저장"
                    onClick={handleExportCsv}
                  >
                    <Download size={14} />
                    <span>CSV</span>
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowExpForm((v) => !v)}
                >
                  <Plus size={14} />
                  <span>{showExpForm ? '닫기' : '지출 추가'}</span>
                </button>
              </div>
            </div>

            <hr className="divider" />

            {showExpForm && (
              <form className="inline-form-wrap" onSubmit={handleSubmitExpense}>
                <div className="inline-form-grid">
                  <label className="field">
                    <span className="field-label">지출 내용 *</span>
                    <input
                      type="text"
                      className="input"
                      placeholder="예: PC 유지보수 부품 구입"
                      value={expTitle}
                      onChange={(e) => setExpTitle(e.target.value)}
                      required
                      autoFocus
                    />
                  </label>

                  <div className="field">
                    <label htmlFor="inline-exp-amount" className="field-label">
                      금액 *
                    </label>
                    <div className="input-group">
                      <input
                        id="inline-exp-amount"
                        type="text"
                        inputMode="numeric"
                        className="input money-input"
                        placeholder="0"
                        value={expAmount}
                        onChange={(e) => {
                          const clean = sanitizeNumericInput(e.target.value);
                          setExpAmount(clean ? formatWithCommas(clean) : '');
                        }}
                        required
                      />
                      <span className="input-addon">원</span>
                    </div>
                  </div>

                  <label className="field">
                    <span className="field-label">지출일자</span>
                    <input
                      type="date"
                      className="input"
                      value={expDate}
                      onChange={(e) => {
                        if (e.target.value) setExpDate(e.target.value);
                      }}
                    />
                  </label>
                </div>

                <div className="inline-form-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowExpForm(false)}
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={!expTitle.trim() || (parseAmountOrNull(expAmount) ?? 0) <= 0}
                  >
                    저장
                  </button>
                </div>
              </form>
            )}

            {visibleExpenses.length === 0 ? (
              <div className="empty-state">
                <h3 className="empty-title">
                  {trimmedQuery
                    ? '검색 조건에 맞는 지출 내역이 없습니다'
                    : '아직 등록된 사용 내역이 없습니다'}
                </h3>
                <p className="empty-desc">
                  {trimmedQuery
                    ? '검색어를 지우면 전체 지출 내역을 다시 볼 수 있습니다.'
                    : "'지출 추가'로 바로 기록하거나, '금액 · 기안문' 탭에서 지출 반영을 눌러 보세요."}
                </p>
                {trimmedQuery && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setQuery('')}
                  >
                    검색 초기화
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="table-scroll">
                  <table className="ledger-table">
                    <thead>
                      <tr>
                        <th className="col-date">일자</th>
                        <th>지출 건명</th>
                        <th className="col-amount">금액</th>
                        <th className="col-actions" aria-label="작업" />
                      </tr>
                    </thead>
                    <tbody>
                      {visibleExpenses.map((row) => (
                        <tr key={row.id}>
                          <td className="col-date">
                            <span className="cell-date">{row.date}</span>
                          </td>
                          <td>
                            <div className="cell-title">{row.title}</div>
                            {row.memo && <div className="cell-memo">{row.memo}</div>}
                          </td>
                          <td className="col-amount">
                            <div className="cell-amount-main">
                              {formatWithCommas(row.amount)}원
                            </div>
                            <div className="cell-amount-kor">
                              {formatKoreanCurrency(row.amount)}
                            </div>
                          </td>
                          <td className="col-actions">
                            <div className="cell-actions">
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => onOpenExpenseInDraft(row)}
                              >
                                기안문
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm btn-icon"
                                aria-label="삭제"
                                title="내역 삭제"
                                onClick={() => onDeleteExpense(row)}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {trimmedQuery && (
                  <div className="search-subtotal">
                    <span className="meta-key">검색 내역 합계 ({visibleExpenses.length}건)</span>
                    <span className="meta-val">{formatWithCommas(visibleSpent)}원</span>
                  </div>
                )}
              </>
            )}
          </section>

          {visibleExpenses.length > 0 && trimmedQuery && (
            <div className="banner banner-warning" role="status">
              <div>
                <div className="banner-title">검색 필터가 적용되어 있습니다</div>
                <div className="banner-desc">
                  전체 {allBudgetExpenses.length}건 중 {visibleExpenses.length}건만 표시 중입니다.
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setQuery('')}
              >
                검색 초기화
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

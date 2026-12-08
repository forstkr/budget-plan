import { AlertTriangle, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { BudgetItem, ExpenseRecord, ExpenseStatus, PaymentMethod } from '../types';
import {
  formatKoreanCurrency,
  formatWithCommas,
  parseAmountOrNull,
  sanitizeNumericInput,
} from '../utils/koreanCurrency';

interface ExpenseModalProps {
  budgets: BudgetItem[];
  spentByBudget: Record<string, number>;
  editingExpense: ExpenseRecord | null;
  defaultBudgetId?: string;
  appendJeong: boolean;
  onClose: () => void;
  onSave: (data: Omit<ExpenseRecord, 'id' | 'createdAt'>, editingId?: string) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['법인카드', '계좌이체', '조달청(G2B)', '현금/기타'];

export function ExpenseModal({
  budgets,
  spentByBudget,
  editingExpense,
  defaultBudgetId,
  appendJeong,
  onClose,
  onSave,
}: ExpenseModalProps) {
  const [budgetId, setBudgetId] = useState(
    editingExpense?.budgetId ?? defaultBudgetId ?? budgets[0]?.id ?? '',
  );
  const [date, setDate] = useState(
    () => editingExpense?.date ?? new Date().toISOString().slice(0, 10),
  );
  const [title, setTitle] = useState(editingExpense?.title ?? '');
  const [amountInput, setAmountInput] = useState(
    editingExpense ? formatWithCommas(editingExpense.amount) : '',
  );
  const [vendor, setVendor] = useState(editingExpense?.vendor ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editingExpense?.paymentMethod ?? '법인카드',
  );
  const [status, setStatus] = useState<ExpenseStatus>(editingExpense?.status ?? '완료');
  const [detailText, setDetailText] = useState(editingExpense?.detailText ?? '붙임 참조');
  const [memo, setMemo] = useState(editingExpense?.memo ?? '');

  const parsedAmount = parseAmountOrNull(amountInput) ?? 0;
  const selectedBudget = budgets.find((b) => b.id === budgetId);

  const currentSpent = selectedBudget
    ? (spentByBudget[selectedBudget.id] ?? 0) -
      (editingExpense && editingExpense.budgetId === selectedBudget.id ? editingExpense.amount : 0)
    : 0;
  const projectedBalance = selectedBudget
    ? selectedBudget.budgetAmount - currentSpent - parsedAmount
    : 0;

  const handleAmountChange = (raw: string) => {
    const clean = sanitizeNumericInput(raw);
    setAmountInput(clean ? formatWithCommas(clean) : '');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !budgetId) return;

    onSave(
      {
        budgetId,
        date,
        title: title.trim(),
        amount: parsedAmount,
        vendor: vendor.trim(),
        paymentMethod,
        status,
        detailText: detailText.trim() || '붙임 참조',
        attachments: editingExpense?.attachments ?? ['견적서 1부.'],
        memo: memo.trim(),
      },
      editingExpense?.id,
    );
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="expense-modal-title">
      <form className="modal-card" onSubmit={handleSubmit}>
        <div className="modal-header">
          <h2 id="expense-modal-title">
            {editingExpense ? '지출 내역 수정' : '새 지출 내역 등록'}
          </h2>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="form-grid">
            <div className="form-field full">
              <label className="form-label" htmlFor="em-budget">예산 항목</label>
              <select
                id="em-budget"
                className="select"
                value={budgetId}
                onChange={(e) => setBudgetId(e.target.value)}
                required
              >
                {budgets.length === 0 && <option value="">먼저 예산을 등록해 주세요</option>}
                {budgets.map((b) => (
                  <option key={b.id} value={b.id}>
                    [{b.fiscalYear}년] {b.name} (잔액 {formatWithCommas(b.budgetAmount - (spentByBudget[b.id] ?? 0))}원)
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="em-date">지출일자</label>
              <input
                id="em-date"
                type="date"
                className="input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="em-status">진행 상태</label>
              <select
                id="em-status"
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value as ExpenseStatus)}
              >
                <option value="완료">집행완료 (기지출액 반영)</option>
                <option value="기안중">기안중 (기지출액 포함)</option>
              </select>
            </div>

            <div className="form-field full">
              <label className="form-label" htmlFor="em-title">지출 건명 (기안 제목)</label>
              <input
                id="em-title"
                type="text"
                className="input"
                placeholder="예: PC 유지보수를 위한 부품 및 소모품 구입 건의"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="form-field full">
              <label className="form-label" htmlFor="em-amount">소요액 (지출금액)</label>
              <div className="money-input-wrap">
                <input
                  id="em-amount"
                  type="text"
                  inputMode="numeric"
                  className="input input-money"
                  placeholder="0"
                  value={amountInput}
                  onChange={(e) => handleAmountChange(e.target.value)}
                  required
                />
                <span className="money-unit">원</span>
              </div>
              {amountInput && (
                <div className={`korean-chip num ${projectedBalance < 0 ? 'danger' : ''}`}>
                  <span>{formatKoreanCurrency(parsedAmount, appendJeong)}</span>
                  {selectedBudget && (
                    <span>반영 후 잔액: {formatWithCommas(projectedBalance)}원</span>
                  )}
                </div>
              )}
              {selectedBudget && projectedBalance < 0 && (
                <div className="alert-banner alert-danger" style={{ marginTop: 6 }}>
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>이 금액을 반영하면 사업예산을 {formatWithCommas(Math.abs(projectedBalance))}원 초과합니다.</span>
                </div>
              )}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="em-vendor">
                거래처 / 지급처 <span className="form-hint">선택</span>
              </label>
              <input
                id="em-vendor"
                type="text"
                className="input"
                placeholder="예: (주)한국오피스"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="em-pay">결제수단</label>
              <select
                id="em-pay"
                className="select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field full">
              <label className="form-label" htmlFor="em-detail">구입/집행 내역 요약</label>
              <input
                id="em-detail"
                type="text"
                className="input"
                placeholder="예: 붙임 참조 또는 품목 요약"
                value={detailText}
                onChange={(e) => setDetailText(e.target.value)}
              />
            </div>

            <div className="form-field full">
              <label className="form-label" htmlFor="em-memo">
                비고 <span className="form-hint">선택</span>
              </label>
              <input
                id="em-memo"
                type="text"
                className="input"
                placeholder="추가 메모 (문서번호, 영수증 비고 등)"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            취소
          </button>
          <button
            type="submit"
            id="btn-save-expense"
            className="btn btn-primary"
            disabled={budgets.length === 0}
          >
            {editingExpense ? '수정 저장' : '지출 등록'}
          </button>
        </div>
      </form>
    </div>
  );
}

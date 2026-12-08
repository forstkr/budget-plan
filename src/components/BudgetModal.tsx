import { X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { BudgetItem } from '../types';
import {
  formatKoreanCurrency,
  formatWithCommas,
  parseAmountOrNull,
  sanitizeNumericInput,
} from '../utils/koreanCurrency';

interface BudgetModalProps {
  isOpen: boolean;
  editingBudget: BudgetItem | null;
  defaultFiscalYear: number;
  onClose: () => void;
  onSave: (data: Omit<BudgetItem, 'id' | 'createdAt' | 'updatedAt'>, editingId?: string) => void;
}

export function BudgetModal({
  isOpen,
  editingBudget,
  defaultFiscalYear,
  onClose,
  onSave,
}: BudgetModalProps) {
  const [fiscalYear, setFiscalYear] = useState<string>(
    String(editingBudget?.fiscalYear ?? defaultFiscalYear),
  );
  const [name, setName] = useState(editingBudget?.name ?? '');
  const [amountInput, setAmountInput] = useState(
    editingBudget ? formatWithCommas(editingBudget.budgetAmount) : '',
  );
  const [accountCode, setAccountCode] = useState(editingBudget?.accountCode ?? '');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const parsedAmount = parseAmountOrNull(amountInput);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const yearNum = Number(fiscalYear.replace(/[^0-9]/g, '')) || defaultFiscalYear;
    onSave(
      {
        fiscalYear: Math.min(Math.max(yearNum, 2020), 2040),
        name: name.trim(),
        department: editingBudget?.department ?? '',
        budgetAmount: parsedAmount ?? 0,
        accountCode: accountCode.trim(),
        accountParts: editingBudget?.accountParts,
        memo: editingBudget?.memo ?? '',
      },
      editingBudget?.id,
    );
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="budget-modal-title"
        onSubmit={handleSubmit}
      >
        <div className="modal-header">
          <h2 id="budget-modal-title" className="modal-title">
            {editingBudget ? '예산 수정' : '새 예산 추가'}
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-icon"
            aria-label="닫기"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="studio-stack">
          <label className="field">
            <span className="field-label">사업명 *</span>
            <input
              type="text"
              className="input input-lg"
              placeholder="예: 행정전산망 유지관리"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </label>

          <div className="field">
            <label htmlFor="budget-total-amount" className="field-label">
              총 예산액 *
            </label>
            <div className="input-group">
              <input
                id="budget-total-amount"
                type="text"
                inputMode="numeric"
                className="input input-lg money-input"
                placeholder="0"
                value={amountInput}
                onChange={(e) => {
                  const clean = sanitizeNumericInput(e.target.value);
                  setAmountInput(clean ? formatWithCommas(clean) : '');
                }}
                required
              />
              <span className="input-addon">원</span>
            </div>
            {parsedAmount !== null && (
              <span className="balance-korean">{formatKoreanCurrency(parsedAmount)}</span>
            )}
          </div>

          <label className="field">
            <span className="field-label">예산과목</span>
            <p className="field-desc">기안문 6번 항목에 자동으로 반영됩니다.</p>
            <textarea
              className="textarea"
              placeholder="예: 활기찬 행정운영, 정보통신 인프라구축, 행정전산망 유지관리, 201)일반운영비, 01)사무관리비"
              rows={2}
              value={accountCode}
              onChange={(e) => setAccountCode(e.target.value)}
            />
          </label>

          <label className="field" style={{ maxWidth: 160 }}>
            <span className="field-label">회계연도</span>
            <input
              type="text"
              inputMode="numeric"
              className="input"
              value={fiscalYear}
              onChange={(e) => setFiscalYear(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
            />
          </label>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            취소
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!name.trim() || parsedAmount === null}
          >
            저장
          </button>
        </div>
      </form>
    </div>
  );
}

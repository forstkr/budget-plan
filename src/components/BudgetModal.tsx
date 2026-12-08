import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { BudgetItem } from '../types';
import {
  formatKoreanCurrency,
  formatWithCommas,
  parseAmountOrNull,
  sanitizeNumericInput,
} from '../utils/koreanCurrency';

interface BudgetModalProps {
  editingBudget: BudgetItem | null;
  defaultFiscalYear: number;
  appendJeong: boolean;
  onClose: () => void;
  onSave: (data: Omit<BudgetItem, 'id' | 'createdAt' | 'updatedAt'>, editingId?: string) => void;
}

export function BudgetModal({
  editingBudget,
  defaultFiscalYear,
  appendJeong,
  onClose,
  onSave,
}: BudgetModalProps) {
  const [fiscalYear, setFiscalYear] = useState<number>(
    editingBudget?.fiscalYear ?? defaultFiscalYear,
  );
  const [name, setName] = useState(editingBudget?.name ?? '');
  const [amountInput, setAmountInput] = useState(
    editingBudget ? formatWithCommas(editingBudget.budgetAmount) : '',
  );
  const [accountCode, setAccountCode] = useState(editingBudget?.accountCode ?? '');

  const parsedAmount = parseAmountOrNull(amountInput);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave(
      {
        fiscalYear,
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
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="budget-modal-title">
      <form className="modal-card" onSubmit={handleSubmit}>
        <div className="modal-head">
          <h2 id="budget-modal-title">
            {editingBudget ? '예산 수정' : '새 예산 추가'}
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="field">
            <label className="field-label" htmlFor="bm-name">사업명</label>
            <input
              id="bm-name"
              type="text"
              className="input"
              placeholder="예: 행정전산망 유지관리"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="bm-amount">총 예산액</label>
            <div className="money-wrap">
              <input
                id="bm-amount"
                type="text"
                inputMode="numeric"
                className="input input-money"
                placeholder="0"
                value={amountInput}
                onChange={(e) => {
                  const clean = sanitizeNumericInput(e.target.value);
                  setAmountInput(clean ? formatWithCommas(clean) : '');
                }}
                required
              />
              <span className="money-unit">원</span>
            </div>
            {parsedAmount !== null && (
              <div className="kor-line num">
                {formatKoreanCurrency(parsedAmount, appendJeong)}
              </div>
            )}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="bm-account">예산과목 (기안문 자동 반영)</label>
            <textarea
              id="bm-account"
              className="textarea"
              rows={2}
              placeholder="예: 활기찬 행정운영, 정보통신 인프라구축, 행정전산망 유지관리, 201)일반운영비, 01)사무관리비"
              value={accountCode}
              onChange={(e) => setAccountCode(e.target.value)}
            />
          </div>

          <div className="field" style={{ maxWidth: 160 }}>
            <label className="field-label" htmlFor="bm-year">회계연도</label>
            <input
              id="bm-year"
              type="number"
              className="input num"
              min={2020}
              max={2040}
              value={fiscalYear}
              onChange={(e) => setFiscalYear(Number(e.target.value) || defaultFiscalYear)}
            />
          </div>
        </div>

        <div className="modal-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            취소
          </button>
          <button type="submit" id="btn-save-budget" className="btn btn-primary">
            저장
          </button>
        </div>
      </form>
    </div>
  );
}

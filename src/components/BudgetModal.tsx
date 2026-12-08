import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { BudgetAccountParts, BudgetItem } from '../types';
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
  const [department, setDepartment] = useState(editingBudget?.department ?? '');
  const [amountInput, setAmountInput] = useState(
    editingBudget ? formatWithCommas(editingBudget.budgetAmount) : '',
  );
  const [accountCode, setAccountCode] = useState(editingBudget?.accountCode ?? '');
  const [usePartsHelper, setUsePartsHelper] = useState(false);
  const [parts, setParts] = useState<BudgetAccountParts>(
    editingBudget?.accountParts ?? {
      policy: '',
      unit: '',
      detail: '',
      budgetItem: '',
      statItem: '',
    },
  );
  const [memo, setMemo] = useState(editingBudget?.memo ?? '');

  const parsedAmount = parseAmountOrNull(amountInput);

  const handleAmountChange = (raw: string) => {
    const clean = sanitizeNumericInput(raw);
    setAmountInput(clean ? formatWithCommas(clean) : '');
  };

  const applyAccountParts = (next: BudgetAccountParts) => {
    setParts(next);
    const joined = [next.policy, next.unit, next.detail, next.budgetItem, next.statItem]
      .map((s) => (s ?? '').trim())
      .filter(Boolean)
      .join(', ');
    if (joined) {
      setAccountCode(joined);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const budgetAmount = parsedAmount ?? 0;

    onSave(
      {
        fiscalYear,
        name: name.trim(),
        department: department.trim(),
        budgetAmount,
        accountCode: accountCode.trim(),
        accountParts: usePartsHelper ? parts : editingBudget?.accountParts,
        memo: memo.trim(),
      },
      editingBudget?.id,
    );
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="budget-modal-title">
      <form className="modal-card" onSubmit={handleSubmit}>
        <div className="modal-header">
          <h2 id="budget-modal-title">
            {editingBudget ? '예산 항목 수정' : '새 사업예산 등록'}
          </h2>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label" htmlFor="bm-year">회계연도</label>
              <input
                id="bm-year"
                type="number"
                className="input num"
                min={2020}
                max={2040}
                value={fiscalYear}
                onChange={(e) => setFiscalYear(Number(e.target.value) || defaultFiscalYear)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="bm-dept">
                담당부서 <span className="form-hint">선택</span>
              </label>
              <input
                id="bm-dept"
                type="text"
                className="input"
                placeholder="예: 정보통신팀"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </div>

            <div className="form-field full">
              <label className="form-label" htmlFor="bm-name">사업(예산)명</label>
              <input
                id="bm-name"
                type="text"
                className="input"
                placeholder="예: 행정전산망 유지관리 (PC 소모품)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="form-field full">
              <label className="form-label" htmlFor="bm-amount">총 예산액</label>
              <div className="money-input-wrap">
                <input
                  id="bm-amount"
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
              {parsedAmount !== null && (
                <div className="korean-chip num">
                  <span>{formatKoreanCurrency(parsedAmount, appendJeong)}</span>
                </div>
              )}
            </div>

            <div className="form-field full">
              <div className="form-label">
                <label htmlFor="bm-account">예산과목 (기안문 6번 항목 자동 입력)</label>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ padding: '2px 6px' }}
                  onClick={() => setUsePartsHelper((v) => !v)}
                >
                  {usePartsHelper ? '단계별 입력 접기' : '세부 항목으로 조합하기'}
                </button>
              </div>

              {usePartsHelper && (
                <div
                  className="form-grid"
                  style={{
                    background: 'var(--bg-subtle)',
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    marginBottom: 8,
                  }}
                >
                  <input
                    type="text"
                    className="input"
                    placeholder="정책사업 (예: 활기찬 행정운영)"
                    value={parts.policy ?? ''}
                    onChange={(e) => applyAccountParts({ ...parts, policy: e.target.value })}
                  />
                  <input
                    type="text"
                    className="input"
                    placeholder="단위사업 (예: 정보통신 인프라구축)"
                    value={parts.unit ?? ''}
                    onChange={(e) => applyAccountParts({ ...parts, unit: e.target.value })}
                  />
                  <input
                    type="text"
                    className="input"
                    placeholder="세부사업 (예: 행정전산망 유지관리)"
                    value={parts.detail ?? ''}
                    onChange={(e) => applyAccountParts({ ...parts, detail: e.target.value })}
                  />
                  <input
                    type="text"
                    className="input"
                    placeholder="편성목 (예: 201)일반운영비)"
                    value={parts.budgetItem ?? ''}
                    onChange={(e) => applyAccountParts({ ...parts, budgetItem: e.target.value })}
                  />
                  <input
                    type="text"
                    className="input"
                    style={{ gridColumn: '1 / -1' }}
                    placeholder="통계목 (예: 01)사무관리비)"
                    value={parts.statItem ?? ''}
                    onChange={(e) => applyAccountParts({ ...parts, statItem: e.target.value })}
                  />
                </div>
              )}

              <textarea
                id="bm-account"
                className="textarea"
                rows={2}
                placeholder="예: 활기찬 행정운영, 정보통신 인프라구축, 행정전산망 유지관리, 201)일반운영비, 01)사무관리비"
                value={accountCode}
                onChange={(e) => setAccountCode(e.target.value)}
              />
            </div>

            <div className="form-field full">
              <label className="form-label" htmlFor="bm-memo">
                비고 / 메모 <span className="form-hint">선택</span>
              </label>
              <input
                id="bm-memo"
                type="text"
                className="input"
                placeholder="예산 사용 기준이나 참고 사항"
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
          <button type="submit" id="btn-save-budget" className="btn btn-primary">
            {editingBudget ? '변경사항 저장' : '예산 등록'}
          </button>
        </div>
      </form>
    </div>
  );
}

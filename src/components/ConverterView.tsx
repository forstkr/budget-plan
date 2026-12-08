import { ArrowRight, Copy, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type { AppSettings, BudgetItem } from '../types';
import {
  formatFourLineSummary,
  formatKoreanCurrency,
  formatWithCommas,
  parseBigIntOrNull,
  sanitizeNumericInput,
} from '../utils/koreanCurrency';

interface ConverterViewProps {
  budgets: BudgetItem[];
  spentByBudget: Record<string, number>;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSendToDraft: (params: {
    budgetId: string;
    manualBudgetAmount: string;
    manualSpentAmount: string;
    requiredAmount: string;
  }) => void;
  onNotify: (msg: string) => void;
}

export function ConverterView({
  budgets,
  spentByBudget,
  settings,
  onUpdateSettings,
  onSendToDraft,
  onNotify,
}: ConverterViewProps) {
  const [selectedBudgetId, setSelectedBudgetId] = useState('');
  const [budgetStr, setBudgetStr] = useState('');
  const [spentStr, setSpentStr] = useState('');
  const [requiredStr, setRequiredStr] = useState('');

  const budgetVal = parseBigIntOrNull(budgetStr);
  const spentVal = parseBigIntOrNull(spentStr);
  const requiredVal = parseBigIntOrNull(requiredStr);

  const hasAny = budgetVal !== null || spentVal !== null || requiredVal !== null;
  const balanceVal = hasAny ? (budgetVal ?? 0n) - (spentVal ?? 0n) - (requiredVal ?? 0n) : null;
  const isOver = balanceVal !== null && balanceVal < 0n;

  const handleLoadBudget = (id: string) => {
    setSelectedBudgetId(id);
    const found = budgets.find((b) => b.id === id);
    if (!found) return;
    setBudgetStr(formatWithCommas(found.budgetAmount));
    setSpentStr(formatWithCommas(spentByBudget[found.id] ?? 0));
  };

  const handleInput = (setter: (v: string) => void, raw: string) => {
    const clean = sanitizeNumericInput(raw);
    setter(clean ? formatWithCommas(clean) : '');
  };

  const copySingle = async (val: bigint | null) => {
    if (val === null) return;
    const text = formatKoreanCurrency(val, settings.appendJeong);
    await navigator.clipboard.writeText(text);
    onNotify(`복사 완료: ${text}`);
  };

  const copyAll = async () => {
    if (!hasAny) {
      onNotify('금액을 먼저 입력해 주세요.');
      return;
    }
    const text = formatFourLineSummary({
      budget: budgetVal ?? 0n,
      spent: spentVal ?? 0n,
      required: requiredVal ?? 0n,
      appendJeong: settings.appendJeong,
      budgetLabel: settings.budgetLabelStyle,
    });
    await navigator.clipboard.writeText(text);
    onNotify('4개 항목 전체 내역을 복사했습니다.');
  };

  const resetAll = () => {
    setSelectedBudgetId('');
    setBudgetStr('');
    setSpentStr('');
    setRequiredStr('');
  };

  return (
    <div className="page-wrap narrow">
      <section className="card stack-md">
        <div className="section-head">
          <h1 className="card-title" style={{ fontSize: '1.35rem' }}>
            금액 한글 변환기
          </h1>
          <label className="check-label">
            <input
              type="checkbox"
              checked={settings.appendJeong}
              onChange={(e) => onUpdateSettings({ appendJeong: e.target.checked })}
            />
            <span>&apos;정(正)&apos; 붙이기</span>
          </label>
        </div>

        {budgets.length > 0 && (
          <select
            className="select"
            value={selectedBudgetId}
            onChange={(e) => handleLoadBudget(e.target.value)}
            aria-label="등록된 예산 불러오기"
          >
            <option value="">등록된 예산 불러오기 (선택)</option>
            {budgets.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        )}

        <div className="field">
          <label className="field-label" htmlFor="conv-budget">{settings.budgetLabelStyle}</label>
          <div className="money-wrap">
            <input
              id="conv-budget"
              type="text"
              inputMode="numeric"
              className="input input-money"
              placeholder="0"
              value={budgetStr}
              onChange={(e) => {
                setSelectedBudgetId('');
                handleInput(setBudgetStr, e.target.value);
              }}
            />
            <span className="money-unit">원</span>
          </div>
          {budgetVal !== null && (
            <div className="kor-line clickable num" onClick={() => copySingle(budgetVal)}>
              <span>{formatKoreanCurrency(budgetVal, settings.appendJeong)}</span>
              <span style={{ fontSize: '0.84rem', opacity: 0.75 }}>클릭 복사</span>
            </div>
          )}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conv-spent">기지출액</label>
          <div className="money-wrap">
            <input
              id="conv-spent"
              type="text"
              inputMode="numeric"
              className="input input-money"
              placeholder="0"
              value={spentStr}
              onChange={(e) => handleInput(setSpentStr, e.target.value)}
            />
            <span className="money-unit">원</span>
          </div>
          {spentVal !== null && (
            <div className="kor-line clickable num" onClick={() => copySingle(spentVal)}>
              <span>{formatKoreanCurrency(spentVal, settings.appendJeong)}</span>
              <span style={{ fontSize: '0.84rem', opacity: 0.75 }}>클릭 복사</span>
            </div>
          )}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="conv-required">소요액</label>
          <div className="money-wrap">
            <input
              id="conv-required"
              type="text"
              inputMode="numeric"
              className="input input-money"
              placeholder="0"
              value={requiredStr}
              onChange={(e) => handleInput(setRequiredStr, e.target.value)}
            />
            <span className="money-unit">원</span>
          </div>
          {requiredVal !== null && (
            <div className="kor-line clickable num" onClick={() => copySingle(requiredVal)}>
              <span>{formatKoreanCurrency(requiredVal, settings.appendJeong)}</span>
              <span style={{ fontSize: '0.84rem', opacity: 0.75 }}>클릭 복사</span>
            </div>
          )}
        </div>

        <div className={`balance-panel ${isOver ? 'over' : ''}`}>
          <div className="field-label">지출잔액 (자동 계산)</div>
          <div className="balance-num num">
            {balanceVal !== null ? `${formatWithCommas(balanceVal)}원` : '0원'}
          </div>
          <div
            className={`kor-line num ${isOver ? 'danger' : ''}`}
            style={{ cursor: balanceVal !== null ? 'pointer' : 'default' }}
            onClick={() => copySingle(balanceVal)}
          >
            {balanceVal !== null
              ? formatKoreanCurrency(balanceVal, settings.appendJeong)
              : '금액을 입력하면 자동으로 계산됩니다.'}
          </div>
        </div>

        <div className="form-row-2">
          <button type="button" className="btn btn-primary" onClick={copyAll}>
            <Copy size={17} />
            <span>전체 내역 복사</span>
          </button>
          <button
            type="button"
            className="btn btn-soft"
            onClick={() =>
              onSendToDraft({
                budgetId: selectedBudgetId,
                manualBudgetAmount: budgetStr,
                manualSpentAmount: spentStr,
                requiredAmount: requiredStr,
              })
            }
          >
            <ArrowRight size={17} />
            <span>기안문으로 보내기</span>
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={resetAll}>
            <RotateCcw size={15} />
            <span>초기화</span>
          </button>
        </div>
      </section>
    </div>
  );
}

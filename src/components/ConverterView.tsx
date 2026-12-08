import { AlertTriangle, ArrowRight, ClipboardCopy, Copy, RotateCcw } from 'lucide-react';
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
  const isOverBudget = balanceVal !== null && balanceVal < 0n;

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

  const copyAllPlain = async () => {
    if (!hasAny) {
      onNotify('복사할 금액을 먼저 입력해 주세요.');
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
    onNotify('4개 항목 전체 내역이 클립보드에 복사되었습니다!');
  };

  const copyAllRich = async () => {
    if (!hasAny) {
      onNotify('복사할 금액을 먼저 입력해 주세요.');
      return;
    }
    const b = budgetVal ?? 0n;
    const s = spentVal ?? 0n;
    const r = requiredVal ?? 0n;
    const diff = b - s - r;

    const plain = formatFourLineSummary({
      budget: b,
      spent: s,
      required: r,
      appendJeong: settings.appendJeong,
      budgetLabel: settings.budgetLabelStyle,
    });

    const html = `<div style="font-family:'함초롬돋움','맑은 고딕',sans-serif;font-size:11pt;line-height:1.65;">
<p style="margin:0 0 3pt 0;">1. ${settings.budgetLabelStyle}: ${formatKoreanCurrency(b, settings.appendJeong)}</p>
<p style="margin:0 0 3pt 0;">2. 기지출액: ${formatKoreanCurrency(s, settings.appendJeong)}</p>
<p style="margin:0 0 3pt 0;font-weight:700;"><strong>3. 소 요 액: ${formatKoreanCurrency(r, settings.appendJeong)}</strong></p>
<p style="margin:0;">4. 지출잔액: ${formatKoreanCurrency(diff, settings.appendJeong)}</p>
</div>`;

    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      try {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([html], { type: 'text/html' }),
            'text/plain': new Blob([plain], { type: 'text/plain' }),
          }),
        ]);
        onNotify('3번 소요액 굵게 서식을 포함해 복사했습니다!');
        return;
      } catch {
        // fallback below
      }
    }
    await navigator.clipboard.writeText(plain);
    onNotify('전체 내역이 클립보드에 복사되었습니다!');
  };

  const resetAll = () => {
    setSelectedBudgetId('');
    setBudgetStr('');
    setSpentStr('');
    setRequiredStr('');
  };

  return (
    <>
      <header className="page-header">
        <div className="page-title-group">
          <h1>빠른 금액 한글 변환기</h1>
          <p>기존 v1.1 변환기의 빠르고 간편한 사용성을 그대로 유지하며 BigInt 정밀도와 기안문 연동을 더했습니다.</p>
        </div>

        <div className="header-actions">
          <label className="toggle-label">
            <input
              type="checkbox"
              checked={settings.appendJeong}
              onChange={(e) => onUpdateSettings({ appendJeong: e.target.checked })}
            />
            <span>&apos;정(正)&apos; 붙이기 (예: 금일만원정)</span>
          </label>
          <select
            className="select"
            style={{ width: 'auto' }}
            value={settings.budgetLabelStyle}
            onChange={(e) =>
              onUpdateSettings({
                budgetLabelStyle: e.target.value as AppSettings['budgetLabelStyle'],
              })
            }
            aria-label="1번 항목명 선택"
          >
            <option value="예 산 액">1. 예 산 액</option>
            <option value="사업예산">1. 사업예산</option>
          </select>
        </div>
      </header>

      <div className="page-body">
        <div className="converter-shell">
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">사업예산 · 잔액 즉시 계산</h2>
              {budgets.length > 0 && (
                <select
                  className="select"
                  style={{ width: 'auto', maxWidth: 260, padding: '6px 10px', fontSize: '0.82rem' }}
                  value={selectedBudgetId}
                  onChange={(e) => handleLoadBudget(e.target.value)}
                  aria-label="등록된 예산 불러오기"
                >
                  <option value="">등록된 예산 불러오기...</option>
                  {budgets.map((b) => (
                    <option key={b.id} value={b.id}>
                      [{b.fiscalYear}년] {b.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {/* 1. 사업예산 / 예 산 액 */}
              <div className="form-field">
                <label className="form-label" htmlFor="conv-budget">{settings.budgetLabelStyle}</label>
                <div className="money-input-wrap">
                  <input
                    id="conv-budget"
                    type="text"
                    inputMode="numeric"
                    className="input input-money"
                    style={{ fontSize: '1.1rem', padding: '11px 36px 11px 14px' }}
                    placeholder="0"
                    value={budgetStr}
                    onChange={(e) => {
                      setSelectedBudgetId('');
                      handleInput(setBudgetStr, e.target.value);
                    }}
                  />
                  <span className="money-unit">원</span>
                </div>
                <div
                  className={`korean-chip num ${budgetVal !== null ? 'clickable' : ''}`}
                  onClick={() => copySingle(budgetVal)}
                  title={budgetVal !== null ? '클릭하여 복사' : undefined}
                >
                  <span>
                    {budgetVal !== null
                      ? formatKoreanCurrency(budgetVal, settings.appendJeong)
                      : '금액을 입력하면 한글로 변환됩니다.'}
                  </span>
                  {budgetVal !== null && <span className="tag">복사</span>}
                </div>
              </div>

              {/* 2. 기지출액 */}
              <div className="form-field">
                <label className="form-label" htmlFor="conv-spent">기지출액</label>
                <div className="money-input-wrap">
                  <input
                    id="conv-spent"
                    type="text"
                    inputMode="numeric"
                    className="input input-money"
                    style={{ fontSize: '1.1rem', padding: '11px 36px 11px 14px' }}
                    placeholder="0"
                    value={spentStr}
                    onChange={(e) => handleInput(setSpentStr, e.target.value)}
                  />
                  <span className="money-unit">원</span>
                </div>
                <div
                  className={`korean-chip num ${spentVal !== null ? 'clickable' : ''}`}
                  onClick={() => copySingle(spentVal)}
                  title={spentVal !== null ? '클릭하여 복사' : undefined}
                >
                  <span>
                    {spentVal !== null
                      ? formatKoreanCurrency(spentVal, settings.appendJeong)
                      : '금액을 입력하면 한글로 변환됩니다.'}
                  </span>
                  {spentVal !== null && <span className="tag">복사</span>}
                </div>
              </div>

              {/* 3. 소요액 */}
              <div className="form-field">
                <label className="form-label" htmlFor="conv-required">소요액</label>
                <div className="money-input-wrap">
                  <input
                    id="conv-required"
                    type="text"
                    inputMode="numeric"
                    className="input input-money"
                    style={{ fontSize: '1.1rem', padding: '11px 36px 11px 14px' }}
                    placeholder="0"
                    value={requiredStr}
                    onChange={(e) => handleInput(setRequiredStr, e.target.value)}
                  />
                  <span className="money-unit">원</span>
                </div>
                <div
                  className={`korean-chip num ${requiredVal !== null ? 'clickable' : ''}`}
                  onClick={() => copySingle(requiredVal)}
                  title={requiredVal !== null ? '클릭하여 복사' : undefined}
                >
                  <span>
                    {requiredVal !== null
                      ? formatKoreanCurrency(requiredVal, settings.appendJeong)
                      : '금액을 입력하면 한글로 변환됩니다.'}
                  </span>
                  {requiredVal !== null && <span className="tag">복사</span>}
                </div>
              </div>

              {/* 4. 지출잔액 */}
              <div className={`converter-balance-card ${isOverBudget ? 'over' : ''}`}>
                <div className="form-field">
                  <label className="form-label" htmlFor="conv-balance">
                    지출잔액 ({settings.budgetLabelStyle} - 기지출액 - 소요액)
                  </label>
                  <div className="money-input-wrap">
                    <input
                      id="conv-balance"
                      type="text"
                      className="input input-money"
                      style={{
                        fontSize: '1.18rem',
                        padding: '11px 36px 11px 14px',
                        color: isOverBudget ? 'var(--danger)' : 'var(--accent)',
                      }}
                      value={balanceVal !== null ? formatWithCommas(balanceVal) : ''}
                      placeholder="0"
                      readOnly
                    />
                    <span className="money-unit">원</span>
                  </div>
                  <div
                    className={`korean-chip num ${isOverBudget ? 'danger' : ''} ${balanceVal !== null ? 'clickable' : ''}`}
                    style={{ background: '#ffffff' }}
                    onClick={() => copySingle(balanceVal)}
                  >
                    <span>
                      {balanceVal !== null
                        ? formatKoreanCurrency(balanceVal, settings.appendJeong)
                        : '자동으로 계산됩니다.'}
                    </span>
                    {balanceVal !== null && <span className="tag">복사</span>}
                  </div>
                  {isOverBudget && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        color: 'var(--danger)',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        marginTop: 4,
                      }}
                    >
                      <AlertTriangle size={15} />
                      <span>주의: 기지출액과 소요액의 합계가 사업예산을 초과했습니다!</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="action-bar-grid">
                <button type="button" className="btn btn-primary" onClick={copyAllRich}>
                  <ClipboardCopy size={15} />
                  <span>서식 포함 복사 (3.소요액 굵게)</span>
                </button>
                <button type="button" className="btn btn-secondary" onClick={copyAllPlain}>
                  <Copy size={15} />
                  <span>전체 내역 텍스트 복사</span>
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
                  <ArrowRight size={15} />
                  <span>이 금액으로 기안문 작성</span>
                </button>
                <button type="button" className="btn btn-secondary" onClick={resetAll}>
                  <RotateCcw size={15} />
                  <span>초기화</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

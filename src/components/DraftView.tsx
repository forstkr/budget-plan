import {
  BookmarkPlus,
  Check,
  ChevronDown,
  Copy,
  ListOrdered,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  AppSettings,
  BudgetItem,
  DraftState,
  DraftTemplate,
  ExpenseRecord,
} from '../types';
import {
  buildStructuredDraft,
  copyRichDraftToClipboard,
  type RenderedDraftInput,
} from '../utils/draftFormatter';
import {
  formatFourLineSummary,
  formatKoreanCurrency,
  formatWithCommas,
  parseBigIntOrNull,
  sanitizeNumericInput,
} from '../utils/koreanCurrency';

const MANUAL_BUDGET_KEY = '__manual__';
const EMPTY_PHRASE_KEY = '__none__';

interface DraftViewProps {
  draft: DraftState;
  budgets: BudgetItem[];
  spentByBudget: Record<string, number>;
  templates: DraftTemplate[];
  settings: AppSettings;
  onChangeDraft: (updater: (prev: DraftState) => DraftState) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSaveCustomTemplate: (tpl: Omit<DraftTemplate, 'id' | 'isBuiltIn'>) => void;
  onDeleteCustomTemplate: (templateId: string) => void;
  onCommitExpense: (expense: Omit<ExpenseRecord, 'id' | 'createdAt'>) => void;
  onNotify: (msg: string) => void;
}

export function DraftView({
  draft,
  budgets,
  spentByBudget,
  templates,
  settings,
  onChangeDraft,
  onUpdateSettings,
  onSaveCustomTemplate,
  onDeleteCustomTemplate,
  onCommitExpense,
  onNotify,
}: DraftViewProps) {
  const [newPhraseName, setNewPhraseName] = useState('');

  const builtInTemplates = useMemo(
    () => templates.filter((t) => t.isBuiltIn),
    [templates],
  );
  const customTemplates = useMemo(
    () => templates.filter((t) => !t.isBuiltIn),
    [templates],
  );

  const linkedBudget = useMemo(
    () => budgets.find((b) => b.id === draft.budgetId) ?? null,
    [budgets, draft.budgetId],
  );

  const manualBudgetParsed = useMemo(
    () => parseBigIntOrNull(draft.manualBudgetAmount),
    [draft.manualBudgetAmount],
  );
  const manualSpentParsed = useMemo(
    () => parseBigIntOrNull(draft.manualSpentAmount),
    [draft.manualSpentAmount],
  );
  const requiredParsed = useMemo(
    () => parseBigIntOrNull(draft.requiredAmount),
    [draft.requiredAmount],
  );

  const budgetAmount: bigint = linkedBudget
    ? BigInt(Math.trunc(linkedBudget.budgetAmount))
    : (manualBudgetParsed ?? 0n);
  const spentAmount: bigint = linkedBudget
    ? BigInt(Math.trunc(spentByBudget[linkedBudget.id] ?? 0))
    : (manualSpentParsed ?? 0n);
  const requiredAmount: bigint = requiredParsed ?? 0n;

  const renderedInput: RenderedDraftInput = useMemo(
    () => ({
      title: draft.title,
      introText: draft.introText,
      budgetAmount,
      spentAmount,
      requiredAmount,
      detailLabel: draft.detailLabel,
      detailContent: draft.detailContent,
      accountCode: draft.accountCode,
      settings,
    }),
    [draft, budgetAmount, spentAmount, requiredAmount, settings],
  );

  const structured = useMemo(() => buildStructuredDraft(renderedInput), [renderedInput]);

  const handleSelectPhrase = (selectedVal: string) => {
    if (!selectedVal || selectedVal === EMPTY_PHRASE_KEY) {
      onChangeDraft((prev) => ({
        ...prev,
        templateId: '',
        introText: '',
      }));
      return;
    }

    const tpl = templates.find((t) => t.id === selectedVal);
    if (!tpl) return;

    onChangeDraft((prev) => ({
      ...prev,
      templateId: tpl.id,
      title: tpl.titleTemplate || prev.title,
      introText: tpl.introText,
      detailLabel: tpl.detailLabel,
      detailContent: tpl.detailDefault,
    }));
    onNotify(`'${tpl.name}' 문구를 적용했습니다.`);
  };

  const handleSelectBudget = (selectedVal: string) => {
    const budgetId = !selectedVal || selectedVal === MANUAL_BUDGET_KEY ? '' : selectedVal;
    const found = budgets.find((b) => b.id === budgetId);
    onChangeDraft((prev) => ({
      ...prev,
      budgetId,
      accountCode: found ? found.accountCode : prev.accountCode,
      manualBudgetAmount: found ? formatWithCommas(found.budgetAmount) : prev.manualBudgetAmount,
      manualSpentAmount: found
        ? formatWithCommas(spentByBudget[found.id] ?? 0)
        : prev.manualSpentAmount,
    }));
  };

  const handleMoneyInput = (
    field: 'manualBudgetAmount' | 'manualSpentAmount' | 'requiredAmount',
    raw: string,
  ) => {
    const clean = sanitizeNumericInput(raw);
    onChangeDraft((prev) => ({
      ...prev,
      [field]: clean ? formatWithCommas(clean) : '',
    }));
  };

  const copySingleAmount = async (val: bigint) => {
    try {
      const text = formatKoreanCurrency(val);
      await navigator.clipboard.writeText(text);
      onNotify(`복사 완료: ${text}`);
    } catch {
      onNotify('복사에 실패했습니다.');
    }
  };

  const handleCopyRich = async () => {
    try {
      const mode = await copyRichDraftToClipboard(renderedInput);
      onNotify(
        mode === 'rich'
          ? '서식 포함(돋움체 12pt · 줄 간격 160%)으로 복사했습니다.'
          : '기안문 본문을 복사했습니다.',
      );
    } catch {
      onNotify('복사에 실패했습니다.');
    }
  };

  const handleCopyFourLines = async () => {
    try {
      const text = formatFourLineSummary({
        budget: budgetAmount,
        spent: spentAmount,
        required: requiredAmount,
        budgetLabel: settings.budgetLabelStyle,
      });
      await navigator.clipboard.writeText(text);
      onNotify('1~4번 금액 내역을 복사했습니다.');
    } catch {
      onNotify('복사에 실패했습니다.');
    }
  };

  const handleReset = () => {
    onChangeDraft((prev) => ({
      ...prev,
      templateId: '',
      title: '',
      introText: '',
      manualBudgetAmount: linkedBudget ? prev.manualBudgetAmount : '',
      manualSpentAmount: linkedBudget ? prev.manualSpentAmount : '',
      requiredAmount: '',
      detailLabel: '',
      detailContent: '',
      accountCode: linkedBudget ? linkedBudget.accountCode : '',
    }));
    onNotify('입력 내용을 초기화했습니다.');
  };

  const handleCommitToExpenses = () => {
    if (!linkedBudget) {
      onNotify('예산 항목을 먼저 선택해 주세요.');
      return;
    }
    if (requiredAmount <= 0n) {
      onNotify('0원보다 큰 소요액을 입력해 주세요.');
      return;
    }
    if (requiredAmount > BigInt(Number.MAX_SAFE_INTEGER)) {
      onNotify('지출 반영 가능한 최대 금액을 초과했습니다.');
      return;
    }

    const fallbackTitle =
      draft.title.trim() ||
      draft.introText.trim().slice(0, 40) ||
      `${linkedBudget.name} 지출`;

    onCommitExpense({
      budgetId: linkedBudget.id,
      date: new Date().toISOString().slice(0, 10),
      title: fallbackTitle,
      amount: Number(requiredAmount),
      vendor: '',
      paymentMethod: '법인카드',
      status: '완료',
      detailText: draft.detailContent.trim() || '붙임 참조',
      attachments: [],
      memo: '',
    });

    onChangeDraft((prev) => ({ ...prev, requiredAmount: '' }));
  };

  const handleSavePhrase = () => {
    const trimmed = newPhraseName.trim();
    if (!trimmed) return;
    if (!draft.introText.trim()) {
      onNotify('저장할 본문 첫 문장을 먼저 입력해 주세요.');
      return;
    }
    onSaveCustomTemplate({
      name: trimmed,
      category: '사용자',
      titleTemplate: draft.title,
      introText: draft.introText.trim(),
      detailLabel: draft.detailLabel || '구입내역',
      detailDefault: draft.detailContent || '붙임 참조',
    });
    setNewPhraseName('');
  };

  const overAmount = structured.balance < 0n ? -structured.balance : 0n;

  return (
    <div className="studio-frame">
      <div className="studio-grid">
        {/* Left Focused Input Card (356px) */}
        <section className="surface-card studio-panel no-print" aria-label="금액 및 본문 입력">
          <div className="studio-panel-header">
            <h2 className="studio-panel-title">금액 · 본문 입력</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleReset}>
              <RotateCcw size={14} />
              <span>초기화</span>
            </button>
          </div>

          <label className="field">
            <span className="field-label">연동 예산</span>
            <select
              className="select"
              value={draft.budgetId || MANUAL_BUDGET_KEY}
              onChange={(e) => handleSelectBudget(e.target.value)}
            >
              <option value={MANUAL_BUDGET_KEY}>직접 입력 (금액 변환)</option>
              {budgets.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>

          {!linkedBudget ? (
            <div className="studio-stack">
              <div className="field">
                <label htmlFor="manual-budget" className="field-label">
                  예산액
                </label>
                <div className="input-group">
                  <input
                    id="manual-budget"
                    type="text"
                    inputMode="numeric"
                    className="input money-input"
                    placeholder="0"
                    value={draft.manualBudgetAmount}
                    onChange={(e) => handleMoneyInput('manualBudgetAmount', e.target.value)}
                  />
                  <span className="input-addon">원</span>
                </div>
                {manualBudgetParsed !== null && (
                  <button
                    type="button"
                    className="copy-chip-btn"
                    onClick={() => copySingleAmount(manualBudgetParsed)}
                  >
                    <Copy size={12} />
                    <span>{formatKoreanCurrency(manualBudgetParsed)}</span>
                  </button>
                )}
              </div>

              <div className="field">
                <label htmlFor="manual-spent" className="field-label">
                  기지출액
                </label>
                <div className="input-group">
                  <input
                    id="manual-spent"
                    type="text"
                    inputMode="numeric"
                    className="input money-input"
                    placeholder="0"
                    value={draft.manualSpentAmount}
                    onChange={(e) => handleMoneyInput('manualSpentAmount', e.target.value)}
                  />
                  <span className="input-addon">원</span>
                </div>
                {manualSpentParsed !== null && (
                  <button
                    type="button"
                    className="copy-chip-btn"
                    onClick={() => copySingleAmount(manualSpentParsed)}
                  >
                    <Copy size={12} />
                    <span>{formatKoreanCurrency(manualSpentParsed)}</span>
                  </button>
                )}
              </div>

              <div className="field">
                <label htmlFor="manual-required" className="field-label">
                  소요액
                </label>
                <div className="input-group">
                  <input
                    id="manual-required"
                    type="text"
                    inputMode="numeric"
                    className="input money-input"
                    placeholder="0"
                    value={draft.requiredAmount}
                    onChange={(e) => handleMoneyInput('requiredAmount', e.target.value)}
                  />
                  <span className="input-addon">원</span>
                </div>
                {requiredParsed !== null && (
                  <button
                    type="button"
                    className="copy-chip-btn"
                    onClick={() => copySingleAmount(requiredParsed)}
                  >
                    <Copy size={12} />
                    <span>{formatKoreanCurrency(requiredParsed)}</span>
                  </button>
                )}
              </div>

              <div className="studio-balance-strip">
                <div className="studio-balance-row">
                  <span className="meta-key">지출잔액</span>
                  {structured.isOverBudget && <span className="badge-error">초과</span>}
                </div>
                <div className={`studio-balance-val ${structured.isOverBudget ? 'over' : ''}`}>
                  {formatWithCommas(structured.balance)}원
                </div>
                <button
                  type="button"
                  className="copy-chip-btn"
                  onClick={() => copySingleAmount(structured.balance)}
                >
                  <Copy size={12} />
                  <span>{formatKoreanCurrency(structured.balance)}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="studio-stack">
              <div className="studio-balance-strip">
                <div className="studio-balance-row">
                  <span className="meta-key">지출 후 잔액</span>
                  <div className="hero-actions">
                    <span className={`studio-balance-val ${structured.isOverBudget ? 'over' : ''}`}>
                      {formatWithCommas(structured.balance)}원
                    </span>
                    {structured.isOverBudget && <span className="badge-error">초과</span>}
                  </div>
                </div>
                <div className="studio-balance-sub">
                  <span>예산 {formatWithCommas(budgetAmount)}원</span>
                  <span>기지출 {formatWithCommas(spentAmount)}원</span>
                </div>
              </div>

              <div className="field">
                <label htmlFor="linked-required" className="field-label">
                  소요액
                </label>
                <div className="input-group">
                  <input
                    id="linked-required"
                    type="text"
                    inputMode="numeric"
                    className="input input-lg money-input"
                    placeholder="0"
                    value={draft.requiredAmount}
                    onChange={(e) => handleMoneyInput('requiredAmount', e.target.value)}
                  />
                  <span className="input-addon">원</span>
                </div>
              </div>
            </div>
          )}

          <hr className="divider" />

          {/* Opening Sentence + Phrase Listbox */}
          <div className="field">
            <div className="field-label-row">
              <label htmlFor="draft-intro" className="field-label">
                본문 첫 문장
              </label>
              <select
                className="select select-sm phrase-select"
                aria-label="자주 쓰는 문구"
                value={draft.templateId || EMPTY_PHRASE_KEY}
                onChange={(e) => handleSelectPhrase(e.target.value)}
              >
                <option value={EMPTY_PHRASE_KEY}>문구 없음 (직접 입력)</option>
                {builtInTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name}
                  </option>
                ))}
                {customTemplates.length > 0 && (
                  <optgroup label="내 저장 문구">
                    {customTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
            <textarea
              id="draft-intro"
              className="textarea"
              rows={2}
              placeholder="문구를 고르거나 직접 입력하세요. 비우면 1번 항목부터 출력됩니다."
              value={draft.introText}
              onChange={(e) => onChangeDraft((p) => ({ ...p, introText: e.target.value }))}
            />
          </div>

          <hr className="divider" />

          {/* Secondary Settings Collapsible */}
          <details className="collapsible">
            <summary className="collapsible-summary">
              <span>세부 항목 설정</span>
              <ChevronDown size={15} className="collapsible-chevron" />
            </summary>

            <div className="collapsible-body">
              <label className="field">
                <span className="field-label">지출 건명</span>
                <p className="field-desc">
                  지출 내역에 반영할 때 건명으로만 사용되며 기안문 본문에는 출력되지 않습니다.
                </p>
                <input
                  type="text"
                  className="input"
                  placeholder="예: PC 유지보수 부품 및 소모품 구입"
                  value={draft.title}
                  onChange={(e) => onChangeDraft((p) => ({ ...p, title: e.target.value }))}
                />
              </label>

              <div className="grid-2">
                <label className="field">
                  <span className="field-label">5번 항목명</span>
                  <input
                    type="text"
                    className="input"
                    placeholder="구입내역"
                    value={draft.detailLabel}
                    onChange={(e) => onChangeDraft((p) => ({ ...p, detailLabel: e.target.value }))}
                  />
                </label>
                <label className="field">
                  <span className="field-label">5번 내용</span>
                  <input
                    type="text"
                    className="input"
                    placeholder="붙임 참조"
                    value={draft.detailContent}
                    onChange={(e) =>
                      onChangeDraft((p) => ({ ...p, detailContent: e.target.value }))
                    }
                  />
                </label>
              </div>

              <label className="field">
                <span className="field-label">6번 예산과목</span>
                <textarea
                  className="textarea"
                  placeholder="비워 두면 6번 항목이 생략됩니다."
                  rows={2}
                  value={draft.accountCode}
                  onChange={(e) => onChangeDraft((p) => ({ ...p, accountCode: e.target.value }))}
                />
              </label>

              <label className="field">
                <span className="field-label">1번 항목명</span>
                <select
                  className="select"
                  value={settings.budgetLabelStyle}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '예 산 액' || val === '사업예산') {
                      onUpdateSettings({ budgetLabelStyle: val });
                    }
                  }}
                >
                  <option value="예 산 액">예 산 액</option>
                  <option value="사업예산">사업예산</option>
                </select>
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={settings.boldRequiredAmount}
                  onChange={(e) => onUpdateSettings({ boldRequiredAmount: e.target.checked })}
                />
                <span>3. 소 요 액 굵게 강조</span>
              </label>

              <div className="studio-stack">
                <div className="save-phrase-row">
                  <label className="field">
                    <span className="field-label">현재 첫 문장을 목록에 저장</span>
                    <input
                      type="text"
                      className="input"
                      placeholder="문구 이름 (예: 사무용품 구매)"
                      value={newPhraseName}
                      onChange={(e) => setNewPhraseName(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={!newPhraseName.trim()}
                    onClick={handleSavePhrase}
                  >
                    <BookmarkPlus size={15} />
                    <span>저장</span>
                  </button>
                </div>

                {customTemplates.length > 0 && (
                  <ul className="saved-list">
                    {customTemplates.map((tpl) => (
                      <li key={tpl.id} className="saved-list-item">
                        <span>{tpl.name}</span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm btn-icon"
                          aria-label="삭제"
                          title="저장 문구 삭제"
                          onClick={() => {
                            if (window.confirm(`'${tpl.name}' 저장 문구를 삭제할까요?`)) {
                              onDeleteCustomTemplate(tpl.id);
                            }
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </details>
        </section>

        {/* Right Focused Live Document Studio (~584px) */}
        <section className="studio-preview-col" aria-label="기안문 본문 미리보기 영역">
          <div className="preview-toolbar no-print">
            <span className="preview-toolbar-label">기안문 미리보기</span>

            <div className="preview-toolbar-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleCopyFourLines}>
                <ListOrdered size={14} />
                <span>1~4번만 복사</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!linkedBudget || requiredAmount <= 0n}
                onClick={handleCommitToExpenses}
              >
                <Check size={14} />
                <span>지출 반영</span>
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleCopyRich}>
                <Copy size={14} />
                <span>서식 복사</span>
              </button>
            </div>
          </div>

          {structured.isOverBudget && (
            <div className="banner banner-error no-print" role="alert">
              <div className="banner-title">
                예산을 {formatWithCommas(overAmount)}원 초과했습니다.
              </div>
            </div>
          )}

          <div className="surface-card doc-paper">
            <article aria-label="기안문 본문 미리보기">
              {structured.introLines.length > 0 && (
                <p className="doc-intro">{structured.introLines.join('\n')}</p>
              )}

              <div className="doc-items">
                {structured.items.map((item) => (
                  <div key={item.number} className={`doc-item ${item.isBold ? 'bold' : ''}`}>
                    <span className="doc-item-key">
                      {item.number}. {item.label}:
                    </span>
                    <span className="doc-item-val">{item.content}</span>
                  </div>
                ))}
              </div>
            </article>

            <footer className="doc-paper-footer" aria-hidden="true">
              <span>서식 규격 · 돋움체 12pt · 줄 간격 160%</span>
              <span>온나라 · 웹한글 붙여넣기 지원</span>
            </footer>
          </div>
        </section>
      </div>
    </div>
  );
}

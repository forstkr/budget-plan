import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  ClipboardCopy,
  Copy,
  FileDown,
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
  buildPlainTextDraft,
  buildStructuredDraft,
  copyRichDraftToClipboard,
  type RenderedDraftInput,
} from '../utils/draftFormatter';
import { downloadDraftHwpx } from '../utils/hwpxGenerator';
import {
  formatFourLineSummary,
  formatKoreanCurrency,
  formatWithCommas,
  parseBigIntOrNull,
  sanitizeNumericInput,
} from '../utils/koreanCurrency';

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
  const [isGeneratingHwpx, setIsGeneratingHwpx] = useState(false);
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

  const handleSelectPhrase = (templateId: string) => {
    if (!templateId) {
      onChangeDraft((prev) => ({
        ...prev,
        templateId: '',
        introText: '',
      }));
      return;
    }

    const tpl = templates.find((t) => t.id === templateId);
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

  const handleSelectBudget = (budgetId: string) => {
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
      const text = formatKoreanCurrency(val, settings.appendJeong);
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
          ? '서식 포함(돋움체 12pt · 굵게 유지)으로 복사했습니다.'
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
        appendJeong: settings.appendJeong,
        budgetLabel: settings.budgetLabelStyle,
      });
      await navigator.clipboard.writeText(text);
      onNotify('1~4번 금액 내역을 복사했습니다.');
    } catch {
      onNotify('복사에 실패했습니다.');
    }
  };

  const handleCopyPlain = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextDraft(renderedInput));
      onNotify('본문 텍스트를 복사했습니다.');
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

  const handleDownloadHwpx = async () => {
    setIsGeneratingHwpx(true);
    try {
      const filename = await downloadDraftHwpx(renderedInput);
      onNotify(`한/글(.hwpx) 저장 완료: ${filename}`);
    } catch {
      onNotify('HWPX 파일 생성 중 오류가 발생했습니다.');
    } finally {
      setIsGeneratingHwpx(false);
    }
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

    const expenseTitle =
      draft.title.trim() ||
      draft.introText.trim().slice(0, 40) ||
      `${linkedBudget.name} 지출`;

    onCommitExpense({
      budgetId: linkedBudget.id,
      date: new Date().toISOString().slice(0, 10),
      title: expenseTitle,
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
    const trimmedName = newPhraseName.trim();
    if (!trimmedName) return;
    if (!draft.introText.trim()) {
      onNotify('저장할 본문 첫 문장을 먼저 입력해 주세요.');
      return;
    }
    onSaveCustomTemplate({
      name: trimmedName,
      category: '사용자',
      titleTemplate: draft.title.trim() || trimmedName,
      introText: draft.introText.trim(),
      detailLabel: draft.detailLabel.trim() || '구입내역',
      detailDefault: draft.detailContent.trim() || '붙임 참조',
    });
    setNewPhraseName('');
  };

  const overAmount = structured.balance < 0n ? -structured.balance : 0n;

  return (
    <div className="page-wrap">
      <div className="draft-grid">
        {/* Left: Minimal 3-Block Input Form */}
        <section className="card stack-md no-print">
          {/* Block 1: Linked Budget + Amount Inputs */}
          <div className="stack-md">
            <div className="field">
              <label className="field-label" htmlFor="draft-budget-select">연동 예산</label>
              <select
                id="draft-budget-select"
                className="select"
                value={draft.budgetId}
                onChange={(e) => handleSelectBudget(e.target.value)}
              >
                <option value="">직접 입력 (금액 변환)</option>
                {budgets.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} (잔액 {formatWithCommas(b.budgetAmount - (spentByBudget[b.id] ?? 0))}원)
                  </option>
                ))}
              </select>
            </div>

            {!linkedBudget ? (
              <>
                <div className="field">
                  <label className="field-label" htmlFor="draft-manual-budget">
                    {settings.budgetLabelStyle}
                  </label>
                  <div className="money-wrap">
                    <input
                      id="draft-manual-budget"
                      type="text"
                      inputMode="numeric"
                      className="input input-money"
                      placeholder="0"
                      value={draft.manualBudgetAmount}
                      onChange={(e) => handleMoneyInput('manualBudgetAmount', e.target.value)}
                    />
                    <span className="money-unit">원</span>
                  </div>
                  {manualBudgetParsed !== null && (
                    <button
                      type="button"
                      className="kor-copy-btn num"
                      onClick={() => copySingleAmount(manualBudgetParsed)}
                    >
                      <span>{formatKoreanCurrency(manualBudgetParsed, settings.appendJeong)}</span>
                      <span className="kor-copy-hint">클릭 복사</span>
                    </button>
                  )}
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="draft-manual-spent">기지출액</label>
                  <div className="money-wrap">
                    <input
                      id="draft-manual-spent"
                      type="text"
                      inputMode="numeric"
                      className="input input-money"
                      placeholder="0"
                      value={draft.manualSpentAmount}
                      onChange={(e) => handleMoneyInput('manualSpentAmount', e.target.value)}
                    />
                    <span className="money-unit">원</span>
                  </div>
                  {manualSpentParsed !== null && (
                    <button
                      type="button"
                      className="kor-copy-btn num"
                      onClick={() => copySingleAmount(manualSpentParsed)}
                    >
                      <span>{formatKoreanCurrency(manualSpentParsed, settings.appendJeong)}</span>
                      <span className="kor-copy-hint">클릭 복사</span>
                    </button>
                  )}
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="draft-required">소 요 액</label>
                  <div className="money-wrap">
                    <input
                      id="draft-required"
                      type="text"
                      inputMode="numeric"
                      className="input input-money"
                      placeholder="0"
                      value={draft.requiredAmount}
                      onChange={(e) => handleMoneyInput('requiredAmount', e.target.value)}
                    />
                    <span className="money-unit">원</span>
                  </div>
                  {requiredParsed !== null && (
                    <button
                      type="button"
                      className="kor-copy-btn num"
                      onClick={() => copySingleAmount(requiredParsed)}
                    >
                      <span>{formatKoreanCurrency(requiredParsed, settings.appendJeong)}</span>
                      <span className="kor-copy-hint">클릭 복사</span>
                    </button>
                  )}
                </div>

                <div className={`balance-panel ${structured.isOverBudget ? 'over' : ''}`}>
                  <div className="field-label">지출잔액 (자동 계산)</div>
                  <div className="balance-num num">{formatWithCommas(structured.balance)}원</div>
                  <button
                    type="button"
                    className={`kor-copy-btn num ${structured.isOverBudget ? 'danger' : ''}`}
                    style={{ background: 'rgba(255, 255, 255, 0.72)' }}
                    onClick={() => copySingleAmount(structured.balance)}
                  >
                    <span>{formatKoreanCurrency(structured.balance, settings.appendJeong)}</span>
                    <span className="kor-copy-hint">클릭 복사</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="linked-budget-summary">
                  <div>
                    <div className="linked-metric-label">{settings.budgetLabelStyle}</div>
                    <div className="linked-metric-val num">{formatWithCommas(budgetAmount)}원</div>
                  </div>
                  <div>
                    <div className="linked-metric-label">기지출액</div>
                    <div className="linked-metric-val num">{formatWithCommas(spentAmount)}원</div>
                  </div>
                  <div>
                    <div className="linked-metric-label">지출잔액</div>
                    <div
                      className={`linked-metric-val num ${
                        structured.isOverBudget ? 'danger' : 'success'
                      }`}
                    >
                      {formatWithCommas(structured.balance)}원
                    </div>
                  </div>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="draft-required">소 요 액</label>
                  <div className="money-wrap">
                    <input
                      id="draft-required"
                      type="text"
                      inputMode="numeric"
                      className="input input-money"
                      placeholder="0"
                      value={draft.requiredAmount}
                      onChange={(e) => handleMoneyInput('requiredAmount', e.target.value)}
                    />
                    <span className="money-unit">원</span>
                  </div>
                  <button
                    type="button"
                    className={`kor-copy-btn num ${structured.isOverBudget ? 'danger' : ''}`}
                    onClick={() => copySingleAmount(requiredAmount)}
                  >
                    <span>
                      {formatKoreanCurrency(requiredAmount, settings.appendJeong)} · 잔액{' '}
                      {formatWithCommas(structured.balance)}원
                    </span>
                    <span className="kor-copy-hint">클릭 복사</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Block 2: First Sentence + Preset Phrase Listbox */}
          <div className="field">
            <div className="field-head-row">
              <label className="field-label" htmlFor="draft-intro">본문 첫 문장</label>
              <select
                id="draft-phrase-select"
                className="select select-compact"
                aria-label="자주 쓰는 문구"
                value={draft.templateId}
                onChange={(e) => handleSelectPhrase(e.target.value)}
              >
                <option value="">선택 안 함(직접 입력/생략)</option>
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
              placeholder="자주 쓰는 문구를 고르거나 직접 입력하세요. 비워 두면 1번 항목부터 바로 출력됩니다."
              value={draft.introText}
              onChange={(e) => onChangeDraft((p) => ({ ...p, introText: e.target.value }))}
            />
          </div>

          {/* Block 3: Progressive Disclosure Secondary Settings */}
          <details className="details-box">
            <summary>세부 설정 (파일명 · 5~6번 항목 · 표기 · 문구 저장)</summary>
            <div className="details-content">
              <div className="field">
                <label className="field-label" htmlFor="draft-title">
                  지출 건명 (파일명, 본문 미출력)
                </label>
                <input
                  id="draft-title"
                  type="text"
                  className="input"
                  placeholder="예: PC 유지보수를 위한 부품 및 소모품 구입 건의"
                  value={draft.title}
                  onChange={(e) => onChangeDraft((p) => ({ ...p, title: e.target.value }))}
                />
                <p className="field-hint">
                  지출 반영 건명과 HWPX 저장 파일명으로만 사용됩니다.
                </p>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor="draft-detail-label">5번 항목명</label>
                  <input
                    id="draft-detail-label"
                    type="text"
                    className="input"
                    placeholder="구입내역"
                    value={draft.detailLabel}
                    onChange={(e) => onChangeDraft((p) => ({ ...p, detailLabel: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="draft-detail-content">5번 내용</label>
                  <input
                    id="draft-detail-content"
                    type="text"
                    className="input"
                    placeholder="붙임 참조"
                    value={draft.detailContent}
                    onChange={(e) => onChangeDraft((p) => ({ ...p, detailContent: e.target.value }))}
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="draft-account">6번 예산과목</label>
                <textarea
                  id="draft-account"
                  className="textarea"
                  rows={2}
                  placeholder="비워 두면 6번 항목이 생략됩니다."
                  value={draft.accountCode}
                  onChange={(e) => onChangeDraft((p) => ({ ...p, accountCode: e.target.value }))}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="draft-label1">1번 항목명</label>
                <select
                  id="draft-label1"
                  className="select"
                  value={settings.budgetLabelStyle}
                  onChange={(e) =>
                    onUpdateSettings({
                      budgetLabelStyle: e.target.value as AppSettings['budgetLabelStyle'],
                    })
                  }
                >
                  <option value="예 산 액">예 산 액</option>
                  <option value="사업예산">사업예산</option>
                </select>
              </div>

              <label className="check-label">
                <input
                  type="checkbox"
                  checked={settings.appendJeong}
                  onChange={(e) => onUpdateSettings({ appendJeong: e.target.checked })}
                />
                <span>한글 금액 뒤에 &apos;정(正)&apos; 붙이기</span>
              </label>

              <label className="check-label">
                <input
                  type="checkbox"
                  checked={settings.boldRequiredAmount}
                  onChange={(e) => onUpdateSettings({ boldRequiredAmount: e.target.checked })}
                />
                <span>3. 소 요 액 굵게 강조</span>
              </label>

              <div className="field" style={{ paddingTop: 4 }}>
                <span className="field-label">현재 첫 문장을 리스트박스에 저장</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="input"
                    placeholder="문구 이름 입력 (예: 사무용품 구매)"
                    value={newPhraseName}
                    onChange={(e) => setNewPhraseName(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleSavePhrase}
                    disabled={!newPhraseName.trim()}
                  >
                    <BookmarkPlus size={17} />
                    <span>저장</span>
                  </button>
                </div>

                {customTemplates.length > 0 && (
                  <div className="saved-phrase-list" style={{ marginTop: 8 }}>
                    {customTemplates.map((tpl) => (
                      <div key={tpl.id} className="saved-phrase-item">
                        <span className="saved-phrase-name">{tpl.name}</span>
                        <button
                          type="button"
                          className="btn btn-danger-text btn-sm"
                          onClick={() => {
                            if (window.confirm(`'${tpl.name}' 저장 문구를 삭제할까요?`)) {
                              onDeleteCustomTemplate(tpl.id);
                            }
                          }}
                        >
                          <Trash2 size={14} />
                          <span>삭제</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </details>
        </section>

        {/* Right: DotumChe 12pt Body-Only Preview + Actions */}
        <div className="draft-preview-col">
          {structured.isOverBudget && (
            <div className="alert-danger no-print">
              <AlertTriangle size={20} style={{ flexShrink: 0 }} />
              <span>예산을 {formatWithCommas(overAmount)}원 초과했습니다.</span>
            </div>
          )}

          <div className="draft-actions-main no-print">
            <button type="button" id="btn-copy-rich" className="btn btn-primary" onClick={handleCopyRich}>
              <ClipboardCopy size={17} />
              <span>서식 복사</span>
            </button>
            <button
              type="button"
              id="btn-download-hwpx"
              className="btn btn-soft"
              onClick={handleDownloadHwpx}
              disabled={isGeneratingHwpx}
            >
              <FileDown size={17} />
              <span>{isGeneratingHwpx ? '생성 중...' : 'HWPX 저장'}</span>
            </button>
            <button
              type="button"
              id="btn-commit-expense"
              className="btn btn-success"
              onClick={handleCommitToExpenses}
              disabled={!linkedBudget || requiredAmount <= 0n}
            >
              <CheckCircle2 size={17} />
              <span>지출 반영</span>
            </button>
          </div>

          <article className="doc-paper" aria-label="기안문 본문 미리보기">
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

          <div className="draft-actions-sub no-print">
            <button
              type="button"
              id="btn-copy-four"
              className="btn btn-ghost btn-sm"
              onClick={handleCopyFourLines}
            >
              <ListOrdered size={15} />
              <span>1~4번만 복사</span>
            </button>
            <button
              type="button"
              id="btn-copy-plain"
              className="btn btn-ghost btn-sm"
              onClick={handleCopyPlain}
            >
              <Copy size={15} />
              <span>텍스트 복사</span>
            </button>
            <button
              type="button"
              id="btn-reset-draft"
              className="btn btn-ghost btn-sm"
              onClick={handleReset}
            >
              <RotateCcw size={15} />
              <span>초기화</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

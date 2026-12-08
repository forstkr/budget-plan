import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  ClipboardCopy,
  Copy,
  FileDown,
  Printer,
  X,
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
  formatKoreanCurrency,
  formatWithCommas,
  parseAmountOrNull,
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
  const [newTemplateName, setNewTemplateName] = useState('');

  const linkedBudget = useMemo(
    () => budgets.find((b) => b.id === draft.budgetId) ?? null,
    [budgets, draft.budgetId],
  );

  const budgetAmount = linkedBudget
    ? linkedBudget.budgetAmount
    : (parseAmountOrNull(draft.manualBudgetAmount) ?? 0);
  const spentAmount = linkedBudget
    ? (spentByBudget[linkedBudget.id] ?? 0)
    : (parseAmountOrNull(draft.manualSpentAmount) ?? 0);
  const requiredAmount = parseAmountOrNull(draft.requiredAmount) ?? 0;

  const renderedInput: RenderedDraftInput = useMemo(
    () => ({
      recipient: draft.recipient,
      via: draft.via,
      title: draft.title,
      introText: draft.introText,
      budgetAmount,
      spentAmount,
      requiredAmount,
      detailLabel: draft.detailLabel,
      detailContent: draft.detailContent,
      accountCode: draft.accountCode,
      extraItems: draft.extraItems,
      attachments: draft.attachments,
      settings,
    }),
    [draft, budgetAmount, spentAmount, requiredAmount, settings],
  );

  const structured = useMemo(() => buildStructuredDraft(renderedInput), [renderedInput]);

  const applyTemplate = (tpl: DraftTemplate) => {
    onChangeDraft((prev) => ({
      ...prev,
      templateId: tpl.id,
      recipient: tpl.recipient,
      via: tpl.via,
      title: tpl.titleTemplate,
      introText: tpl.introText,
      detailLabel: tpl.detailLabel,
      detailContent: tpl.detailDefault,
      attachments: [...tpl.attachments],
      extraItems: tpl.extraItems.map((item, idx) => ({
        id: `extra-${Date.now()}-${idx}`,
        label: item.label,
        content: item.content,
      })),
    }));
    onNotify(`'${tpl.name}' 양식을 불러왔습니다.`);
  };

  const handleSelectBudget = (budgetId: string) => {
    const found = budgets.find((b) => b.id === budgetId);
    onChangeDraft((prev) => ({
      ...prev,
      budgetId,
      accountCode: found ? found.accountCode : prev.accountCode,
      manualBudgetAmount: found ? formatWithCommas(found.budgetAmount) : prev.manualBudgetAmount,
      manualSpentAmount: found ? formatWithCommas(spentByBudget[found.id] ?? 0) : prev.manualSpentAmount,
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

  const handleCopyRich = async () => {
    try {
      const mode = await copyRichDraftToClipboard(renderedInput, true);
      onNotify(
        mode === 'rich'
          ? '서식 포함(굵게 유지)으로 복사했습니다.'
          : '기안문을 복사했습니다.',
      );
    } catch {
      onNotify('복사에 실패했습니다.');
    }
  };

  const handleCopyPlain = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextDraft(renderedInput, true));
      onNotify('텍스트로 복사했습니다.');
    } catch {
      onNotify('복사에 실패했습니다.');
    }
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
    if (!draft.title.trim() || requiredAmount <= 0) {
      onNotify('제목과 0원보다 큰 소요액을 입력해 주세요.');
      return;
    }

    onCommitExpense({
      budgetId: linkedBudget.id,
      date: new Date().toISOString().slice(0, 10),
      title: draft.title.trim(),
      amount: requiredAmount,
      vendor: '',
      paymentMethod: '법인카드',
      status: '완료',
      detailText: draft.detailContent.trim() || '붙임 참조',
      attachments: draft.attachments.map((a) => a.trim()).filter(Boolean),
      memo: '',
    });

    onChangeDraft((prev) => ({ ...prev, requiredAmount: '' }));
  };

  const handleSaveTemplate = () => {
    const trimmed = newTemplateName.trim();
    if (!trimmed) return;
    onSaveCustomTemplate({
      name: trimmed,
      category: '사용자',
      recipient: draft.recipient || '내부결재',
      via: draft.via,
      titleTemplate: draft.title,
      introText: draft.introText,
      detailLabel: draft.detailLabel || '구입내역',
      detailDefault: draft.detailContent || '붙임 참조',
      attachments: draft.attachments.map((a) => a.trim()).filter(Boolean),
      extraItems: [],
    });
    setNewTemplateName('');
  };

  const fontClass =
    settings.docFontFamily === 'myeongjo'
      ? 'font-myeongjo'
      : settings.docFontFamily === 'malgun'
        ? 'font-malgun'
        : 'font-hamchorom';

  return (
    <div className="page-wrap">
      <div className="draft-grid">
        {/* Left: Minimal 4-field Editor */}
        <section className="card stack-md no-print">
          {/* Template Pills */}
          <div className="pill-row">
            {templates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className={`pill accent ${draft.templateId === tpl.id ? 'active' : ''}`}
                style={{ padding: '8px 14px', fontSize: '0.92rem' }}
                onClick={() => applyTemplate(tpl)}
              >
                <span>{tpl.name}</span>
                {!tpl.isBuiltIn && (
                  <span
                    className="pill-x"
                    title="템플릿 삭제"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (window.confirm(`'${tpl.name}' 템플릿을 삭제할까요?`)) {
                        onDeleteCustomTemplate(tpl.id);
                      }
                    }}
                  >
                    <X size={12} />
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="draft-budget-select">연동 예산</label>
            <select
              id="draft-budget-select"
              className="select"
              value={draft.budgetId}
              onChange={(e) => handleSelectBudget(e.target.value)}
            >
              <option value="">직접 입력</option>
              {budgets.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} (잔액 {formatWithCommas(b.budgetAmount - (spentByBudget[b.id] ?? 0))}원)
                </option>
              ))}
            </select>
          </div>

          {!linkedBudget && (
            <div className="form-row-2">
              <div className="field">
                <label className="field-label" htmlFor="draft-manual-budget">{settings.budgetLabelStyle}</label>
                <div className="money-wrap">
                  <input
                    id="draft-manual-budget"
                    type="text"
                    inputMode="numeric"
                    className="input input-money"
                    style={{ fontSize: '1.1rem' }}
                    placeholder="0"
                    value={draft.manualBudgetAmount}
                    onChange={(e) => handleMoneyInput('manualBudgetAmount', e.target.value)}
                  />
                  <span className="money-unit">원</span>
                </div>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="draft-manual-spent">기지출액</label>
                <div className="money-wrap">
                  <input
                    id="draft-manual-spent"
                    type="text"
                    inputMode="numeric"
                    className="input input-money"
                    style={{ fontSize: '1.1rem' }}
                    placeholder="0"
                    value={draft.manualSpentAmount}
                    onChange={(e) => handleMoneyInput('manualSpentAmount', e.target.value)}
                  />
                  <span className="money-unit">원</span>
                </div>
              </div>
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="draft-required">소요액</label>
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
            <div className={`kor-line num ${structured.isOverBudget ? 'danger' : ''}`}>
              {formatKoreanCurrency(requiredAmount, settings.appendJeong)} · 잔액 {formatWithCommas(structured.balance)}원
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="draft-title">제목</label>
            <input
              id="draft-title"
              type="text"
              className="input"
              placeholder="예: PC 유지보수를 위한 부품 및 소모품 구입 건의"
              value={draft.title}
              onChange={(e) => onChangeDraft((p) => ({ ...p, title: e.target.value }))}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="draft-intro">본문 첫 문장</label>
            <textarea
              id="draft-intro"
              className="textarea"
              rows={2}
              value={draft.introText}
              onChange={(e) => onChangeDraft((p) => ({ ...p, introText: e.target.value }))}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="draft-attach">붙임 (쉼표로 여러 개 구분)</label>
            <input
              id="draft-attach"
              type="text"
              className="input"
              placeholder="견적서 1부."
              value={draft.attachments.join(', ')}
              onChange={(e) =>
                onChangeDraft((p) => ({
                  ...p,
                  attachments: e.target.value.split(',').map((s) => s.trim()),
                }))
              }
            />
          </div>

          {/* Progressive Disclosure for Secondary Settings */}
          <details className="details-box">
            <summary>세부 설정 (수신 · 항목명 · 예산과목 · 템플릿 저장)</summary>
            <div className="details-content">
              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor="draft-recipient">수신</label>
                  <input
                    id="draft-recipient"
                    type="text"
                    className="input"
                    value={draft.recipient}
                    onChange={(e) => onChangeDraft((p) => ({ ...p, recipient: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="draft-via">경유 (선택)</label>
                  <input
                    id="draft-via"
                    type="text"
                    className="input"
                    placeholder="없음"
                    value={draft.via}
                    onChange={(e) => onChangeDraft((p) => ({ ...p, via: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor="draft-detail-label">5번 항목명</label>
                  <input
                    id="draft-detail-label"
                    type="text"
                    className="input"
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
                  value={draft.accountCode}
                  onChange={(e) => onChangeDraft((p) => ({ ...p, accountCode: e.target.value }))}
                />
              </div>

              <div className="form-row-2">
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
                <div className="field">
                  <label className="field-label" htmlFor="draft-font">문서 글꼴</label>
                  <select
                    id="draft-font"
                    className="select"
                    value={settings.docFontFamily}
                    onChange={(e) =>
                      onUpdateSettings({
                        docFontFamily: e.target.value as AppSettings['docFontFamily'],
                      })
                    }
                  >
                    <option value="hamchorom">함초롬돋움</option>
                    <option value="malgun">맑은 고딕</option>
                    <option value="myeongjo">함초롬바탕</option>
                  </select>
                </div>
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

              <div style={{ display: 'flex', gap: 8, paddingTop: 4 }}>
                <input
                  type="text"
                  className="input"
                  placeholder="현재 양식을 템플릿으로 저장 (이름 입력)"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleSaveTemplate}
                  disabled={!newTemplateName.trim()}
                >
                  <BookmarkPlus size={17} />
                  <span>저장</span>
                </button>
              </div>
            </div>
          </details>
        </section>

        {/* Right: Clean Preview + 3 Clear Actions */}
        <div className="draft-preview-col">
          {structured.isOverBudget && (
            <div className="alert-danger no-print">
              <AlertTriangle size={20} style={{ flexShrink: 0 }} />
              <span>예산을 {formatWithCommas(Math.abs(structured.balance))}원 초과했습니다.</span>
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
              disabled={!linkedBudget || requiredAmount <= 0}
            >
              <CheckCircle2 size={17} />
              <span>지출 반영</span>
            </button>
          </div>

          <article className={`doc-paper ${fontClass}`} aria-label="기안문 미리보기">
            <div className="doc-head">
              <div className="doc-head-row">
                <span className="doc-head-key">수신</span>
                <span>{structured.recipient}</span>
              </div>
              <div className="doc-head-row">
                <span className="doc-head-key">(경유)</span>
                <span>{structured.via}</span>
              </div>
              <div className="doc-head-row">
                <span className="doc-head-key">제목</span>
                <span>{structured.title}</span>
              </div>
            </div>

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

            <div className="doc-attach">
              {structured.attachmentLines.map((line, idx) => (
                <div key={idx}>{line}</div>
              ))}
            </div>
          </article>

          <div className="draft-actions-sub no-print">
            <button type="button" id="btn-copy-plain" className="btn btn-ghost btn-sm" onClick={handleCopyPlain}>
              <Copy size={15} />
              <span>텍스트 복사</span>
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}>
              <Printer size={15} />
              <span>인쇄 · PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

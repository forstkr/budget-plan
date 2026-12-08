import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  ClipboardCopy,
  Copy,
  FileDown,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  AppSettings,
  BudgetItem,
  DraftState,
  DraftTemplate,
  ExpenseRecord,
  PaymentMethod,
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

const PAYMENT_METHODS: PaymentMethod[] = ['법인카드', '계좌이체', '조달청(G2B)', '현금/기타'];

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
  const [includeHeaderOnCopy, setIncludeHeaderOnCopy] = useState(true);
  const [isGeneratingHwpx, setIsGeneratingHwpx] = useState(false);
  const [showSaveTplInput, setShowSaveTplInput] = useState(false);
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
    onNotify(`'${tpl.name}' 템플릿을 적용했습니다.`);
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
      const mode = await copyRichDraftToClipboard(renderedInput, includeHeaderOnCopy);
      onNotify(
        mode === 'rich'
          ? '서식 포함(굵게 유지)으로 복사했습니다! 온나라·한/글에 바로 붙여넣으세요.'
          : '텍스트로 클립보드에 복사했습니다.',
      );
    } catch {
      onNotify('클립보드 복사에 실패했습니다.');
    }
  };

  const handleCopyPlain = async () => {
    try {
      const plain = buildPlainTextDraft(renderedInput, includeHeaderOnCopy);
      await navigator.clipboard.writeText(plain);
      onNotify('순수 텍스트로 클립보드에 복사했습니다.');
    } catch {
      onNotify('클립보드 복사에 실패했습니다.');
    }
  };

  const handleDownloadHwpx = async () => {
    setIsGeneratingHwpx(true);
    try {
      const filename = await downloadDraftHwpx(renderedInput);
      onNotify(`한/글 문서 저장 완료: ${filename}`);
    } catch {
      onNotify('HWPX 파일 생성 중 오류가 발생했습니다.');
    } finally {
      setIsGeneratingHwpx(false);
    }
  };

  const handleCommitToExpenses = () => {
    if (!linkedBudget) {
      onNotify('지출 내역에 반영하려면 상단에서 연동할 예산 항목을 선택해 주세요.');
      return;
    }
    if (!draft.title.trim()) {
      onNotify('기안 제목을 입력해 주세요.');
      return;
    }
    if (requiredAmount <= 0) {
      onNotify('0원보다 큰 소요액을 입력해 주세요.');
      return;
    }

    onCommitExpense({
      budgetId: linkedBudget.id,
      date: draft.expenseDate || new Date().toISOString().slice(0, 10),
      title: draft.title.trim(),
      amount: requiredAmount,
      vendor: draft.vendor.trim(),
      paymentMethod: draft.paymentMethod,
      status: '완료',
      detailText: draft.detailContent.trim() || '붙임 참조',
      attachments: draft.attachments.map((a) => a.trim()).filter(Boolean),
      memo: `기안문 반영 (${draft.detailLabel})`,
    });

    onChangeDraft((prev) => ({
      ...prev,
      requiredAmount: '',
    }));
  };

  const handleSaveTemplateSubmit = () => {
    const trimmed = newTemplateName.trim();
    if (!trimmed) return;
    onSaveCustomTemplate({
      name: trimmed,
      category: '사용자 템플릿',
      recipient: draft.recipient || '내부결재',
      via: draft.via,
      titleTemplate: draft.title,
      introText: draft.introText,
      detailLabel: draft.detailLabel || '구입내역',
      detailDefault: draft.detailContent || '붙임 참조',
      attachments: draft.attachments.map((a) => a.trim()).filter(Boolean),
      extraItems: draft.extraItems.map(({ label, content }) => ({ label, content })),
    });
    setNewTemplateName('');
    setShowSaveTplInput(false);
  };

  const fontClass =
    settings.docFontFamily === 'myeongjo'
      ? 'font-myeongjo'
      : settings.docFontFamily === 'malgun'
        ? 'font-malgun'
        : 'font-hamchorom';

  return (
    <>
      <header className="page-header no-print">
        <div className="page-title-group">
          <h1>기안문 작성 · HWPX 생성</h1>
          <p>예산 항목을 선택하면 예산액·기지출액·예산과목이 자동 연동되며, 서식 복사 및 .hwpx 저장을 지원합니다.</p>
        </div>

        <div className="header-actions">
          <label className="toggle-label">
            <input
              type="checkbox"
              checked={settings.appendJeong}
              onChange={(e) => onUpdateSettings({ appendJeong: e.target.checked })}
            />
            <span>&apos;정(正)&apos; 붙이기</span>
          </label>
          <label className="toggle-label">
            <input
              type="checkbox"
              checked={settings.boldRequiredAmount}
              onChange={(e) => onUpdateSettings({ boldRequiredAmount: e.target.checked })}
            />
            <span>3. 소요액 굵게</span>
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
        <div className="draft-layout">
          {/* Left: Form & Templates */}
          <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Template Selector */}
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">기안문 템플릿</h2>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => setShowSaveTplInput((v) => !v)}
                >
                  <BookmarkPlus size={14} />
                  <span>현재 양식 저장</span>
                </button>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="template-bar">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      className={`template-pill ${draft.templateId === tpl.id ? 'active' : ''}`}
                      onClick={() => applyTemplate(tpl)}
                    >
                      <span>{tpl.name}</span>
                      {!tpl.isBuiltIn && (
                        <span
                          className="template-delete-x"
                          title="커스텀 템플릿 삭제"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(`'${tpl.name}' 템플릿을 삭제할까요?`)) {
                              onDeleteCustomTemplate(tpl.id);
                            }
                          }}
                        >
                          <X size={11} />
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {showSaveTplInput && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                    <input
                      type="text"
                      className="input"
                      placeholder="저장할 템플릿 이름 (예: 정기 소모품 구입)"
                      value={newTemplateName}
                      onChange={(e) => setNewTemplateName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveTemplateSubmit();
                        }
                      }}
                    />
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveTemplateSubmit}>
                      저장
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setShowSaveTplInput(false)}
                    >
                      취소
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Budget Link & Amounts */}
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">1. 예산 연동 및 소요액</h2>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    onChangeDraft((prev) => ({
                      ...prev,
                      requiredAmount: '',
                    }))
                  }
                >
                  <RotateCcw size={13} />
                  <span>소요액 비우기</span>
                </button>
              </div>
              <div className="card-body">
                <div className="form-grid">
                  <div className="form-field full">
                    <label className="form-label" htmlFor="draft-budget-select">연동할 사업예산</label>
                    <select
                      id="draft-budget-select"
                      className="select"
                      value={draft.budgetId}
                      onChange={(e) => handleSelectBudget(e.target.value)}
                    >
                      <option value="">직접 입력 모드 (예산 미연동)</option>
                      {budgets.map((b) => (
                        <option key={b.id} value={b.id}>
                          [{b.fiscalYear}년] {b.name} — 잔액 {formatWithCommas(b.budgetAmount - (spentByBudget[b.id] ?? 0))}원
                        </option>
                      ))}
                    </select>
                  </div>

                  {!linkedBudget ? (
                    <>
                      <div className="form-field">
                        <label className="form-label" htmlFor="draft-manual-budget">{settings.budgetLabelStyle}</label>
                        <div className="money-input-wrap">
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
                      </div>
                      <div className="form-field">
                        <label className="form-label" htmlFor="draft-manual-spent">기지출액</label>
                        <div className="money-input-wrap">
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
                      </div>
                    </>
                  ) : (
                    <div
                      className="form-field full"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                        gap: 8,
                        background: 'var(--bg-subtle)',
                        padding: '10px 12px',
                        borderRadius: 8,
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div>
                        <div className="figure-label">{settings.budgetLabelStyle}</div>
                        <div className="figure-val num">{formatWithCommas(budgetAmount)}원</div>
                      </div>
                      <div>
                        <div className="figure-label">기지출액 (자동 집계)</div>
                        <div className="figure-val num">{formatWithCommas(spentAmount)}원</div>
                      </div>
                      <div>
                        <div className="figure-label">예상 지출잔액</div>
                        <div className={`figure-val num ${structured.isOverBudget ? 'danger' : 'success'}`}>
                          {formatWithCommas(structured.balance)}원
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="form-field full">
                    <label className="form-label" htmlFor="draft-required">
                      <span>3. 소요액 (이번 기안 금액)</span>
                      <span className="form-hint">입력 시 한글 금액과 잔액이 실시간 갱신됩니다</span>
                    </label>
                    <div className="money-input-wrap">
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
                    <div className={`korean-chip num ${structured.isOverBudget ? 'danger' : ''}`}>
                      <span>{formatKoreanCurrency(requiredAmount, settings.appendJeong)}</span>
                      <span>잔액: {formatWithCommas(structured.balance)}원</span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Document Content */}
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">2. 기안문 본문 내용</h2>
              </div>
              <div className="card-body">
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label" htmlFor="draft-recipient">수신</label>
                    <input
                      id="draft-recipient"
                      type="text"
                      className="input"
                      value={draft.recipient}
                      onChange={(e) => onChangeDraft((p) => ({ ...p, recipient: e.target.value }))}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="draft-via">
                      경유 <span className="form-hint">비워두면 (경유)만 표기</span>
                    </label>
                    <input
                      id="draft-via"
                      type="text"
                      className="input"
                      placeholder="없음"
                      value={draft.via}
                      onChange={(e) => onChangeDraft((p) => ({ ...p, via: e.target.value }))}
                    />
                  </div>

                  <div className="form-field full">
                    <label className="form-label" htmlFor="draft-title">제목</label>
                    <input
                      id="draft-title"
                      type="text"
                      className="input"
                      placeholder="예: PC 유지보수를 위한 부품 및 소모품 구입 건의"
                      value={draft.title}
                      onChange={(e) => onChangeDraft((p) => ({ ...p, title: e.target.value }))}
                    />
                  </div>

                  <div className="form-field full">
                    <label className="form-label" htmlFor="draft-intro">본문 서두 문장</label>
                    <textarea
                      id="draft-intro"
                      className="textarea"
                      rows={2}
                      value={draft.introText}
                      onChange={(e) => onChangeDraft((p) => ({ ...p, introText: e.target.value }))}
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="draft-detail-label">5번 항목명</label>
                    <input
                      id="draft-detail-label"
                      type="text"
                      className="input"
                      placeholder="예: 구입내역, 수리내역, 집행내역"
                      value={draft.detailLabel}
                      onChange={(e) => onChangeDraft((p) => ({ ...p, detailLabel: e.target.value }))}
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="draft-detail-content">5번 내용</label>
                    <input
                      id="draft-detail-content"
                      type="text"
                      className="input"
                      placeholder="예: 붙임 참조"
                      value={draft.detailContent}
                      onChange={(e) => onChangeDraft((p) => ({ ...p, detailContent: e.target.value }))}
                    />
                  </div>

                  <div className="form-field full">
                    <label className="form-label" htmlFor="draft-account">6번 예산과목</label>
                    <textarea
                      id="draft-account"
                      className="textarea"
                      rows={2}
                      placeholder="예: 활기찬 행정운영, 정보통신 인프라구축, 행정전산망 유지관리, 201)일반운영비, 01)사무관리비"
                      value={draft.accountCode}
                      onChange={(e) => onChangeDraft((p) => ({ ...p, accountCode: e.target.value }))}
                    />
                  </div>

                  {/* Extra Custom Numbered Items */}
                  <div className="form-field full">
                    <div className="form-label">
                      <span>추가 번호 항목 (7번~)</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '2px 8px' }}
                        onClick={() =>
                          onChangeDraft((p) => ({
                            ...p,
                            extraItems: [
                              ...p.extraItems,
                              { id: `ex-${Date.now()}`, label: '추진일정', content: '' },
                            ],
                          }))
                        }
                      >
                        <Plus size={13} />
                        <span>항목 추가</span>
                      </button>
                    </div>
                    {draft.extraItems.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {draft.extraItems.map((ex, idx) => (
                          <div key={ex.id} style={{ display: 'flex', gap: 6 }}>
                            <input
                              type="text"
                              className="input"
                              style={{ width: 120, flexShrink: 0 }}
                              placeholder="항목명"
                              value={ex.label}
                              onChange={(e) =>
                                onChangeDraft((p) => ({
                                  ...p,
                                  extraItems: p.extraItems.map((item, i) =>
                                    i === idx ? { ...item, label: e.target.value } : item,
                                  ),
                                }))
                              }
                            />
                            <input
                              type="text"
                              className="input"
                              placeholder="내용 입력"
                              value={ex.content}
                              onChange={(e) =>
                                onChangeDraft((p) => ({
                                  ...p,
                                  extraItems: p.extraItems.map((item, i) =>
                                    i === idx ? { ...item, content: e.target.value } : item,
                                  ),
                                }))
                              }
                            />
                            <button
                              type="button"
                              className="btn btn-danger-ghost btn-icon"
                              aria-label="추가 항목 삭제"
                              onClick={() =>
                                onChangeDraft((p) => ({
                                  ...p,
                                  extraItems: p.extraItems.filter((_, i) => i !== idx),
                                }))
                              }
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Attachments */}
                  <div className="form-field full">
                    <div className="form-label">
                      <span>붙임 목록 (1개는 단일 표기, 2개 이상은 자동 번호 매김)</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '2px 8px' }}
                        onClick={() =>
                          onChangeDraft((p) => ({
                            ...p,
                            attachments: [...p.attachments, ''],
                          }))
                        }
                      >
                        <Plus size={13} />
                        <span>붙임 추가</span>
                      </button>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {draft.attachments.map((att, idx) => (
                        <div key={idx} style={{ display: 'flex', gap: 6 }}>
                          <input
                            type="text"
                            className="input"
                            placeholder="예: 견적서 1부."
                            value={att}
                            onChange={(e) =>
                              onChangeDraft((p) => ({
                                ...p,
                                attachments: p.attachments.map((a, i) =>
                                  i === idx ? e.target.value : a,
                                ),
                              }))
                            }
                          />
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-icon"
                            aria-label="붙임 삭제"
                            onClick={() =>
                              onChangeDraft((p) => ({
                                ...p,
                                attachments: p.attachments.filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Expense Commit Metadata */}
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">3. 지출 내역 바로 반영 정보 (선택)</h2>
              </div>
              <div className="card-body">
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label" htmlFor="draft-exp-date">지출일자</label>
                    <input
                      id="draft-exp-date"
                      type="date"
                      className="input"
                      value={draft.expenseDate}
                      onChange={(e) => onChangeDraft((p) => ({ ...p, expenseDate: e.target.value }))}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="draft-pay">결제수단</label>
                    <select
                      id="draft-pay"
                      className="select"
                      value={draft.paymentMethod}
                      onChange={(e) =>
                        onChangeDraft((p) => ({
                          ...p,
                          paymentMethod: e.target.value as PaymentMethod,
                        }))
                      }
                    >
                      {PAYMENT_METHODS.map((pm) => (
                        <option key={pm} value={pm}>
                          {pm}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field full">
                    <label className="form-label" htmlFor="draft-vendor">거래처 / 지급처</label>
                    <input
                      id="draft-vendor"
                      type="text"
                      className="input"
                      placeholder="예: 대한컴퓨터시스템"
                      value={draft.vendor}
                      onChange={(e) => onChangeDraft((p) => ({ ...p, vendor: e.target.value }))}
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Right: Official Paper Preview + Export Actions */}
          <div className="preview-column">
            {structured.isOverBudget && (
              <div className="alert-banner alert-danger no-print">
                <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>
                  주의: 기지출액과 소요액 합계가 사업예산을{' '}
                  <strong>{formatWithCommas(Math.abs(structured.balance))}원</strong> 초과합니다!
                </span>
              </div>
            )}

            <div className="card no-print" style={{ padding: '12px 16px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  marginBottom: 10,
                }}
              >
                <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>공문서 미리보기 · 내보내기</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <label className="toggle-label">
                    <input
                      type="checkbox"
                      checked={includeHeaderOnCopy}
                      onChange={(e) => setIncludeHeaderOnCopy(e.target.checked)}
                    />
                    <span>복사 시 수신/제목 포함</span>
                  </label>
                  <select
                    className="select"
                    style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8rem' }}
                    value={settings.docFontFamily}
                    onChange={(e) =>
                      onUpdateSettings({
                        docFontFamily: e.target.value as AppSettings['docFontFamily'],
                      })
                    }
                    aria-label="문서 글꼴 선택"
                  >
                    <option value="hamchorom">함초롬돋움</option>
                    <option value="malgun">맑은 고딕</option>
                    <option value="myeongjo">함초롬바탕</option>
                  </select>
                </div>
              </div>

              <div className="action-bar-grid">
                <button type="button" id="btn-copy-rich" className="btn btn-primary" onClick={handleCopyRich}>
                  <ClipboardCopy size={15} />
                  <span>서식 포함 복사</span>
                </button>
                <button type="button" id="btn-copy-plain" className="btn btn-secondary" onClick={handleCopyPlain}>
                  <Copy size={15} />
                  <span>순수 텍스트 복사</span>
                </button>
                <button
                  type="button"
                  id="btn-download-hwpx"
                  className="btn btn-soft"
                  onClick={handleDownloadHwpx}
                  disabled={isGeneratingHwpx}
                >
                  <FileDown size={15} />
                  <span>{isGeneratingHwpx ? 'HWPX 생성 중...' : '한/글(.hwpx) 다운로드'}</span>
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
                  <Printer size={15} />
                  <span>인쇄 / PDF 저장</span>
                </button>
                <button
                  type="button"
                  id="btn-commit-expense"
                  className="btn btn-success full"
                  onClick={handleCommitToExpenses}
                  disabled={!linkedBudget || requiredAmount <= 0}
                  title={
                    !linkedBudget
                      ? '연동할 사업예산을 선택하면 지출 내역에 바로 반영할 수 있습니다.'
                      : '현재 기안문의 소요액을 사용 내역에 등록하고 기지출액·잔액을 자동 갱신합니다.'
                  }
                >
                  <CheckCircle2 size={16} />
                  <span>
                    {linkedBudget
                      ? `지출 내역에 바로 반영 (${formatWithCommas(requiredAmount)}원 누적)`
                      : '예산 항목을 선택하면 지출 내역에 바로 반영할 수 있습니다'}
                  </span>
                </button>
              </div>
            </div>

            {/* Official Paper Preview */}
            <article className={`doc-paper ${fontClass}`} aria-label="기안문 미리보기">
              <div className="doc-header-block">
                <div className="doc-header-row">
                  <span className="doc-header-key">수신</span>
                  <span>{structured.recipient}</span>
                </div>
                <div className="doc-header-row">
                  <span className="doc-header-key">(경유)</span>
                  <span>{structured.via}</span>
                </div>
                <div className="doc-header-row">
                  <span className="doc-header-key">제목</span>
                  <span>{structured.title}</span>
                </div>
              </div>

              {structured.introLines.length > 0 && (
                <p className="doc-intro">{structured.introLines.join('\n')}</p>
              )}

              <div className="doc-items">
                {structured.items.map((item) => (
                  <div
                    key={item.number}
                    className={`doc-item-row ${item.isBold ? 'bold' : ''}`}
                  >
                    <span className="doc-item-key">
                      {item.number}. {item.label}:
                    </span>
                    <span className="doc-item-val">{item.content}</span>
                  </div>
                ))}
              </div>

              <div className="doc-attachments">
                {structured.attachmentLines.map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </div>
            </article>
          </div>
        </div>
      </div>
    </>
  );
}

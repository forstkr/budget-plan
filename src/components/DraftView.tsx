import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack } from '@astryxdesign/core/HStack';
import { InputGroup, InputGroupText } from '@astryxdesign/core/InputGroup';
import { List, ListItem } from '@astryxdesign/core/List';
import { Selector, type SelectorOptionType } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import {
  BookmarkPlus,
  CheckCircle2,
  ClipboardCopy,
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
  buildPlainTextDraft,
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

  const budgetOptions = useMemo<SelectorOptionType[]>(
    () => [
      { value: MANUAL_BUDGET_KEY, label: '직접 입력 (금액 변환)' },
      ...budgets.map((b) => ({
        value: b.id,
        label: `${b.name} (잔액 ${formatWithCommas(b.budgetAmount - (spentByBudget[b.id] ?? 0))}원)`,
      })),
    ],
    [budgets, spentByBudget],
  );

  const phraseOptions = useMemo<SelectorOptionType[]>(() => {
    const list: SelectorOptionType[] = [
      { value: EMPTY_PHRASE_KEY, label: '선택 안 함(직접 입력/생략)' },
      ...builtInTemplates.map((tpl) => ({ value: tpl.id, label: tpl.name })),
    ];
    if (customTemplates.length > 0) {
      list.push({
        type: 'section',
        title: '내 저장 문구',
        options: customTemplates.map((tpl) => ({ value: tpl.id, label: tpl.name })),
      });
    }
    return list;
  }, [builtInTemplates, customTemplates]);

  const handleSelectPhrase = (selectedVal: string | null) => {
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

  const handleSelectBudget = (selectedVal: string | null) => {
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
    <Grid columns={{ minWidth: 360, max: 2 }} gap={5} align="start">
      {/* Left: 3-Block Minimal Form */}
      <Card padding={5} className="no-print">
        <VStack gap={5}>
          {/* Block 1: Linked Budget & Amount */}
          <VStack gap={4}>
            <Selector
              label="연동 예산"
              value={draft.budgetId || MANUAL_BUDGET_KEY}
              options={budgetOptions}
              onChange={handleSelectBudget}
              size="lg"
              width="100%"
            />

            {!linkedBudget ? (
              <VStack gap={3}>
                <VStack gap={1}>
                  <InputGroup label={settings.budgetLabelStyle} size="lg">
                    <TextInput
                      label={settings.budgetLabelStyle}
                      isLabelHidden
                      inputMode="numeric"
                      placeholder="0"
                      value={draft.manualBudgetAmount}
                      onChange={(val) => handleMoneyInput('manualBudgetAmount', val)}
                      controlClassName="money-input"
                    />
                    <InputGroupText>원</InputGroupText>
                  </InputGroup>
                  {manualBudgetParsed !== null && (
                    <HStack justify="start">
                      <Button
                        label={`${formatKoreanCurrency(manualBudgetParsed)} (복사)`}
                        variant="ghost"
                        size="sm"
                        onClick={() => copySingleAmount(manualBudgetParsed)}
                      />
                    </HStack>
                  )}
                </VStack>

                <VStack gap={1}>
                  <InputGroup label="기지출액" size="lg">
                    <TextInput
                      label="기지출액"
                      isLabelHidden
                      inputMode="numeric"
                      placeholder="0"
                      value={draft.manualSpentAmount}
                      onChange={(val) => handleMoneyInput('manualSpentAmount', val)}
                      controlClassName="money-input"
                    />
                    <InputGroupText>원</InputGroupText>
                  </InputGroup>
                  {manualSpentParsed !== null && (
                    <HStack justify="start">
                      <Button
                        label={`${formatKoreanCurrency(manualSpentParsed)} (복사)`}
                        variant="ghost"
                        size="sm"
                        onClick={() => copySingleAmount(manualSpentParsed)}
                      />
                    </HStack>
                  )}
                </VStack>

                <VStack gap={1}>
                  <InputGroup label="소 요 액" size="lg">
                    <TextInput
                      label="소 요 액"
                      isLabelHidden
                      inputMode="numeric"
                      placeholder="0"
                      value={draft.requiredAmount}
                      onChange={(val) => handleMoneyInput('requiredAmount', val)}
                      controlClassName="money-input"
                    />
                    <InputGroupText>원</InputGroupText>
                  </InputGroup>
                  {requiredParsed !== null && (
                    <HStack justify="start">
                      <Button
                        label={`${formatKoreanCurrency(requiredParsed)} (복사)`}
                        variant="ghost"
                        size="sm"
                        onClick={() => copySingleAmount(requiredParsed)}
                      />
                    </HStack>
                  )}
                </VStack>

                <Card variant={structured.isOverBudget ? 'red' : 'muted'} padding={4}>
                  <VStack gap={1}>
                    <Text type="label" color="secondary">
                      지출잔액 (자동 계산)
                    </Text>
                    <Text size="2xl" weight="bold" hasTabularNumbers>
                      {formatWithCommas(structured.balance)}원
                    </Text>
                    <HStack justify="start">
                      <Button
                        label={`${formatKoreanCurrency(structured.balance)} (복사)`}
                        variant="ghost"
                        size="sm"
                        onClick={() => copySingleAmount(structured.balance)}
                      />
                    </HStack>
                  </VStack>
                </Card>
              </VStack>
            ) : (
              <VStack gap={4}>
                <Card variant="muted" padding={4}>
                  <Grid columns={3} gap={3}>
                    <VStack gap={0.5}>
                      <Text type="supporting" color="secondary">
                        {settings.budgetLabelStyle}
                      </Text>
                      <Text weight="bold" hasTabularNumbers>
                        {formatWithCommas(budgetAmount)}원
                      </Text>
                    </VStack>
                    <VStack gap={0.5}>
                      <Text type="supporting" color="secondary">
                        기지출액
                      </Text>
                      <Text weight="bold" hasTabularNumbers>
                        {formatWithCommas(spentAmount)}원
                      </Text>
                    </VStack>
                    <VStack gap={0.5}>
                      <Text type="supporting" color="secondary">
                        지출잔액
                      </Text>
                      <Text
                        weight="bold"
                        color={structured.isOverBudget ? 'primary' : 'accent'}
                        hasTabularNumbers
                      >
                        {formatWithCommas(structured.balance)}원
                      </Text>
                    </VStack>
                  </Grid>
                </Card>

                <InputGroup label="소 요 액" size="lg">
                  <TextInput
                    label="소 요 액"
                    isLabelHidden
                    inputMode="numeric"
                    placeholder="0"
                    value={draft.requiredAmount}
                    onChange={(val) => handleMoneyInput('requiredAmount', val)}
                    controlClassName="money-input"
                  />
                  <InputGroupText>원</InputGroupText>
                </InputGroup>
              </VStack>
            )}
          </VStack>

          <Divider />

          {/* Block 2: Opening Sentence + Phrase Listbox */}
          <VStack gap={2}>
            <HStack justify="between" align="center" wrap="wrap" gap={2}>
              <Text type="label" weight="semibold">
                본문 첫 문장
              </Text>
              <Selector
                label="자주 쓰는 문구"
                isLabelHidden
                size="sm"
                value={draft.templateId || EMPTY_PHRASE_KEY}
                options={phraseOptions}
                onChange={handleSelectPhrase}
                width={210}
              />
            </HStack>
            <TextArea
              label="본문 첫 문장"
              isLabelHidden
              rows={2}
              placeholder="자주 쓰는 문구를 고르거나 직접 입력하세요. 비워 두면 1번 항목부터 바로 출력됩니다."
              value={draft.introText}
              onChange={(val) => onChangeDraft((p) => ({ ...p, introText: val }))}
            />
          </VStack>

          <Divider />

          {/* Block 3: Collapsible Secondary Settings */}
          <Collapsible
            defaultIsOpen={false}
            trigger={
              <Text type="label" color="secondary">
                세부 설정 (지출 건명 · 5~6번 항목 · 표기 · 문구 저장)
              </Text>
            }
          >
            <VStack gap={4} paddingBlockStart={3}>
              <TextInput
                label="지출 건명 (본문 미출력)"
                description="지출 내역에 바로 반영할 때 건명으로만 사용됩니다."
                placeholder="예: PC 유지보수를 위한 부품 및 소모품 구입 건의"
                value={draft.title}
                onChange={(val) => onChangeDraft((p) => ({ ...p, title: val }))}
              />

              <Grid columns={2} gap={3}>
                <TextInput
                  label="5번 항목명"
                  placeholder="구입내역"
                  value={draft.detailLabel}
                  onChange={(val) => onChangeDraft((p) => ({ ...p, detailLabel: val }))}
                />
                <TextInput
                  label="5번 내용"
                  placeholder="붙임 참조"
                  value={draft.detailContent}
                  onChange={(val) => onChangeDraft((p) => ({ ...p, detailContent: val }))}
                />
              </Grid>

              <TextArea
                label="6번 예산과목"
                placeholder="비워 두면 6번 항목이 생략됩니다."
                rows={2}
                value={draft.accountCode}
                onChange={(val) => onChangeDraft((p) => ({ ...p, accountCode: val }))}
              />

              <Selector
                label="1번 항목명"
                value={settings.budgetLabelStyle}
                options={[
                  { value: '예 산 액', label: '예 산 액' },
                  { value: '사업예산', label: '사업예산' },
                ]}
                onChange={(val) => {
                  if (val === '예 산 액' || val === '사업예산') {
                    onUpdateSettings({ budgetLabelStyle: val });
                  }
                }}
              />

              <CheckboxInput
                label="3. 소 요 액 굵게 강조"
                value={settings.boldRequiredAmount}
                onChange={(checked) => onUpdateSettings({ boldRequiredAmount: checked })}
              />

              <VStack gap={2}>
                <HStack gap={2} align="end">
                  <TextInput
                    label="현재 첫 문장을 리스트박스에 저장"
                    placeholder="문구 이름 입력 (예: 사무용품 구매)"
                    value={newPhraseName}
                    onChange={(val) => setNewPhraseName(val)}
                    width="100%"
                  />
                  <Button
                    label="저장"
                    icon={<BookmarkPlus size={16} />}
                    variant="secondary"
                    isDisabled={!newPhraseName.trim()}
                    onClick={handleSavePhrase}
                  />
                </HStack>

                {customTemplates.length > 0 && (
                  <List hasDividers edge="flush" density="compact">
                    {customTemplates.map((tpl) => (
                      <ListItem
                        key={tpl.id}
                        label={tpl.name}
                        endContent={
                          <Button
                            label="삭제"
                            icon={<Trash2 size={14} />}
                            variant="destructive"
                            size="sm"
                            onClick={() => {
                              if (window.confirm(`'${tpl.name}' 저장 문구를 삭제할까요?`)) {
                                onDeleteCustomTemplate(tpl.id);
                              }
                            }}
                          />
                        }
                      />
                    ))}
                  </List>
                )}
              </VStack>
            </VStack>
          </Collapsible>
        </VStack>
      </Card>

      {/* Right: DotumChe 12pt 160% Preview + Actions */}
      <VStack gap={3}>
        {structured.isOverBudget && (
          <Banner
            status="error"
            title={`예산을 ${formatWithCommas(overAmount)}원 초과했습니다.`}
          />
        )}

        <Grid columns={2} gap={2}>
          <Button
            label="서식 복사"
            icon={<ClipboardCopy size={17} />}
            variant="primary"
            size="lg"
            width="100%"
            onClick={handleCopyRich}
          />
          <Button
            label="지출 반영"
            icon={<CheckCircle2 size={17} />}
            variant="secondary"
            size="lg"
            width="100%"
            isDisabled={!linkedBudget || requiredAmount <= 0n}
            onClick={handleCommitToExpenses}
          />
        </Grid>

        <Card padding={6} className="doc-paper">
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
        </Card>

        <HStack justify="end" gap={1} wrap="wrap">
          <Button
            label="1~4번만 복사"
            icon={<ListOrdered size={15} />}
            variant="ghost"
            size="sm"
            onClick={handleCopyFourLines}
          />
          <Button
            label="텍스트 복사"
            icon={<Copy size={15} />}
            variant="ghost"
            size="sm"
            onClick={handleCopyPlain}
          />
          <Button
            label="초기화"
            icon={<RotateCcw size={15} />}
            variant="ghost"
            size="sm"
            onClick={handleReset}
          />
        </HStack>
      </VStack>
    </Grid>
  );
}

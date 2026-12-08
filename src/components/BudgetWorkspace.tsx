import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { InputGroup, InputGroupText } from '@astryxdesign/core/InputGroup';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Section } from '@astryxdesign/core/Section';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { StackItem } from '@astryxdesign/core/Stack';
import { pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { Download, FileText, Pencil, Plus, Search, Trash2, Wallet } from 'lucide-react';
import { useMemo, useState, type ComponentProps, type FormEvent } from 'react';
import type { BudgetItem, ExpenseRecord } from '../types';
import { exportExpensesToCsv } from '../utils/csvExport';
import {
  formatKoreanCurrency,
  formatWithCommas,
  parseAmountOrNull,
  sanitizeNumericInput,
} from '../utils/koreanCurrency';

type ISODateString = NonNullable<ComponentProps<typeof DateInput>['value']>;
type ExpenseRow = { [K in keyof ExpenseRecord]: ExpenseRecord[K] };

interface BudgetWorkspaceProps {
  budgets: BudgetItem[];
  expenses: ExpenseRecord[];
  selectedBudgetId: string;
  selectedFiscalYear: number | 'all';
  availableYears: number[];
  onSelectBudget: (id: string) => void;
  onChangeFiscalYear: (year: number | 'all') => void;
  onAddBudget: () => void;
  onEditBudget: (budget: BudgetItem) => void;
  onDeleteBudget: (budget: BudgetItem) => void;
  onAddExpense: (expense: Omit<ExpenseRecord, 'id' | 'createdAt'>) => void;
  onDeleteExpense: (expense: ExpenseRecord) => void;
  onOpenDraftForBudget: (budget: BudgetItem) => void;
  onOpenExpenseInDraft: (expense: ExpenseRecord) => void;
  onNotify: (msg: string) => void;
}

export function BudgetWorkspace({
  budgets,
  expenses,
  selectedBudgetId,
  selectedFiscalYear,
  availableYears,
  onSelectBudget,
  onChangeFiscalYear,
  onAddBudget,
  onEditBudget,
  onDeleteBudget,
  onAddExpense,
  onDeleteExpense,
  onOpenDraftForBudget,
  onOpenExpenseInDraft,
  onNotify,
}: BudgetWorkspaceProps) {
  const [showExpForm, setShowExpForm] = useState(false);
  const [query, setQuery] = useState('');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState<ISODateString>(
    () => new Date().toISOString().slice(0, 10) as ISODateString,
  );

  const currentBudget = useMemo(
    () => budgets.find((b) => b.id === selectedBudgetId) ?? budgets[0] ?? null,
    [budgets, selectedBudgetId],
  );

  const allBudgetExpenses = useMemo(() => {
    if (!currentBudget) return [];
    return expenses
      .filter((e) => e.budgetId === currentBudget.id)
      .sort((a, b) =>
        a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt.localeCompare(a.createdAt),
      );
  }, [expenses, currentBudget]);

  const trimmedQuery = query.trim().toLowerCase();
  const visibleExpenses = useMemo(() => {
    if (!trimmedQuery) return allBudgetExpenses;
    return allBudgetExpenses.filter(
      (e) =>
        e.title.toLowerCase().includes(trimmedQuery) ||
        e.date.includes(trimmedQuery) ||
        e.memo.toLowerCase().includes(trimmedQuery),
    );
  }, [allBudgetExpenses, trimmedQuery]);

  const totalSpent = useMemo(
    () => allBudgetExpenses.reduce((sum, e) => sum + e.amount, 0),
    [allBudgetExpenses],
  );

  const visibleSpent = useMemo(
    () => visibleExpenses.reduce((sum, e) => sum + e.amount, 0),
    [visibleExpenses],
  );

  const balance = currentBudget ? currentBudget.budgetAmount - totalSpent : 0;
  const isOverBudget = balance < 0;
  const rate =
    currentBudget && currentBudget.budgetAmount > 0
      ? (totalSpent / currentBudget.budgetAmount) * 100
      : 0;
  const clampedRate = Math.min(Math.max(rate, 0), 100);
  const progressVariant = rate > 100 ? 'error' : rate >= 80 ? 'warning' : 'accent';

  const yearOptions = useMemo(
    () => [
      { value: 'all', label: '전체 연도' },
      ...availableYears.map((y) => ({ value: String(y), label: `${y}년` })),
    ],
    [availableYears],
  );

  const budgetSelectorOptions = useMemo(
    () => budgets.map((b) => ({ value: b.id, label: b.name })),
    [budgets],
  );

  const handleSubmitExpense = (e: FormEvent) => {
    e.preventDefault();
    if (!currentBudget || !expTitle.trim()) return;
    const amount = parseAmountOrNull(expAmount) ?? 0;
    if (amount <= 0) {
      onNotify('0원보다 큰 금액을 입력해 주세요.');
      return;
    }

    onAddExpense({
      budgetId: currentBudget.id,
      date: expDate,
      title: expTitle.trim(),
      amount,
      vendor: '',
      paymentMethod: '법인카드',
      status: '완료',
      detailText: '붙임 참조',
      attachments: [],
      memo: '',
    });

    setExpTitle('');
    setExpAmount('');
    setShowExpForm(false);
  };

  const handleExportCsv = () => {
    const filename = exportExpensesToCsv(visibleExpenses, budgets);
    onNotify(`엑셀(CSV) 저장 완료: ${filename}`);
  };

  const columns = useMemo<TableColumn<ExpenseRow>[]>(
    () => [
      {
        key: 'date',
        header: '일자',
        width: pixel(96),
        renderCell: (row) => (
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {row.date}
          </Text>
        ),
      },
      {
        key: 'title',
        header: '지출 건명',
        width: proportional(1.2, { minWidth: 200 }),
        renderCell: (row) => (
          <VStack gap={0}>
            <Text weight="semibold">{row.title}</Text>
            {row.memo && (
              <Text type="supporting" color="secondary">
                {row.memo}
              </Text>
            )}
          </VStack>
        ),
      },
      {
        key: 'amount',
        header: '금액',
        align: 'end',
        width: proportional(1, { minWidth: 245 }),
        renderCell: (row) => (
          <VStack gap={0} align="end">
            <Text weight="semibold" hasTabularNumbers>
              {formatWithCommas(row.amount)}원
            </Text>
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {formatKoreanCurrency(row.amount)}
            </Text>
          </VStack>
        ),
      },
      {
        key: 'actions',
        header: '',
        align: 'end',
        width: pixel(120),
        renderCell: (row) => (
          <HStack gap={1} justify="end" align="center">
            <Button
              label="기안문"
              variant="ghost"
              size="sm"
              onClick={() => onOpenExpenseInDraft(row)}
            />
            <Button
              label="삭제"
              icon={<Icon icon={Trash2} size="sm" />}
              isIconOnly
              tooltip="내역 삭제"
              variant="ghost"
              size="sm"
              onClick={() => onDeleteExpense(row)}
            />
          </HStack>
        ),
      },
    ],
    [onOpenExpenseInDraft, onDeleteExpense],
  );

  return (
    <Layout height="fill" padding={0}>
      <LayoutContent padding={0} isScrollable>
        <div className="workspace-frame">
          <VStack gap={4}>
          {/* Focused Budget Switcher Row */}
          <HStack justify="between" align="center" wrap="wrap" gap={2}>
            <HStack gap={2} align="center" wrap="wrap">
              {budgets.length > 0 && budgets.length <= 3 ? (
                <SegmentedControl
                  label="사업예산 선택"
                  value={currentBudget?.id ?? ''}
                  onChange={(val) => onSelectBudget(val)}
                >
                  {budgets.map((b) => (
                    <SegmentedControlItem key={b.id} value={b.id} label={b.name} />
                  ))}
                </SegmentedControl>
              ) : budgets.length > 3 ? (
                <Selector
                  label="사업예산 선택"
                  isLabelHidden
                  value={currentBudget?.id ?? ''}
                  options={budgetSelectorOptions}
                  onChange={(val) => {
                    if (val) onSelectBudget(val);
                  }}
                  width={290}
                />
              ) : null}

              <Button
                label="예산 추가"
                icon={<Icon icon={Plus} size="sm" />}
                variant="secondary"
                size="sm"
                onClick={onAddBudget}
              />
            </HStack>

            {availableYears.length > 1 && (
              <Selector
                label="회계연도"
                isLabelHidden
                value={String(selectedFiscalYear)}
                options={yearOptions}
                onChange={(val) => {
                  if (!val) return;
                  onChangeFiscalYear(val === 'all' ? 'all' : Number(val));
                }}
                width={120}
              />
            )}
          </HStack>

          {!currentBudget ? (
            <div className="surface-card">
              <Section padding={8}>
                <EmptyState
                  icon={<Icon icon={Wallet} size="lg" />}
                  title="등록된 예산이 없습니다"
                  description="사업예산을 하나 등록하면 잔액 계산과 기안문 작성이 자동으로 연결됩니다."
                  actions={
                    <Button
                      label="첫 예산 등록하기"
                      icon={<Icon icon={Plus} size="sm" />}
                      variant="primary"
                      onClick={onAddBudget}
                    />
                  }
                />
              </Section>
            </div>
          ) : (
            <>
              {/* Toss-style Focused Hero Balance Surface (One dominant figure, quiet supporting context) */}
              <div className="surface-card">
                <VStack padding={5} gap={4}>
                  <HStack gap={3} align="start" justify="between" wrap="wrap">
                    <StackItem size="fill">
                      <VStack gap={1}>
                        <Heading level={2}>{currentBudget.name}</Heading>
                        {currentBudget.accountCode && (
                          <Text type="supporting" color="secondary">
                            {currentBudget.accountCode}
                          </Text>
                        )}
                      </VStack>
                    </StackItem>

                    <HStack gap={1} align="center">
                      <Button
                        label="예산 수정"
                        icon={<Icon icon={Pencil} size="sm" />}
                        isIconOnly
                        tooltip="예산 수정"
                        variant="ghost"
                        size="sm"
                        onClick={() => onEditBudget(currentBudget)}
                      />
                      <Button
                        label="예산 삭제"
                        icon={<Icon icon={Trash2} size="sm" />}
                        isIconOnly
                        tooltip="예산 삭제"
                        variant="ghost"
                        size="sm"
                        onClick={() => onDeleteBudget(currentBudget)}
                      />
                      <Button
                        label="기안문 쓰기"
                        icon={<Icon icon={FileText} size="sm" />}
                        variant="primary"
                        size="sm"
                        onClick={() => onOpenDraftForBudget(currentBudget)}
                      />
                    </HStack>
                  </HStack>

                  {/* Dominant Remaining Balance */}
                  <VStack gap={1}>
                    <HStack gap={2} align="center">
                      <Text type="supporting" color="secondary" weight="medium">
                        남은 잔액
                      </Text>
                      {isOverBudget && <Badge variant="error" label="예산 초과" />}
                    </HStack>

                    <div
                      className={`hero-balance-amount ${isOverBudget ? 'amount-over-budget' : ''}`}
                    >
                      {formatWithCommas(balance)}원
                    </div>

                    <Text
                      type="supporting"
                      color={isOverBudget ? 'secondary' : 'accent'}
                      weight="medium"
                      hasTabularNumbers
                    >
                      {formatKoreanCurrency(balance)}
                    </Text>
                  </VStack>

                  {/* Execution Progress & Inline Supporting Totals */}
                  <VStack gap={3}>
                    <ProgressBar
                      label="집행률"
                      value={clampedRate}
                      max={100}
                      hasValueLabel
                      formatValueLabel={() => `${rate.toFixed(1)}%`}
                      variant={progressVariant}
                    />

                    <div className="meta-strip">
                      <div className="meta-pair">
                        <Text type="supporting" color="secondary">
                          총 예산
                        </Text>
                        <Text weight="semibold" hasTabularNumbers>
                          {formatWithCommas(currentBudget.budgetAmount)}원
                        </Text>
                      </div>
                      <div className="meta-pair">
                        <Text type="supporting" color="secondary">
                          기지출 ({allBudgetExpenses.length}건)
                        </Text>
                        <Text weight="semibold" hasTabularNumbers>
                          {formatWithCommas(totalSpent)}원
                        </Text>
                      </div>
                    </div>
                  </VStack>
                </VStack>
              </div>

              {/* Focused Expense Ledger Card */}
              <div className="surface-card ledger-card">
                <VStack gap={0}>
                  {/* Ledger Header Toolbar */}
                  <HStack padding={4} gap={3} align="center" justify="between" wrap="wrap">
                    <HStack gap={2} align="center">
                      <Heading level={4}>지출 내역</Heading>
                      <Text type="supporting" color="secondary" hasTabularNumbers>
                        {visibleExpenses.length}건
                      </Text>
                    </HStack>

                    <HStack gap={2} align="center" wrap="wrap">
                      <VStack width={210}>
                        <TextInput
                          label="사용 내역 검색"
                          isLabelHidden
                          size="sm"
                          value={query}
                          onChange={setQuery}
                          placeholder="건명·일자 검색"
                          startIcon={<Icon icon={Search} size="sm" />}
                          hasClear
                        />
                      </VStack>
                      {visibleExpenses.length > 0 && (
                        <Button
                          label="CSV"
                          icon={<Icon icon={Download} size="sm" />}
                          variant="ghost"
                          size="sm"
                          tooltip="엑셀(CSV) 저장"
                          onClick={handleExportCsv}
                        />
                      )}
                      <Button
                        label={showExpForm ? '닫기' : '지출 추가'}
                        icon={<Icon icon={Plus} size="sm" />}
                        variant="secondary"
                        size="sm"
                        onClick={() => setShowExpForm((v) => !v)}
                      />
                    </HStack>
                  </HStack>

                  <Divider />

                  {/* Inline Add Expense Form */}
                  {showExpForm && (
                    <Section variant="muted" dividers={['bottom']} padding={4}>
                      <VStack as="form" gap={3} onSubmit={handleSubmitExpense}>
                        <Grid columns={{ minWidth: 160, max: 3 }} gap={3} align="end">
                          <TextInput
                            label="지출 내용"
                            placeholder="예: PC 유지보수 부품 구입"
                            value={expTitle}
                            onChange={(val) => setExpTitle(val)}
                            isRequired
                            hasAutoFocus
                          />

                          <InputGroup label="금액" isRequired>
                            <TextInput
                              label="금액"
                              isLabelHidden
                              inputMode="numeric"
                              placeholder="0"
                              value={expAmount}
                              onChange={(val) => {
                                const clean = sanitizeNumericInput(val);
                                setExpAmount(clean ? formatWithCommas(clean) : '');
                              }}
                              controlClassName="money-input"
                            />
                            <InputGroupText>원</InputGroupText>
                          </InputGroup>

                          <DateInput
                            label="지출일자"
                            value={expDate}
                            onChange={(val) => {
                              if (val) setExpDate(val);
                            }}
                          />
                        </Grid>

                        <HStack justify="end" gap={2}>
                          <Button
                            label="취소"
                            variant="ghost"
                            size="sm"
                            onClick={() => setShowExpForm(false)}
                          />
                          <Button
                            type="submit"
                            label="저장"
                            variant="primary"
                            size="sm"
                            isDisabled={!expTitle.trim() || (parseAmountOrNull(expAmount) ?? 0) <= 0}
                          />
                        </HStack>
                      </VStack>
                    </Section>
                  )}

                  {/* Expense Rows */}
                  {visibleExpenses.length === 0 ? (
                    <Section padding={6}>
                      <EmptyState
                        title={
                          trimmedQuery
                            ? '검색 조건에 맞는 지출 내역이 없습니다'
                            : '아직 등록된 사용 내역이 없습니다'
                        }
                        description={
                          trimmedQuery
                            ? '검색어를 지우면 전체 지출 내역을 다시 볼 수 있습니다.'
                            : "'지출 추가'로 바로 기록하거나, '금액 · 기안문' 탭에서 지출 반영을 눌러 보세요."
                        }
                        actions={
                          trimmedQuery ? (
                            <Button
                              label="검색 초기화"
                              variant="secondary"
                              size="sm"
                              onClick={() => setQuery('')}
                            />
                          ) : undefined
                        }
                      />
                    </Section>
                  ) : (
                    <VStack gap={0}>
                      <Table<ExpenseRow>
                        data={visibleExpenses}
                        columns={columns}
                        idKey="id"
                        density="balanced"
                        dividers="rows"
                        hasHover
                      />

                      {trimmedQuery && (
                        <>
                          <Divider />
                          <HStack padding={4} justify="between" align="center" gap={4}>
                            <Text type="supporting" color="secondary">
                              검색 내역 합계 ({visibleExpenses.length}건)
                            </Text>
                            <Text weight="semibold" hasTabularNumbers>
                              {formatWithCommas(visibleSpent)}원
                            </Text>
                          </HStack>
                        </>
                      )}
                    </VStack>
                  )}
                </VStack>
              </div>

              {visibleExpenses.length > 0 && trimmedQuery && (
                <Banner
                  status="warning"
                  title="검색 필터가 적용되어 있습니다"
                  description={`전체 ${allBudgetExpenses.length}건 중 ${visibleExpenses.length}건만 표시 중입니다.`}
                  endContent={
                    <Button
                      label="검색 초기화"
                      variant="secondary"
                      size="sm"
                      onClick={() => setQuery('')}
                    />
                  }
                />
              )}
            </>
          )}
          </VStack>
        </div>
      </LayoutContent>
    </Layout>
  );
}

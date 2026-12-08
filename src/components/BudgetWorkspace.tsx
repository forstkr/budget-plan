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
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Section } from '@astryxdesign/core/Section';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { StackItem } from '@astryxdesign/core/Stack';
import { proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { Download, FileText, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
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

function TotalRow({
  label,
  value,
  subValue,
  emphasis = 'normal',
}: {
  label: string;
  value: string;
  subValue?: string;
  emphasis?: 'normal' | 'muted' | 'strong';
}) {
  return (
    <HStack justify="between" align="center" gap={4}>
      <Text
        type={emphasis === 'strong' ? 'large' : 'body'}
        weight={emphasis === 'strong' ? 'bold' : 'medium'}
        color={emphasis === 'muted' ? 'secondary' : 'primary'}
      >
        {label}
      </Text>
      <VStack gap={0} align="end">
        <Text
          type={emphasis === 'strong' ? 'large' : 'body'}
          weight={emphasis === 'strong' ? 'bold' : 'semibold'}
          color={emphasis === 'muted' ? 'secondary' : 'primary'}
          hasTabularNumbers
        >
          {value}
        </Text>
        {subValue && (
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {subValue}
          </Text>
        )}
      </VStack>
    </HStack>
  );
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
        header: '지출일자',
        width: proportional(1, { minWidth: 112 }),
        renderCell: (row) => (
          <Text color="secondary" hasTabularNumbers>
            {row.date}
          </Text>
        ),
      },
      {
        key: 'title',
        header: '지출 건명',
        width: proportional(4, { minWidth: 220 }),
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
        header: '지출 금액',
        align: 'end',
        width: proportional(2, { minWidth: 180 }),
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
        header: '작업',
        align: 'end',
        width: proportional(1.5, { minWidth: 140 }),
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
              variant="destructive"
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
    <Layout height="fill" contentWidth={1040} padding={0}>
      <LayoutContent padding={0} isScrollable>
        <VStack padding={6} gap={6}>
          {/* Budget Switcher Row */}
          <HStack justify="between" align="center" wrap="wrap" gap={3}>
            <HStack gap={2} align="center" wrap="wrap">
              {budgets.length > 0 && budgets.length <= 4 ? (
                <SegmentedControl
                  label="사업예산 선택"
                  value={currentBudget?.id ?? ''}
                  onChange={(val) => onSelectBudget(val)}
                >
                  {budgets.map((b) => (
                    <SegmentedControlItem key={b.id} value={b.id} label={b.name} />
                  ))}
                </SegmentedControl>
              ) : budgets.length > 4 ? (
                <Selector
                  label="사업예산 선택"
                  isLabelHidden
                  value={currentBudget?.id ?? ''}
                  options={budgetSelectorOptions}
                  onChange={(val) => {
                    if (val) onSelectBudget(val);
                  }}
                  width={320}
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
                width={132}
              />
            )}
          </HStack>

          {!currentBudget ? (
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
          ) : (
            <>
              {/* table-page Masthead: Title + Actions + Record-Level MetadataList */}
              <VStack gap={5}>
                <HStack gap={3} align="center" justify="between" wrap="wrap">
                  <StackItem size="fill">
                    <Heading level={1}>{currentBudget.name}</Heading>
                  </StackItem>
                  <HStack gap={2} align="center" wrap="wrap">
                    <Button
                      label="수정"
                      icon={<Icon icon={Pencil} size="sm" />}
                      variant="ghost"
                      size="sm"
                      onClick={() => onEditBudget(currentBudget)}
                    />
                    <Button
                      label="삭제"
                      icon={<Icon icon={Trash2} size="sm" />}
                      variant="destructive"
                      size="sm"
                      onClick={() => onDeleteBudget(currentBudget)}
                    />
                    <Button
                      label="기안문 쓰기"
                      icon={<Icon icon={FileText} size="sm" />}
                      variant="primary"
                      onClick={() => onOpenDraftForBudget(currentBudget)}
                    />
                  </HStack>
                </HStack>

                <MetadataList
                  columns="multi"
                  orientation="vertical"
                  label={{ position: 'top' }}
                >
                  <MetadataListItem label="예산액">
                    <VStack gap={0}>
                      <Text size="xl" weight="bold" hasTabularNumbers>
                        {formatWithCommas(currentBudget.budgetAmount)}원
                      </Text>
                      <Text type="supporting" color="secondary" hasTabularNumbers>
                        {formatKoreanCurrency(currentBudget.budgetAmount)}
                      </Text>
                    </VStack>
                  </MetadataListItem>

                  <MetadataListItem label={`기지출액 (${allBudgetExpenses.length}건)`}>
                    <VStack gap={0}>
                      <Text size="xl" weight="bold" hasTabularNumbers>
                        {formatWithCommas(totalSpent)}원
                      </Text>
                      <Text type="supporting" color="secondary" hasTabularNumbers>
                        {formatKoreanCurrency(totalSpent)}
                      </Text>
                    </VStack>
                  </MetadataListItem>

                  <MetadataListItem label="남은 잔액">
                    <VStack gap={0}>
                      <Text
                        size="xl"
                        weight="bold"
                        color={balance < 0 ? 'primary' : 'accent'}
                        hasTabularNumbers
                      >
                        {formatWithCommas(balance)}원
                      </Text>
                      <Text type="supporting" color="secondary" hasTabularNumbers>
                        {formatKoreanCurrency(balance)}
                      </Text>
                    </VStack>
                  </MetadataListItem>

                  {currentBudget.accountCode && (
                    <MetadataListItem label="예산과목">
                      <Text color="secondary">{currentBudget.accountCode}</Text>
                    </MetadataListItem>
                  )}
                </MetadataList>

                <ProgressBar
                  label="집행률"
                  value={clampedRate}
                  max={100}
                  hasValueLabel
                  formatValueLabel={() => `${rate.toFixed(1)}%`}
                  variant={progressVariant}
                />
              </VStack>

              <Divider />

              {/* Table Toolbar: Actions + Search (table-page pattern) */}
              <HStack gap={3} align="center" justify="between" wrap="wrap">
                <HStack gap={2} align="center">
                  <Button
                    label={showExpForm ? '입력 닫기' : '지출 추가'}
                    icon={<Icon icon={Plus} size="sm" />}
                    variant="secondary"
                    onClick={() => setShowExpForm((v) => !v)}
                  />
                  {visibleExpenses.length > 0 && (
                    <Button
                      label="엑셀(CSV)"
                      icon={<Icon icon={Download} size="sm" />}
                      variant="ghost"
                      onClick={handleExportCsv}
                    />
                  )}
                </HStack>

                <VStack width={280}>
                  <TextInput
                    label="사용 내역 검색"
                    isLabelHidden
                    value={query}
                    onChange={setQuery}
                    placeholder="지출 건명·일자 검색…"
                    startIcon={<Icon icon="search" size="sm" />}
                    hasClear
                  />
                </VStack>
              </HStack>

              {/* Inline Add Expense Section (frameless muted Section, no nested card) */}
              {showExpForm && (
                <Section variant="muted" dividers={['top', 'bottom']} padding={4}>
                  <VStack as="form" gap={3} onSubmit={handleSubmitExpense}>
                    <Grid columns={{ minWidth: 180, max: 3 }} gap={3} align="end">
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

              {/* Expense Data Table + Ledger Summary (table-page pattern) */}
              <VStack gap={5}>
                {visibleExpenses.length === 0 ? (
                  <EmptyState
                    title={
                      trimmedQuery
                        ? '검색 조건에 맞는 지출 내역이 없습니다'
                        : '아직 등록된 사용 내역이 없습니다'
                    }
                    description={
                      trimmedQuery
                        ? '검색어를 지우면 전체 지출 내역을 다시 볼 수 있습니다.'
                        : "위 '지출 추가' 버튼으로 바로 기록하거나, '금액 · 기안문' 탭에서 지출 반영을 눌러 보세요."
                    }
                    actions={
                      trimmedQuery ? (
                        <Button
                          label="검색 초기화"
                          variant="secondary"
                          onClick={() => setQuery('')}
                        />
                      ) : undefined
                    }
                  />
                ) : (
                  <VStack gap={4}>
                    <Table<ExpenseRow>
                      data={visibleExpenses}
                      columns={columns}
                      idKey="id"
                      density="balanced"
                      dividers="rows"
                      hasHover
                    />

                    <VStack gap={3}>
                      <Divider />
                      <TotalRow
                        label={
                          trimmedQuery
                            ? `검색 내역 합계 (${visibleExpenses.length}건)`
                            : `기지출 합계 (${allBudgetExpenses.length}건)`
                        }
                        value={`${formatWithCommas(visibleSpent)}원`}
                        emphasis="muted"
                      />
                      <TotalRow
                        label="사업예산"
                        value={`${formatWithCommas(currentBudget.budgetAmount)}원`}
                        emphasis="muted"
                      />
                      <Divider />
                      <TotalRow
                        label="남은 잔액"
                        value={`${formatWithCommas(balance)}원`}
                        subValue={formatKoreanCurrency(balance)}
                        emphasis="strong"
                      />
                      <Divider />
                    </VStack>
                  </VStack>
                )}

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
              </VStack>
            </>
          )}
        </VStack>
      </LayoutContent>
    </Layout>
  );
}

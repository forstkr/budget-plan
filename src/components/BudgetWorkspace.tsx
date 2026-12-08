import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { InputGroup, InputGroupText } from '@astryxdesign/core/InputGroup';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { Download, FileText, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { useMemo, useState, type ComponentProps, type FormEvent } from 'react';

type ISODateString = NonNullable<ComponentProps<typeof DateInput>['value']>;
import type { BudgetItem, ExpenseRecord } from '../types';
import { exportExpensesToCsv } from '../utils/csvExport';
import {
  formatKoreanCurrency,
  formatWithCommas,
  parseAmountOrNull,
  sanitizeNumericInput,
} from '../utils/koreanCurrency';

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
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState<ISODateString>(
    () => new Date().toISOString().slice(0, 10) as ISODateString,
  );

  const currentBudget = useMemo(
    () => budgets.find((b) => b.id === selectedBudgetId) ?? budgets[0] ?? null,
    [budgets, selectedBudgetId],
  );

  const currentExpenses = useMemo(() => {
    if (!currentBudget) return [];
    return expenses
      .filter((e) => e.budgetId === currentBudget.id)
      .sort((a, b) =>
        a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt.localeCompare(a.createdAt),
      );
  }, [expenses, currentBudget]);

  const spent = useMemo(
    () => currentExpenses.reduce((sum, e) => sum + e.amount, 0),
    [currentExpenses],
  );

  const balance = currentBudget ? currentBudget.budgetAmount - spent : 0;
  const rate =
    currentBudget && currentBudget.budgetAmount > 0
      ? (spent / currentBudget.budgetAmount) * 100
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
    const filename = exportExpensesToCsv(currentExpenses, budgets);
    onNotify(`엑셀(CSV) 저장 완료: ${filename}`);
  };

  return (
    <VStack gap={5}>
      {/* Top: Budget Selector Bar */}
      <HStack justify="between" align="center" wrap="wrap" gap={3}>
        <HStack gap={2} wrap="wrap" align="center">
          {budgets.map((b) => (
            <Button
              key={b.id}
              label={b.name}
              variant={currentBudget?.id === b.id ? 'primary' : 'secondary'}
              size="md"
              onClick={() => onSelectBudget(b.id)}
            />
          ))}
          <Button
            label="예산 추가"
            icon={<Plus size={16} />}
            variant="ghost"
            size="md"
            onClick={onAddBudget}
          />
        </HStack>

        {availableYears.length > 1 && (
          <Selector
            label="회계연도 선택"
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
        <Card padding={6}>
          <EmptyState
            icon={<Wallet size={32} />}
            title="등록된 예산이 없습니다"
            description="사업예산을 하나 등록하면 잔액 계산과 기안문 작성이 자동으로 연결됩니다."
            actions={
              <Button
                label="첫 예산 등록하기"
                icon={<Plus size={16} />}
                variant="primary"
                onClick={onAddBudget}
              />
            }
          />
        </Card>
      ) : (
        <>
          {/* Selected Budget Summary Card */}
          <Card padding={5}>
            <VStack gap={4}>
              <HStack justify="between" align="start" wrap="wrap" gap={3}>
                <VStack gap={1}>
                  <Heading level={1}>{currentBudget.name}</Heading>
                  {currentBudget.accountCode && (
                    <Text color="secondary">{currentBudget.accountCode}</Text>
                  )}
                </VStack>

                <HStack gap={2} wrap="wrap" align="center">
                  <Button
                    label="기안문 쓰기"
                    icon={<FileText size={16} />}
                    variant="primary"
                    onClick={() => onOpenDraftForBudget(currentBudget)}
                  />
                  <Button
                    label="수정"
                    icon={<Pencil size={15} />}
                    variant="secondary"
                    onClick={() => onEditBudget(currentBudget)}
                  />
                  <Button
                    label="삭제"
                    icon={<Trash2 size={15} />}
                    variant="destructive"
                    onClick={() => onDeleteBudget(currentBudget)}
                  />
                </HStack>
              </HStack>

              <Divider />

              <Grid columns={{ minWidth: 200, max: 3 }} gap={4}>
                <VStack gap={1}>
                  <Text type="label" color="secondary">
                    예산액
                  </Text>
                  <Text size="2xl" weight="bold" hasTabularNumbers>
                    {formatWithCommas(currentBudget.budgetAmount)}원
                  </Text>
                  <Text type="supporting" color="secondary" hasTabularNumbers>
                    {formatKoreanCurrency(currentBudget.budgetAmount)}
                  </Text>
                </VStack>

                <VStack gap={1}>
                  <Text type="label" color="secondary">
                    기지출액 ({currentExpenses.length}건)
                  </Text>
                  <Text size="2xl" weight="bold" hasTabularNumbers>
                    {formatWithCommas(spent)}원
                  </Text>
                  <Text type="supporting" color="secondary" hasTabularNumbers>
                    {formatKoreanCurrency(spent)}
                  </Text>
                </VStack>

                <VStack gap={1}>
                  <Text type="label" color="secondary">
                    남은 잔액
                  </Text>
                  <Text
                    size="2xl"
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
              </Grid>

              <ProgressBar
                label="집행률"
                value={clampedRate}
                max={100}
                hasValueLabel
                formatValueLabel={() => `${rate.toFixed(1)}%`}
                variant={progressVariant}
              />
            </VStack>
          </Card>

          {/* Expense History Card */}
          <Card padding={5}>
            <VStack gap={4}>
              <HStack justify="between" align="center" wrap="wrap" gap={2}>
                <Heading level={2}>사용 내역</Heading>
                <HStack gap={2} align="center">
                  {currentExpenses.length > 0 && (
                    <Button
                      label="엑셀(CSV)"
                      icon={<Download size={15} />}
                      variant="ghost"
                      size="sm"
                      onClick={handleExportCsv}
                    />
                  )}
                  <Button
                    label={showExpForm ? '입력 닫기' : '지출 추가'}
                    icon={<Plus size={15} />}
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowExpForm((v) => !v)}
                  />
                </HStack>
              </HStack>

              {showExpForm && (
                <Card variant="muted" padding={4}>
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
                </Card>
              )}

              {currentExpenses.length === 0 ? (
                <EmptyState
                  title="아직 등록된 사용 내역이 없습니다"
                  description="위 '지출 추가' 버튼으로 바로 기록하거나, '금액 · 기안문' 탭에서 지출 반영을 눌러 보세요."
                  isCompact
                />
              ) : (
                <List hasDividers edge="flush" density="spacious">
                  {currentExpenses.map((exp) => (
                    <ListItem
                      key={exp.id}
                      label={
                        <Text weight="semibold" size="base">
                          {exp.title}
                        </Text>
                      }
                      description={
                        <Text type="supporting" color="secondary" hasTabularNumbers>
                          {exp.date}
                        </Text>
                      }
                      endContent={
                        <HStack gap={2} align="center">
                          <Text size="lg" weight="bold" hasTabularNumbers>
                            {formatWithCommas(exp.amount)}원
                          </Text>
                          <Button
                            label="기안문"
                            variant="ghost"
                            size="sm"
                            onClick={() => onOpenExpenseInDraft(exp)}
                          />
                          <Button
                            label="삭제"
                            variant="destructive"
                            size="sm"
                            onClick={() => onDeleteExpense(exp)}
                          />
                        </HStack>
                      }
                    />
                  ))}
                </List>
              )}
            </VStack>
          </Card>
        </>
      )}
    </VStack>
  );
}

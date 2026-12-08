import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { InputGroup, InputGroupText } from '@astryxdesign/core/InputGroup';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { useState, type FormEvent } from 'react';
import type { BudgetItem } from '../types';
import {
  formatKoreanCurrency,
  formatWithCommas,
  parseAmountOrNull,
  sanitizeNumericInput,
} from '../utils/koreanCurrency';

interface BudgetModalProps {
  isOpen: boolean;
  editingBudget: BudgetItem | null;
  defaultFiscalYear: number;
  onClose: () => void;
  onSave: (data: Omit<BudgetItem, 'id' | 'createdAt' | 'updatedAt'>, editingId?: string) => void;
}

export function BudgetModal({
  isOpen,
  editingBudget,
  defaultFiscalYear,
  onClose,
  onSave,
}: BudgetModalProps) {
  const [fiscalYear, setFiscalYear] = useState<string>(
    String(editingBudget?.fiscalYear ?? defaultFiscalYear),
  );
  const [name, setName] = useState(editingBudget?.name ?? '');
  const [amountInput, setAmountInput] = useState(
    editingBudget ? formatWithCommas(editingBudget.budgetAmount) : '',
  );
  const [accountCode, setAccountCode] = useState(editingBudget?.accountCode ?? '');

  const parsedAmount = parseAmountOrNull(amountInput);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const yearNum = Number(fiscalYear.replace(/[^0-9]/g, '')) || defaultFiscalYear;
    onSave(
      {
        fiscalYear: Math.min(Math.max(yearNum, 2020), 2040),
        name: name.trim(),
        department: editingBudget?.department ?? '',
        budgetAmount: parsedAmount ?? 0,
        accountCode: accountCode.trim(),
        accountParts: editingBudget?.accountParts,
        memo: editingBudget?.memo ?? '',
      },
      editingBudget?.id,
    );
  };

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      width={520}
      purpose="form"
      padding={5}
    >
      <VStack as="form" gap={4} onSubmit={handleSubmit}>
        <DialogHeader
          title={editingBudget ? '예산 수정' : '새 예산 추가'}
          onOpenChange={(open) => {
            if (!open) onClose();
          }}
        />

        <VStack gap={4}>
          <TextInput
            label="사업명"
            placeholder="예: 행정전산망 유지관리"
            value={name}
            onChange={(val) => setName(val)}
            isRequired
            hasAutoFocus
            size="lg"
          />

          <VStack gap={1}>
            <InputGroup label="총 예산액" isRequired size="lg">
              <TextInput
                label="총 예산액"
                isLabelHidden
                inputMode="numeric"
                placeholder="0"
                value={amountInput}
                onChange={(val) => {
                  const clean = sanitizeNumericInput(val);
                  setAmountInput(clean ? formatWithCommas(clean) : '');
                }}
                controlClassName="money-input"
              />
              <InputGroupText>원</InputGroupText>
            </InputGroup>
            {parsedAmount !== null && (
              <Text type="supporting" color="accent" hasTabularNumbers>
                {formatKoreanCurrency(parsedAmount)}
              </Text>
            )}
          </VStack>

          <TextArea
            label="예산과목"
            description="기안문 6번 항목에 자동으로 반영됩니다."
            placeholder="예: 활기찬 행정운영, 정보통신 인프라구축, 행정전산망 유지관리, 201)일반운영비, 01)사무관리비"
            rows={2}
            value={accountCode}
            onChange={(val) => setAccountCode(val)}
          />

          <TextInput
            label="회계연도"
            inputMode="numeric"
            value={fiscalYear}
            onChange={(val) => setFiscalYear(val.replace(/[^0-9]/g, '').slice(0, 4))}
            width={160}
          />
        </VStack>

        <HStack justify="end" gap={2}>
          <Button label="취소" variant="secondary" onClick={onClose} />
          <Button
            type="submit"
            label="저장"
            variant="primary"
            isDisabled={!name.trim() || parsedAmount === null}
          />
        </HStack>
      </VStack>
    </Dialog>
  );
}

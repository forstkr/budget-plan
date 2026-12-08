import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { Download, FileSpreadsheet, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useRef, type ChangeEvent } from 'react';
import type { AppDataSnapshot, AppSettings, BudgetItem, DraftTemplate, ExpenseRecord } from '../types';
import { exportExpensesToCsv, exportJsonBackup, parseJsonBackup } from '../utils/csvExport';

interface BackupModalProps {
  isOpen: boolean;
  budgets: BudgetItem[];
  expenses: ExpenseRecord[];
  customTemplates: DraftTemplate[];
  settings: AppSettings;
  onRestoreBackup: (snapshot: AppDataSnapshot) => void;
  onLoadSampleData: () => void;
  onResetAll: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export function BackupModal({
  isOpen,
  budgets,
  expenses,
  customTemplates,
  settings,
  onRestoreBackup,
  onLoadSampleData,
  onResetAll,
  onNotify,
  onClose,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportJson = () => {
    const filename = exportJsonBackup({
      version: 1,
      exportedAt: new Date().toISOString(),
      budgets,
      expenses,
      customTemplates,
      settings,
    });
    onNotify(`백업 저장 완료: ${filename}`);
  };

  const handleExportCsv = () => {
    const filename = exportExpensesToCsv(expenses, budgets);
    onNotify(`엑셀(CSV) 저장 완료: ${filename}`);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const snapshot = parseJsonBackup(text);
      onRestoreBackup(snapshot);
      onNotify(`복원 완료 (예산 ${snapshot.budgets.length}건, 지출 ${snapshot.expenses.length}건)`);
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '백업 파일을 읽지 못했습니다.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      width={500}
      padding={5}
    >
      <VStack gap={4}>
        <DialogHeader
          title="데이터 백업 · 복원"
          onOpenChange={(open) => {
            if (!open) onClose();
          }}
        />

        <Text color="secondary">
          모든 데이터는 현재 브라우저에 자동 저장됩니다. 다른 PC로 옮기거나 백업할 때 JSON 파일로
          저장하거나 복원하세요.
        </Text>

        <Grid columns={2} gap={2}>
          <Button
            label="JSON 백업"
            icon={<Icon icon={Download} size="sm" />}
            variant="primary"
            width="100%"
            onClick={handleExportJson}
          />
          <Button
            label="JSON 복원"
            icon={<Icon icon={Upload} size="sm" />}
            variant="secondary"
            width="100%"
            onClick={() => fileInputRef.current?.click()}
          />
        </Grid>

        <Button
          label="전체 사용 내역 엑셀(CSV) 저장"
          icon={<Icon icon={FileSpreadsheet} size="sm" />}
          variant="secondary"
          width="100%"
          isDisabled={expenses.length === 0}
          onClick={handleExportCsv}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden-file-input"
          onChange={handleFileChange}
        />

        <Divider />

        <HStack justify="between" wrap="wrap" gap={2}>
          <Button
            label="예시 데이터"
            icon={<Icon icon={RotateCcw} size="sm" />}
            variant="ghost"
            size="sm"
            onClick={() => {
              if (window.confirm('현재 데이터를 예시 데이터로 교체할까요?')) {
                onLoadSampleData();
                onClose();
              }
            }}
          />
          <Button
            label="전체 비우기"
            icon={<Icon icon={Trash2} size="sm" />}
            variant="destructive"
            size="sm"
            onClick={() => {
              if (window.confirm('모든 예산과 사용 내역을 삭제할까요?')) {
                onResetAll();
                onClose();
              }
            }}
          />
        </HStack>
      </VStack>
    </Dialog>
  );
}

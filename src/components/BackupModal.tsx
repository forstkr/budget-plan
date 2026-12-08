import { Download, FileSpreadsheet, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useRef, type ChangeEvent } from 'react';
import type {
  AppDataSnapshot,
  AppSettings,
  BudgetItem,
  DraftTemplate,
  ExpenseRecord,
} from '../types';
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

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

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
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="backup-modal-title"
      >
        <div className="modal-header">
          <h2 id="backup-modal-title" className="modal-title">
            데이터 백업 · 복원
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-icon"
            aria-label="닫기"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <p className="field-desc" style={{ fontSize: 13.5, lineHeight: 1.55 }}>
          모든 데이터는 현재 브라우저에 자동 저장됩니다. 다른 PC로 옮기거나 백업할 때 JSON 파일로
          저장하거나 복원하세요.
        </p>

        <div className="grid-2">
          <button type="button" className="btn btn-primary btn-full" onClick={handleExportJson}>
            <Download size={15} />
            <span>JSON 백업</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-full"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} />
            <span>JSON 복원</span>
          </button>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-full"
          disabled={expenses.length === 0}
          onClick={handleExportCsv}
        >
          <FileSpreadsheet size={15} />
          <span>전체 사용 내역 엑셀(CSV) 저장</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden-file-input"
          onChange={handleFileChange}
        />

        <hr className="divider" />

        <div className="modal-footer-between">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              if (window.confirm('현재 데이터를 예시 데이터로 교체할까요?')) {
                onLoadSampleData();
                onClose();
              }
            }}
          >
            <RotateCcw size={14} />
            <span>예시 데이터</span>
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => {
              if (window.confirm('모든 예산과 사용 내역을 삭제할까요?')) {
                onResetAll();
                onClose();
              }
            }}
          >
            <Trash2 size={14} />
            <span>전체 비우기</span>
          </button>
        </div>
      </div>
    </div>
  );
}

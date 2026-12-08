import { Download, FileSpreadsheet, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { useRef, type ChangeEvent } from 'react';
import type { AppDataSnapshot, AppSettings, BudgetItem, DraftTemplate, ExpenseRecord } from '../types';
import { exportExpensesToCsv, exportJsonBackup, parseJsonBackup } from '../utils/csvExport';

interface BackupModalProps {
  budgets: BudgetItem[];
  expenses: ExpenseRecord[];
  customTemplates: DraftTemplate[];
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRestoreBackup: (snapshot: AppDataSnapshot) => void;
  onLoadSampleData: () => void;
  onResetAll: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export function BackupModal({
  budgets,
  expenses,
  customTemplates,
  settings,
  onUpdateSettings,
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
    onNotify(`백업 파일 저장 완료: ${filename}`);
  };

  const handleExportCsv = () => {
    const filename = exportExpensesToCsv(expenses, budgets, settings.appendJeong);
    onNotify(`엑셀용 CSV 다운로드 완료: ${filename}`);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const snapshot = parseJsonBackup(text);
      onRestoreBackup(snapshot);
      onNotify(`백업 복원 완료 (예산 ${snapshot.budgets.length}건, 지출 ${snapshot.expenses.length}건)`);
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '백업 파일을 읽지 못했습니다.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="backup-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="backup-modal-title">데이터 백업 · 복원 및 기본 설정</h2>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="alert-banner alert-info">
            <span>
              모든 예산·지출·커스텀 템플릿 데이터는 현재 브라우저(<code>localStorage</code>)에 자동 저장됩니다.
              PC를 옮기거나 정기 백업이 필요할 때 아래 JSON 내보내기를 이용해 주세요.
            </span>
          </div>

          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontWeight: 700, marginBottom: 10 }}>공문서 표기 기본 설정</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label className="toggle-label">
                <input
                  type="checkbox"
                  checked={settings.appendJeong}
                  onChange={(e) => onUpdateSettings({ appendJeong: e.target.checked })}
                />
                <span>한글 금액 뒤에 &apos;정(正)&apos; 붙이기 (예: 금일만원정)</span>
              </label>

              <label className="toggle-label">
                <input
                  type="checkbox"
                  checked={settings.boldRequiredAmount}
                  onChange={(e) => onUpdateSettings({ boldRequiredAmount: e.target.checked })}
                />
                <span>기안문 3번 &apos;소 요 액&apos; 항목 굵게(Bold) 강조</span>
              </label>

              <div className="form-grid" style={{ marginTop: 4 }}>
                <div className="form-field">
                  <label className="form-label" htmlFor="set-label-style">1번 예산 항목명</label>
                  <select
                    id="set-label-style"
                    className="select"
                    value={settings.budgetLabelStyle}
                    onChange={(e) =>
                      onUpdateSettings({
                        budgetLabelStyle: e.target.value as AppSettings['budgetLabelStyle'],
                      })
                    }
                  >
                    <option value="예 산 액">1. 예 산 액 (공문서 기본)</option>
                    <option value="사업예산">1. 사업예산 (기존 변환기 호환)</option>
                  </select>
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="set-doc-font">기안문/HWPX 기본 글꼴</label>
                  <select
                    id="set-doc-font"
                    className="select"
                    value={settings.docFontFamily}
                    onChange={(e) =>
                      onUpdateSettings({
                        docFontFamily: e.target.value as AppSettings['docFontFamily'],
                      })
                    }
                  >
                    <option value="hamchorom">함초롬돋움 (한/글 기본)</option>
                    <option value="malgun">맑은 고딕</option>
                    <option value="myeongjo">함초롬바탕 (명조)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontWeight: 700, marginBottom: 10 }}>
              파일 백업 · 내보내기 (예산 {budgets.length}건 · 지출 {expenses.length}건 · 템플릿 {customTemplates.length}건)
            </div>
            <div className="action-bar-grid">
              <button type="button" className="btn btn-primary" onClick={handleExportJson}>
                <Download size={15} />
                <span>JSON 전체 백업</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={15} />
                <span>JSON 백업 복원</span>
              </button>
              <button
                type="button"
                className="btn btn-soft full"
                onClick={handleExportCsv}
                disabled={expenses.length === 0}
              >
                <FileSpreadsheet size={15} />
                <span>전체 사용 내역 엑셀(CSV) 다운로드</span>
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
          </div>

          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontWeight: 700, marginBottom: 10 }}>초기화 및 예시 데이터</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  if (window.confirm('현재 데이터를 예시 데이터로 교체할까요?')) {
                    onLoadSampleData();
                    onClose();
                  }
                }}
              >
                <RotateCcw size={14} />
                <span>예시 데이터 불러오기</span>
              </button>
              <button
                type="button"
                className="btn btn-danger-ghost btn-sm"
                onClick={() => {
                  if (window.confirm('등록된 모든 예산과 사용 내역을 삭제하고 초기화할까요?')) {
                    onResetAll();
                    onClose();
                  }
                }}
              >
                <Trash2 size={14} />
                <span>전체 데이터 비우기</span>
              </button>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}

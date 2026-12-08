import { Database, Moon, Sun, Wallet } from 'lucide-react';
import type { ActiveTab } from '../types';

interface TopNavProps {
  activeTab: ActiveTab;
  colorMode: 'light' | 'dark';
  onSelectTab: (tab: ActiveTab) => void;
  onToggleColorMode: () => void;
  onOpenBackup: () => void;
}

export function TopNav({
  activeTab,
  colorMode,
  onSelectTab,
  onToggleColorMode,
  onOpenBackup,
}: TopNavProps) {
  return (
    <header className="topbar-shell no-print">
      <nav className="topbar-inner" aria-label="예산플랜 상단 내비게이션">
        <div className="topbar-brand">
          <span className="brand-mark" aria-hidden="true">
            <Wallet size={16} strokeWidth={2} />
          </span>
          <span className="brand-title">예산플랜</span>
        </div>

        <div className="topbar-tabs" role="tablist" aria-label="작업 화면 전환">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'budget'}
            className={`tab-btn ${activeTab === 'budget' ? 'active' : ''}`}
            onClick={() => onSelectTab('budget')}
          >
            예산 · 내역
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'draft'}
            className={`tab-btn ${activeTab === 'draft' ? 'active' : ''}`}
            onClick={() => onSelectTab('draft')}
          >
            금액 · 기안문
          </button>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-icon"
            aria-label={colorMode === 'light' ? '다크 모드로 전환' : '라이트 모드로 전환'}
            title={colorMode === 'light' ? '다크 모드' : '라이트 모드'}
            onClick={onToggleColorMode}
          >
            {colorMode === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onOpenBackup}
          >
            <Database size={15} />
            <span>백업</span>
          </button>
        </div>
      </nav>
    </header>
  );
}

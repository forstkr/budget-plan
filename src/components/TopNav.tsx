import { Database } from 'lucide-react';
import type { ActiveTab } from '../types';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenBackup: () => void;
}

const TABS: { id: ActiveTab; label: string }[] = [
  { id: 'budget', label: '예산 · 내역' },
  { id: 'draft', label: '기안문' },
  { id: 'converter', label: '금액 변환' },
];

export function TopNav({ activeTab, onSelectTab, onOpenBackup }: TopNavProps) {
  return (
    <header className="topnav">
      <div className="topnav-inner">
        <div className="brand-link">
          <span className="brand-dot" aria-hidden="true" />
          <span>예산플랜</span>
        </div>

        <nav className="topnav-tabs" aria-label="주 메뉴">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              id={`nav-${t.id}`}
              className={`tab-btn ${activeTab === t.id ? 'active' : ''}`}
              onClick={() => onSelectTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="topnav-util">
          <button
            type="button"
            id="btn-open-backup"
            className="btn btn-ghost btn-sm"
            onClick={onOpenBackup}
          >
            <Database size={16} />
            <span>백업</span>
          </button>
        </div>
      </div>
    </header>
  );
}

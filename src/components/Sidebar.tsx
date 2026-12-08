import {
  Calculator,
  Database,
  FileText,
  LayoutDashboard,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import type { ActiveTab } from '../types';
import { formatWithCommas } from '../utils/koreanCurrency';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenBackup: () => void;
  budgetCount: number;
  expenseCount: number;
  totalBudget: number;
  totalSpent: number;
  fiscalYearLabel: string;
}

const NAV_ITEMS: { id: ActiveTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: '예산 관리 · 대시보드', shortLabel: '예산관리', icon: LayoutDashboard },
  { id: 'draft', label: '기안문 작성 · HWPX', shortLabel: '기안문', icon: FileText },
  { id: 'expenses', label: '예산 사용 내역', shortLabel: '사용내역', icon: ReceiptText },
  { id: 'converter', label: '빠른 금액 변환기', shortLabel: '금액변환', icon: Calculator },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  onOpenBackup,
  budgetCount,
  expenseCount,
  totalBudget,
  totalSpent,
  fiscalYearLabel,
}: SidebarProps) {
  const rate = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 1000) / 10 : 0;
  const clampedRate = Math.min(Math.max(rate, 0), 100);
  const fillClass = rate > 100 ? 'danger' : rate >= 80 ? 'warn' : '';

  const getBadge = (id: ActiveTab): number | null => {
    if (id === 'dashboard') return budgetCount;
    if (id === 'expenses') return expenseCount;
    return null;
  };

  return (
    <>
      <aside className="sidebar" aria-label="주 메뉴">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Wallet size={20} />
          </div>
          <div>
            <div className="brand-title">예산플랜</div>
            <div className="brand-sub">budget-plan · 행정실무</div>
          </div>
        </div>

        <div className="nav-section-label">워크스페이스</div>
        <nav className="nav-list">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const badge = getBadge(item.id);
            return (
              <button
                key={item.id}
                type="button"
                id={`nav-${item.id}`}
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => onSelectTab(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {badge !== null && <span className="nav-item-badge num">{badge}</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-summary-box">
            <div className="sidebar-summary-label">{fiscalYearLabel} 전체 집행률</div>
            <div className="sidebar-summary-value num">{rate.toFixed(1)}%</div>
            <div className="sidebar-summary-bar" role="progressbar" aria-valuenow={clampedRate} aria-valuemin={0} aria-valuemax={100}>
              <div
                className={`sidebar-summary-fill ${fillClass}`}
                style={{ width: `${clampedRate}%` }}
              />
            </div>
            <div className="sidebar-summary-label num" style={{ marginTop: 6 }}>
              잔액 {formatWithCommas(totalBudget - totalSpent)}원
            </div>
          </div>

          <button
            type="button"
            id="btn-open-backup"
            className="sidebar-btn"
            onClick={onOpenBackup}
          >
            <Database size={15} />
            <span>백업 · 복원 / 설정</span>
          </button>
        </div>
      </aside>

      <header className="mobile-header">
        <div className="mobile-header-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Wallet size={18} color="#60a5fa" />
            <strong style={{ fontSize: '0.96rem' }}>예산플랜 (budget-plan)</strong>
          </div>
          <button
            type="button"
            className="sidebar-btn"
            style={{ width: 'auto', padding: '5px 10px' }}
            onClick={onOpenBackup}
          >
            <Database size={14} />
            <span>백업</span>
          </button>
        </div>
        <nav className="mobile-nav" aria-label="모바일 메뉴">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`mobile-nav-btn ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => onSelectTab(item.id)}
              >
                <Icon size={16} />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </header>
    </>
  );
}

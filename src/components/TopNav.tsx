import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { TopNav as AstryxTopNav, TopNavHeading } from '@astryxdesign/core/TopNav';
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
    <div className="topbar-shell">
      <div className="topbar-inner">
        <AstryxTopNav
          label="예산플랜 상단 내비게이션"
          heading={
            <TopNavHeading
              logo={
                <span className="brand-mark" aria-hidden="true">
                  <Icon icon={Wallet} size="sm" />
                </span>
              }
              heading="예산플랜"
            />
          }
          centerContent={
            <TabList
              value={activeTab}
              onChange={(val) => onSelectTab(val as ActiveTab)}
              size="md"
            >
              <Tab value="budget" label="예산 · 내역" />
              <Tab value="draft" label="금액 · 기안문" />
            </TabList>
          }
          endContent={
            <HStack gap={1} align="center">
              <Button
                label={colorMode === 'light' ? '다크 모드로 전환' : '라이트 모드로 전환'}
                icon={<Icon icon={colorMode === 'light' ? Moon : Sun} size="sm" />}
                isIconOnly
                variant="ghost"
                size="sm"
                tooltip={colorMode === 'light' ? '다크 모드' : '라이트 모드'}
                onClick={onToggleColorMode}
              />
              <Button
                label="백업"
                icon={<Icon icon={Database} size="sm" />}
                variant="ghost"
                size="sm"
                onClick={onOpenBackup}
              />
            </HStack>
          }
        />
      </div>
    </div>
  );
}

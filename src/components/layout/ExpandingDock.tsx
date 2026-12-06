import React, { useRef } from 'react';
import type { TabId } from '../../types/navigation';
import './expanding-dock.css';

export interface DockNavItem {
  id: TabId;
  label: string;
  icon: React.ElementType;
  badgeCount?: number;
}

interface ExpandingDockProps {
  items: DockNavItem[];
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
  ariaLabel?: string;
}

export const ExpandingDock: React.FC<ExpandingDockProps> = ({
  items,
  activeTab,
  onSelect,
  ariaLabel = 'ناوبری اصلی',
}) => {
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const isRtl =
      typeof document !== 'undefined' &&
      (document.documentElement.dir === 'rtl' ||
        getComputedStyle(e.currentTarget).direction === 'rtl');

    const forwardKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
    const backKey = isRtl ? 'ArrowRight' : 'ArrowLeft';

    let nextIndex = -1;
    if (e.key === forwardKey) {
      nextIndex = (idx + 1) % items.length;
    } else if (e.key === backKey) {
      nextIndex = (idx + items.length - 1) % items.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = items.length - 1;
    }

    if (nextIndex < 0) return;
    e.preventDefault();
    const target = items[nextIndex];
    onSelect(target.id);
    buttonRefs.current[nextIndex]?.focus({ preventScroll: true });
  };

  return (
    <div className="pj-dock-wrap">
      <nav
        className="pj-dock"
        role="tablist"
        aria-label={ariaLabel}
        aria-orientation="horizontal"
      >
        {items.map((item, idx) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const count = item.badgeCount ?? 0;

          return (
            <button
              key={item.id}
              ref={(el) => {
                buttonRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={item.label}
              tabIndex={isActive || (activeTab === 'profile' && idx === 0) ? 0 : -1}
              onClick={() => onSelect(item.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className="pj-dock-btn"
            >
              <Icon strokeWidth={isActive ? 2.1 : 1.7} aria-hidden="true" />
              <span className="pj-dock-label" aria-hidden="true">
                {item.label}
              </span>
              {count > 0 && <span className="pj-dock-badge">{count}</span>}
            </button>
          );
        })}
      </nav>
    </div>
  );
};

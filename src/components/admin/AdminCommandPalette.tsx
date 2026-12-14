import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Command,
  CornerDownLeft,
  Download,
  RefreshCw,
  Search,
  SlidersHorizontal,
  SunMoon,
  User,
  X,
} from 'lucide-react';

export interface CommandItem {
  id: string;
  group: 'ناوبری' | 'عملیات سریع' | 'دانشجویان';
  label: string;
  hint?: string;
  icon: React.ElementType;
  onSelect: () => void;
}

interface AdminCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  navCommands: {
    id: string;
    label: string;
    icon: React.ElementType;
    onSelect: () => void;
  }[];
  users: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    university: string;
  }[];
  density: 'comfortable' | 'compact';
  onToggleDensity: () => void;
  onToggleTheme: () => void;
  onRefresh: () => void;
  onExportCsv?: () => void;
  onSelectUser: (userId: string) => void;
}

export const AdminCommandPalette: React.FC<AdminCommandPaletteProps> = ({
  open,
  onClose,
  navCommands,
  users,
  density,
  onToggleDensity,
  onToggleTheme,
  onRefresh,
  onExportCsv,
  onSelectUser,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: CommandItem[] = [];

    for (const nav of navCommands) {
      list.push({
        id: `nav-${nav.id}`,
        group: 'ناوبری',
        label: `رفتن به ${nav.label}`,
        hint: 'بخش',
        icon: nav.icon,
        onSelect: nav.onSelect,
      });
    }

    list.push(
      {
        id: 'act-refresh',
        group: 'عملیات سریع',
        label: 'بروزرسانی اطلاعات سرور',
        hint: 'Sync',
        icon: RefreshCw,
        onSelect: onRefresh,
      },
      {
        id: 'act-theme',
        group: 'عملیات سریع',
        label: 'تغییر تم روز / شب',
        hint: 'Theme',
        icon: SunMoon,
        onSelect: onToggleTheme,
      },
      {
        id: 'act-density',
        group: 'عملیات سریع',
        label:
          density === 'compact'
            ? 'تغییر تراکم جدول به حالت راحت'
            : 'تغییر تراکم جدول به حالت فشرده',
        hint: density === 'compact' ? 'Compact' : 'Comfortable',
        icon: SlidersHorizontal,
        onSelect: onToggleDensity,
      }
    );

    if (onExportCsv) {
      list.push({
        id: 'act-csv',
        group: 'عملیات سریع',
        label: 'دانلود خروجی CSV کاربران',
        hint: 'Export',
        icon: Download,
        onSelect: onExportCsv,
      });
    }

    if (q) {
      const matchedUsers = users
        .filter((u) =>
          `${u.firstName} ${u.lastName} ${u.email} ${u.university}`
            .toLowerCase()
            .includes(q)
        )
        .slice(0, 6);
      for (const u of matchedUsers) {
        list.push({
          id: `user-${u.id}`,
          group: 'دانشجویان',
          label: `${u.firstName} ${u.lastName}`,
          hint: `${u.university} • ${u.email}`,
          icon: User,
          onSelect: () => onSelectUser(u.id),
        });
      }
    }

    if (!q) return list;
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.hint && item.hint.toLowerCase().includes(q)) ||
        item.group.toLowerCase().includes(q)
    );
  }, [
    density,
    navCommands,
    onExportCsv,
    onRefresh,
    onSelectUser,
    onToggleDensity,
    onToggleTheme,
    query,
    users,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length > 0 ? (prev + 1) % items.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        items.length > 0 ? (prev - 1 + items.length) % items.length : 0
      );
      return;
    }
    if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].onSelect();
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="جستجوی سریع و دستورات پنل مدیریت"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={handleKeyDown}
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#0B0B0B]/65 px-4 pt-16 backdrop-blur-xs sm:pt-24"
    >
      <div className="animate-modal-pop w-full max-w-lg overflow-hidden rounded-2xl border border-[#D9D9D9] bg-white shadow-2xl dark:border-[#333333] dark:bg-[#111111]">
        <div className="flex items-center gap-2.5 border-b border-[#D9D9D9] px-3.5 py-3 dark:border-[#262626]">
          <Search className="h-4 w-4 shrink-0 text-[#6B6B6B]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی بخش، دستور یا نام و ایمیل دانشجو..."
            className="w-full bg-transparent text-sm text-[#0B0B0B] outline-none placeholder:text-[#6B6B6B] dark:text-white"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#6B6B6B] transition hover:bg-[#ebebeb] dark:hover:bg-[#262626]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#6B6B6B]">
              نتیجه‌ای پیدا نشد.
            </div>
          ) : (
            <div className="space-y-1">
              {items.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      item.onSelect();
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-right text-xs transition ${
                      active
                        ? 'bg-[#0B0B0B] text-white dark:bg-white dark:text-[#0B0B0B]'
                        : 'text-[#1A1A1A] hover:bg-[#f4f4f4] dark:text-[#D9D9D9] dark:hover:bg-[#1E1E1E]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0 opacity-80" />
                      <span className="truncate font-semibold">{item.label}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {item.hint && (
                        <span
                          className={`max-w-[160px] truncate text-[10px] ${
                            active
                              ? 'text-white/75 dark:text-[#0B0B0B]/70'
                              : 'text-[#6B6B6B]'
                          }`}
                        >
                          {item.hint}
                        </span>
                      )}
                      {active && <CornerDownLeft className="h-3.5 w-3.5 opacity-80" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#D9D9D9] bg-[#f8f8f8] px-3.5 py-2 text-[10px] text-[#6B6B6B] dark:border-[#262626] dark:bg-[#0B0B0B]">
          <span className="inline-flex items-center gap-1">
            <Command className="h-3 w-3" />
            <span>جابه‌جایی با ↑ ↓ و انتخاب با Enter</span>
          </span>
          <span dir="ltr" className="font-mono">
            ESC
          </span>
        </div>
      </div>
    </div>
  );
};

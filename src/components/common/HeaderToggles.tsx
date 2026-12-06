import React, { useId } from 'react';
import { flushSync } from 'react-dom';
import type { Theme } from '../../hooks/useTheme';
import type { AppLocale } from '../../hooks/useLocale';
import './header-toggles.css';

let activeThemeTransition: { transition: ViewTransition; commit: () => void } | null = null;

export function runThemeViewTransition(nextDark: boolean, onToggleTheme: () => void): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    onToggleTheme();
    return;
  }

  if (activeThemeTransition) {
    const prev = activeThemeTransition;
    activeThemeTransition = null;
    prev.transition.skipTransition();
    prev.commit();
    delete document.documentElement.dataset.uiTransition;
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const light = window.matchMedia('(max-width:740px), (hover:none) and (pointer:coarse)').matches;

  const apply = () => {
    document.documentElement.classList.toggle('dark', nextDark);
    flushSync(() => {
      onToggleTheme();
    });
  };

  if (reduced || light || typeof document.startViewTransition !== 'function') {
    apply();
    return;
  }

  let applied = false;
  const commit = () => {
    if (!applied) {
      applied = true;
      apply();
    }
  };

  const root = document.documentElement;
  root.dataset.uiTransition = 'theme';
  try {
    const transition = document.startViewTransition(commit);
    const state = { transition, commit };
    activeThemeTransition = state;
    transition.ready.catch(() => {});
    transition.finished
      .catch(() => commit())
      .finally(() => {
        if (activeThemeTransition !== state) return;
        activeThemeTransition = null;
        delete root.dataset.uiTransition;
      });
  } catch {
    delete root.dataset.uiTransition;
    commit();
  }
}

interface ThemeRockerProps {
  theme: Theme;
  onToggle: () => void;
  ariaLabel?: string;
  compact?: boolean;
}

export const ThemeRocker: React.FC<ThemeRockerProps> = ({
  theme,
  onToggle,
  ariaLabel,
  compact = false,
}) => {
  const skyGradId = useId();

  return (
    <button
      type="button"
      className={`pj-theme-rocker ${compact ? 'is-compact' : ''}`}
      role="switch"
      aria-checked={theme === 'dark'}
      aria-label={ariaLabel ?? (theme === 'dark' ? 'حالت شب' : 'حالت روز')}
      onClick={onToggle}
    >
      <span className="pj-theme-track" aria-hidden="true">
        {/* Night Scene */}
        <svg className="pj-theme-scene night" viewBox="0 0 240 110" preserveAspectRatio="none">
          <path fill="#1A1A1A" d="M0 0h240v110H0z" />
          <g fill="#F9F9F9">
            <circle cx="109" cy="8" r="1.1" />
            <circle cx="121" cy="27" r="1.5" />
            <circle cx="138" cy="51" r="1.4" />
            <circle cx="147" cy="11" r="1.4" />
            <circle cx="156" cy="30" r="1.1" />
            <circle cx="178" cy="17" r="1.1" />
            <circle cx="178" cy="37" r="1.15" />
            <circle cx="183" cy="77" r="1.15" />
            <circle cx="215" cy="34" r="1" />
            <circle cx="218" cy="56" r="1.7" />
          </g>
          <path
            fill="#FFFFFF"
            d="M190 10c14 8 21 22 16 36-5 15-22 23-37 17-3-1-7-3-9-5 15 5 29-2 35-14 6-11 4-23-5-34z"
          />
          <path
            fill="#9A9A9A"
            d="m72 92 27-15 14 10 24-18 7 5 13 2 12 8 14 1 10 7 20-8 10-8 7 1 10-5v38H72z"
          />
          <path
            fill="#6B6B6B"
            d="m0 98 22-8 15 8 19-13 20 10 21-25 13 9 15 5 18 16 17 1 12 7 13 2H0z"
          />
          <path
            fill="#333333"
            d="m0 101 35 4 20-9 13 7 15 2 13-9 17 14H0zm130 9 25-4 16 2 15-11 15 4 14-3 25-4v16z"
          />
        </svg>

        {/* Original Golden Sun Day Scene */}
        <svg className="pj-theme-scene day" viewBox="0 0 240 110" preserveAspectRatio="none">
          <defs>
            <linearGradient id={skyGradId} x2="0" y2="1">
              <stop stopColor="#FFDD64" />
              <stop offset="1" stopColor="#FFEFA9" />
            </linearGradient>
          </defs>
          <path fill={`url(#${skyGradId})`} d="M0 0h240v110H0z" />
          <circle cx="53" cy="37" r="18" fill="#FFF6BE" />
          <g fill="none" stroke="#FFDD64" strokeWidth="2.6" strokeLinecap="round">
            <path d="M53 11v-5m0 57v5M27 37h-5m57 0h5M34 18l-4-4m42 42 4 4m-42-4-4 4m42-42 4-4" />
          </g>
          <path
            fill="#FFF7D4"
            opacity="0.9"
            d="M98 30c2-6 12-6 15 0 4 0 8 1 9 5H92c1-3 3-4 6-5zm32 17c3-8 12-9 17-2 7-3 12 1 14 7h-39c1-3 4-5 8-5z"
          />
          <path
            fill="#ECB64A"
            d="m0 85 24-11 12 5 13 4 29-19 18 9 12-4 34 17 20-10 35 8 43-8v34H0z"
          />
          <path
            fill="#BB772B"
            d="m0 101 25-15 16 6 21-8 21 14 15-4 20-10 21 10 28-8 19 11 18-4 36-10v27H0z"
          />
        </svg>

        <span className="pj-theme-thumb" />
      </span>
    </button>
  );
};

interface LanguagePillProps {
  locale: AppLocale;
  onChange: (next: AppLocale) => void;
  ariaLabel?: string;
  compact?: boolean;
}

export const LanguagePill: React.FC<LanguagePillProps> = ({
  locale,
  onChange,
  ariaLabel,
  compact = false,
}) => {
  return (
    <div
      className={`pj-language-pill ${compact ? 'is-compact' : ''}`}
      role="group"
      aria-label={ariaLabel ?? (locale === 'fa' ? 'زبان صفحه' : 'Page language')}
      data-active={locale}
    >
      <span className="pj-language-indicator" aria-hidden="true" />
      <button
        type="button"
        className="pj-language-choice"
        data-locale="en"
        lang="en"
        aria-label="English"
        aria-pressed={locale === 'en'}
        onClick={() => onChange('en')}
      >
        EN
      </button>
      <button
        type="button"
        className="pj-language-choice"
        data-locale="fa"
        lang="fa"
        dir="rtl"
        aria-label="فارسی"
        aria-pressed={locale === 'fa'}
        onClick={() => onChange('fa')}
      >
        فا
      </button>
    </div>
  );
};

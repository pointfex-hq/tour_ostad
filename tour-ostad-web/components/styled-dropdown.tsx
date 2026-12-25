'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useLanguage } from '@/components/language-provider';

type StyledDropdownProps = {
  icon?: ReactNode;
  label: string;
  name?: string;
  placeholder?: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  className?: string;
  customOption?: string;
  customContent?: ReactNode;
};

/** The shared Tour Ostad select pattern used by the hero, filters, forms, and booking flow. */
export function StyledDropdown({
  icon,
  label,
  name,
  placeholder = '',
  value,
  options,
  onChange,
  className = '',
  customOption,
  customContent,
}: StyledDropdownProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const showCustomContent =
    open && value === customOption && customContent !== undefined;

  useEffect(() => {
    function closeOnOutsideClick(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  return (
    <div
      className={`dropdown-field${icon ? ' search-field' : ''}${open ? ' is-open' : ''} ${className}`.trim()}
      ref={rootRef}
    >
      {icon && <span className="search-icon" aria-hidden="true">{icon}</span>}
      <div className="dropdown-control">
        <label>{t(label)}</label>
        <button
          className="dropdown-trigger"
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          <span className={value ? 'selected-value' : 'placeholder-value'}>{t(value || placeholder)}</span>
          <span className="dropdown-chevron" aria-hidden="true">⌄</span>
        </button>
        {open && (
          <div
            className={`dropdown-menu${showCustomContent ? ' has-custom-content' : ''}`}
            role={showCustomContent ? 'dialog' : 'listbox'}
            aria-label={t(label)}
          >
            {options.map((option) => (
              <button
                className={`dropdown-option${option === value ? ' selected' : ''}`}
                type="button"
                role={showCustomContent ? undefined : 'option'}
                aria-selected={showCustomContent ? undefined : option === value}
                key={option}
                onClick={() => {
                  onChange(option);
                  setOpen(option === customOption && customContent !== undefined);
                }}
              >
                <span>{t(option)}</span>
                {option === value && <span className="option-check" aria-hidden="true">✓</span>}
              </button>
            ))}
            {showCustomContent && (
              <div className="dropdown-custom-content">{customContent}</div>
            )}
          </div>
        )}
        {name && <input type="hidden" name={name} value={value} />}
      </div>
    </div>
  );
}

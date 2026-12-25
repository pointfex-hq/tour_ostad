'use client';

import './destination-combobox.css';
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLanguage } from '@/components/language-provider';

type DestinationComboboxProps = {
  icon?: ReactNode;
  label: string;
  name?: string;
  placeholder?: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  className?: string;
};

/**
 * Searchable destination combobox (WAI-ARIA 1.2) combining free-text typing
 * with the shared Tour Ostad dropdown suggestion menu.
 */
export function DestinationCombobox({
  icon,
  label,
  name,
  placeholder = '',
  value,
  options,
  onChange,
  className = '',
}: DestinationComboboxProps) {
  const { t, language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [hasTyped, setHasTyped] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [inputText, setInputText] = useState(() => (value ? t(value) : ''));

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const prevLanguageRef = useRef(language);
  const lastEmittedRef = useRef(value);
  const inputId = useId();
  const listboxId = useId();

  // Sync external parent updates (e.g. URL params or Reset button) without interrupting typing.
  useEffect(() => {
    if (value === lastEmittedRef.current) return;
    lastEmittedRef.current = value;
    setInputText(value ? (options.includes(value) ? t(value) : value) : '');
  }, [value, options, t]);

  // Keep translated preset labels in sync only when the user switches EN / বাংলা.
  useEffect(() => {
    if (prevLanguageRef.current === language) return;
    prevLanguageRef.current = language;
    const trimmed = inputText.trim();
    if (!trimmed) return;
    if (value && options.includes(value)) {
      setInputText(t(value));
    }
  }, [language, value, options, t, inputText]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
        setHasTyped(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const trimmedInput = inputText.trim();

  const filteredOptions = useMemo(() => {
    if (!hasTyped || !trimmedInput) return options;
    const needle = trimmedInput.toLowerCase();
    return options.filter((option) => {
      const english = option.toLowerCase();
      const localized = t(option).toLowerCase();
      return english.includes(needle) || localized.includes(needle);
    });
  }, [hasTyped, trimmedInput, options, t]);

  // Resolve typed text to a canonical preset value when it matches either EN or BN.
  const submittedValue = useMemo(() => {
    if (!trimmedInput) return '';
    const needle = trimmedInput.toLowerCase();
    const matched = options.find(
      (option) => option.toLowerCase() === needle || t(option).toLowerCase() === needle,
    );
    return matched ?? trimmedInput;
  }, [trimmedInput, options, t]);

  function selectOption(option: string) {
    const display = t(option);
    lastEmittedRef.current = option;
    setInputText(display);
    onChange(option);
    setOpen(false);
    setHasTyped(false);
    setActiveIndex(-1);
  }

  function handleInputChange(nextText: string) {
    lastEmittedRef.current = nextText;
    setInputText(nextText);
    onChange(nextText);
    setHasTyped(true);
    setOpen(true);
    setActiveIndex(-1);
  }

  function handleClear() {
    lastEmittedRef.current = '';
    setInputText('');
    onChange('');
    setHasTyped(false);
    setActiveIndex(-1);
    setOpen(true);
    inputRef.current?.focus();
  }

  function handleToggle() {
    setOpen((current) => {
      const next = !current;
      if (next) {
        setHasTyped(false);
        setActiveIndex(-1);
        inputRef.current?.focus();
      }
      return next;
    });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(filteredOptions.length > 0 ? 0 : -1);
      } else if (filteredOptions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(filteredOptions.length > 0 ? filteredOptions.length - 1 : -1);
      } else if (filteredOptions.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? filteredOptions.length - 1 : prev - 1));
      }
      return;
    }

    if (event.key === 'Enter' && open && activeIndex >= 0 && activeIndex < filteredOptions.length) {
      event.preventDefault();
      selectOption(filteredOptions[activeIndex]);
      return;
    }

    if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        setOpen(false);
        setHasTyped(false);
        setActiveIndex(-1);
      }
    }
  }

  const activeOptionId =
    open && activeIndex >= 0 && activeIndex < filteredOptions.length
      ? `${listboxId}-option-${activeIndex}`
      : undefined;

  return (
    <div
      className={`dropdown-field combobox-field${icon ? ' search-field' : ''}${open ? ' is-open' : ''} ${className}`.trim()}
      ref={rootRef}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('button')) return;
        inputRef.current?.focus();
        setOpen(true);
      }}
    >
      {icon && (
        <span className="search-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <div className="dropdown-control">
        <label htmlFor={inputId}>{label}</label>
        <div className="combobox-row">
          <input
            ref={inputRef}
            id={inputId}
            className="combobox-input"
            type="text"
            role="combobox"
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-activedescendant={activeOptionId}
            placeholder={t(placeholder)}
            value={inputText}
            onFocus={() => setOpen(true)}
            onChange={(event) => handleInputChange(event.target.value)}
            onKeyDown={handleKeyDown}
          />
          {inputText && (
            <button
              type="button"
              className="combobox-clear"
              aria-label="Clear destination"
              tabIndex={-1}
              onMouseDown={(event) => event.preventDefault()}
              onClick={handleClear}
            >
              ×
            </button>
          )}
          <button
            type="button"
            className="combobox-toggle"
            aria-label={`Toggle ${label} suggestions`}
            aria-expanded={open}
            aria-controls={listboxId}
            tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleToggle}
          >
            <span className="dropdown-chevron" aria-hidden="true">
              ⌄
            </span>
          </button>
        </div>
        {open && (
          <div className="dropdown-menu" id={listboxId} role="listbox" aria-label={label}>
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option, index) => {
                const isSelected = submittedValue === option;
                const isActive = index === activeIndex;
                return (
                  <button
                    key={option}
                    id={`${listboxId}-option-${index}`}
                    className={`dropdown-option${isSelected ? ' selected' : ''}${isActive ? ' is-active' : ''}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => selectOption(option)}
                  >
                    <span>{t(option)}</span>
                    {isSelected && (
                      <span className="option-check" aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })
            ) : (
              <button
                type="button"
                className="dropdown-option combobox-custom-option"
                role="option"
                aria-selected={false}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setOpen(false);
                  setHasTyped(false);
                }}
              >
                <span>
                  {t('Search')} &ldquo;{trimmedInput}&rdquo;
                </span>
              </button>
            )}
          </div>
        )}
        {name && <input type="hidden" name={name} value={submittedValue} />}
      </div>
    </div>
  );
}

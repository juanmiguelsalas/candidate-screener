'use client';

import { useEffect, useId, useRef, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { getLanguageOption, LANGUAGE_OPTIONS, type Language } from "../lib/i18n";

interface Props {
  id?: string;
  className?: string;
}

export default function LanguageSelector({ id = "lang-selector-btn", className = "" }: Props) {
  const { language, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const current = getLanguageOption(language);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const handleSelect = (code: Language) => {
    setLanguage(code);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={`lang-selector ${className}`.trim()}>
      <button
        type="button"
        id={id}
        className="btn btn-ghost lang-selector-trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={current.label}
        title={current.label}
      >
        <span className="lang-selector-flag" aria-hidden="true">{current.flag}</span>
        <span className="lang-selector-code">{current.shortLabel}</span>
        <span className="lang-selector-caret" aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>

      {open && (
        <ul
          id={listboxId}
          className="lang-selector-menu"
          role="listbox"
          aria-label="Language"
        >
          {LANGUAGE_OPTIONS.map((opt) => {
            const isActive = opt.code === language;
            return (
              <li key={opt.code} role="option" aria-selected={isActive}>
                <button
                  type="button"
                  className={`lang-selector-option ${isActive ? "is-active" : ""}`}
                  onClick={() => handleSelect(opt.code)}
                >
                  <span className="lang-selector-flag" aria-hidden="true">{opt.flag}</span>
                  <span className="lang-selector-label">{opt.label}</span>
                  <span className="lang-selector-short">{opt.shortLabel}</span>
                  {isActive && <span className="lang-selector-check" aria-hidden="true">✓</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

"use client";

// The status of a service, as a menu (same everywhere in the concierge panel).
import React, { useEffect, useRef, useState } from "react";
import { STATUS_LABEL, STATUS_ORDER, STATUS_STYLE, type ServiceStatus } from "@/lib/conciergeServices";

export default function StatusSelect({ value, onChange, label, disabled = false }: { value: ServiceStatus; onChange: (s: ServiceStatus) => void; label: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        aria-label={`${label}: ${STATUS_LABEL[value]}. Cambiar estado`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-full pl-3.5 pr-2.5 text-[12px] font-semibold disabled:opacity-60 ${STATUS_STYLE[value]}`}
      >
        {STATUS_LABEL[value]}
        <svg aria-hidden="true" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className={open ? "rotate-180" : ""}><polyline points="6 9 12 15 18 9" /></svg>
      </button>
      {open && (
        <ul role="listbox" aria-label={label} className="absolute left-0 z-30 mt-1 w-[190px] border border-bt-sand-dark bg-white py-1 shadow-[0_10px_28px_rgba(30,58,95,0.14)]">
          {STATUS_ORDER.map((s) => (
            <li key={s}>
              <button
                type="button"
                role="option"
                aria-selected={s === value}
                onClick={() => { setOpen(false); if (s !== value) onChange(s); }}
                className={`flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13.5px] ${s === value ? "bg-bt-cream font-semibold text-bt-navy" : "text-bt-charcoal hover:bg-bt-cream/70"}`}
              >
                <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_STYLE[s]}`} />
                <span className="flex-1">{STATUS_LABEL[s]}</span>
                {s === value && <span className="text-bt-gold-text">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

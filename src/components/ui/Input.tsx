"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/format";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, leftIcon, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="text-xs font-semibold tracking-wide text-slate-700"
          >
            {label}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
              {leftIcon}
            </div>
          )}
          <input
            id={inputId}
            ref={ref}
            className={cn(
              "h-10 w-full rounded-xl border border-[#D4DDD8] bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#065F46] focus:outline-none focus:ring-2 focus:ring-[#065F46]/15 disabled:bg-slate-100 disabled:text-slate-500",
              leftIcon && "pl-9",
              error &&
                "border-rose-500 focus:border-rose-600 focus:ring-rose-200",
              className
            )}
            {...props}
          />
        </div>
        {error ? (
          <p className="text-xs text-rose-600">{error}</p>
        ) : hint ? (
          <p className="text-xs text-slate-500">{hint}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = "Input";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id || generatedId;
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={textareaId}
            className="text-xs font-semibold tracking-wide text-slate-700"
          >
            {label}
          </label>
        )}
        <textarea
          id={textareaId}
          ref={ref}
          className={cn(
            "min-h-[84px] w-full rounded-xl border border-[#D4DDD8] bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#065F46] focus:outline-none focus:ring-2 focus:ring-[#065F46]/15",
            error && "border-rose-500",
            className
          )}
          {...props}
        />
        {error && <p className="text-xs text-rose-600">{error}</p>}
      </div>
    );
  }
);

Textarea.displayName = "Textarea";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  label?: string;
  error?: string;
  id?: string;
  value?: string | number | readonly string[];
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  options?: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  size?: "sm" | "md";
  align?: "left" | "right";
  dropUp?: boolean;
  leftIcon?: React.ReactNode;
  children?: React.ReactNode;
}

function extractOptions(children: React.ReactNode): SelectOption[] {
  const result: SelectOption[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === "option") {
      const props = child.props as {
        value?: string | number;
        disabled?: boolean;
        children?: React.ReactNode;
      };
      const labelText =
        typeof props.children === "string" || typeof props.children === "number"
          ? String(props.children)
          : React.Children.toArray(props.children)
              .map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : ""))
              .join("");
      result.push({
        value:
          props.value !== undefined ? String(props.value) : labelText,
        label: labelText,
        disabled: Boolean(props.disabled),
      });
    } else if (child.type === React.Fragment) {
      const fragProps = child.props as { children?: React.ReactNode };
      result.push(...extractOptions(fragProps.children));
    }
  });
  return result;
}

export function Select({
  className,
  label,
  error,
  id,
  value,
  onChange,
  options: propOptions,
  placeholder = "Select an option",
  disabled = false,
  required = false,
  size = "md",
  align = "left",
  dropUp = false,
  leftIcon,
  children,
}: SelectProps) {
  const generatedId = React.useId();
  const selectId = id || generatedId;
  const containerRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  const options = useMemo(() => {
    if (propOptions && propOptions.length > 0) return propOptions;
    return extractOptions(children);
  }, [propOptions, children]);

  const currentValue = value !== undefined ? String(value) : "";
  const selectedOption = options.find((o) => o.value === currentValue);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  function selectValue(nextValue: string) {
    if (onChange) {
      const syntheticEvent = {
        target: { value: nextValue },
        currentTarget: { value: nextValue },
      } as React.ChangeEvent<HTMLSelectElement>;
      onChange(syntheticEvent);
    }
    setOpen(false);
  }

  function handleTriggerKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        const currentIdx = options.findIndex((o) => o.value === currentValue);
        setHighlightedIdx(currentIdx >= 0 ? currentIdx : 0);
        setOpen(true);
      } else {
        const dir = e.key === "ArrowDown" ? 1 : -1;
        setHighlightedIdx((prev) => {
          const next = prev + dir;
          if (next < 0) return options.length - 1;
          if (next >= options.length) return 0;
          return next;
        });
      }
    } else if (e.key === "Enter" && open && highlightedIdx >= 0) {
      e.preventDefault();
      const target = options[highlightedIdx];
      if (target && !target.disabled) selectValue(target.value);
    }
  }

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={selectId}
          className="text-xs font-semibold tracking-wide text-slate-700"
        >
          {label}
        </label>
      )}

      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={currentValue}
          onChange={() => {}}
          className="pointer-events-none absolute bottom-0 left-1/2 h-px w-px opacity-0"
        />
      )}

      <button
        id={selectId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (disabled) return;
          const idx = options.findIndex((o) => o.value === currentValue);
          setHighlightedIdx(idx);
          setOpen((prev) => !prev);
        }}
        onKeyDown={handleTriggerKeyDown}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-xl border border-[#D4DDD8] bg-white text-left transition-all duration-150 cursor-pointer focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500",
          size === "sm" ? "h-9 px-3 text-xs font-semibold" : "h-10 px-3.5 text-sm",
          open
            ? "border-[#065F46] ring-2 ring-[#065F46]/15"
            : "hover:border-slate-400",
          error && "border-rose-500",
          className
        )}
      >
        <span className="flex items-center gap-2 min-w-0">
          {leftIcon && (
            <span className="shrink-0 text-slate-400">{leftIcon}</span>
          )}
          <span
            className={cn(
              "truncate",
              selectedOption ? "text-slate-900" : "text-slate-400"
            )}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200",
            open && "rotate-180 text-[#065F46]"
          )}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={cn(
            "absolute z-50 min-w-full overflow-hidden rounded-2xl border border-[#DBE3DF] bg-white p-1.5 shadow-xl shadow-slate-900/10 animate-pop-in",
            dropUp ? "bottom-full mb-1.5" : "top-full mt-1.5",
            align === "right" ? "right-0 min-w-[160px]" : "left-0"
          )}
        >
          <div className="max-h-60 overflow-y-auto flex flex-col gap-0.5">
            {options.map((opt, idx) => {
              const isSelected = opt.value === currentValue;
              const isHighlighted = idx === highlightedIdx;
              return (
                <button
                  key={`${opt.value}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  onClick={() => !opt.disabled && selectValue(opt.value)}
                  onMouseEnter={() => setHighlightedIdx(idx)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45",
                    size === "sm" ? "text-xs" : "text-sm",
                    isSelected
                      ? "bg-emerald-50 font-semibold text-[#065F46]"
                      : isHighlighted
                        ? "bg-[#F4F6F5] text-slate-900"
                        : "text-slate-700 hover:bg-[#F4F6F5]"
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#065F46]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}

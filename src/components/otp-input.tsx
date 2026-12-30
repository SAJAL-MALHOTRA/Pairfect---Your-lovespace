import React, { useRef } from "react";

interface OtpInputProps {
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
  onNonNumericPaste?: (text: string) => void;
}

export function OtpInput({ value, onChange, disabled, onNonNumericPaste }: OtpInputProps) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const count = value.length;

  const change = (raw: string, index: number) => {
    const digits = raw.replace(/[\s-]/g, "");
    const next = [...value];
    if (!raw) {
      next[index] = "";
      onChange(next);
      return;
    }
    if (!/^\d+$/.test(digits) || digits.length > count) {
      onNonNumericPaste?.(raw.trim());
      return;
    }
    // Autofill may supply the entire code to any focused field.
    const start = digits.length === count ? 0 : index;
    if (start + digits.length > count) return;
    next.splice(start, digits.length, ...digits);
    onChange(next);
    inputs.current[Math.min(start + digits.length, count - 1)]?.focus();
  };

  return (
    <div role="group" aria-label={count === 4 ? "Four-digit partner code" : "Six-digit verification code"} className="flex w-full justify-center gap-1.5 sm:gap-2 py-2">
      {value.map((digit, idx) => (
        <div key={idx} className="relative min-w-0 max-w-14 flex-1 h-14 rounded-xl overflow-hidden p-[1.5px] bg-border focus-within:bg-[var(--action)] transition-colors">
          <input
            ref={(el) => { inputs.current[idx] = el; }}
            type="text"
            inputMode="numeric"
            aria-label={`Digit ${idx + 1} of ${count}`}
            autoComplete={idx === 0 ? "one-time-code" : "off"}
            pattern="[0-9]*"
            value={digit}
            disabled={disabled}
            onFocus={(e) => e.currentTarget.select()}
            onClick={(e) => e.currentTarget.select()}
            onChange={(e) => change(e.target.value, idx)}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !digit && idx > 0) {
                e.preventDefault();
                change("", idx - 1);
                inputs.current[idx - 1]?.focus();
              } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                inputs.current[idx + (e.key === "ArrowLeft" ? -1 : 1)]?.focus();
              }
            }}
            onPaste={(e) => {
              e.preventDefault();
              const text = e.clipboardData.getData("text").trim();
              if (text) change(text, idx);
            }}
            className="w-full h-full text-center bg-[#FFFDFB] text-[#1F1619] font-sans text-xl font-bold tabular-nums rounded-[10px] focus:outline-none transition-colors disabled:opacity-50"
          />
        </div>
      ))}
    </div>
  );
}

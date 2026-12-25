import React, { useRef } from "react";

interface OtpInputProps {
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
}

export function OtpInput({ value, onChange, disabled }: OtpInputProps) {
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  const handleChange = (val: string, index: number) => {
    const numericVal = val.replace(/[^0-9]/g, "");
    if (!numericVal) {
      const newValue = [...value];
      newValue[index] = "";
      onChange(newValue);
      return;
    }

    const newValue = [...value];
    newValue[index] = numericVal.substring(numericVal.length - 1);
    onChange(newValue);

    // Auto-focus next input
    if (numericVal && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === "Backspace") {
      if (!value[index] && index > 0) {
        inputsRef.current[index - 1]?.focus();
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").replace(/[^0-9]/g, "");
    if (pastedData.length > 1) {
      const newValue = Array(6).fill("");
      for (let i = 0; i < Math.min(pastedData.length, 6); i++) {
        newValue[i] = pastedData[i];
      }
      onChange(newValue);
      const focusIndex = Math.min(pastedData.length, 5);
      inputsRef.current[focusIndex]?.focus();
    }
  };

  return (
    <div role="group" aria-label="Six-digit verification code" className="flex w-full justify-center gap-1.5 sm:gap-2 py-2">
      {value.map((digit, idx) => (
        <div key={idx} className="relative min-w-0 max-w-12 flex-1 h-14 rounded-xl overflow-hidden p-[1.5px] bg-border focus-within:bg-[#E8527D] transition-colors">
          <input
            ref={(el) => {
              inputsRef.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            aria-label={`Digit ${idx + 1} of 6`}
            autoComplete={idx === 0 ? "one-time-code" : "off"}
            pattern="[0-9]*"
            maxLength={1}
            value={digit}
            disabled={disabled}
            onChange={(e) => handleChange(e.target.value, idx)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            onPaste={handlePaste}
            className="w-full h-full text-center bg-[#FFFDFB] text-[#1F1619] font-sans text-xl font-bold tabular-nums rounded-[10px] focus:outline-none transition-colors disabled:opacity-50"
          />
        </div>
      ))}
    </div>
  );
}

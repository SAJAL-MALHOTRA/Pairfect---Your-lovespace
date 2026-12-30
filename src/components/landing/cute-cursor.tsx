/* Cute Floating Player Cursor with Name Pill */
export function CuteCursor({
  name,
  color = "pink",
  className = "",
}: {
  name: string;
  color?: "pink" | "blue";
  className?: string;
}) {
  const isPink = color === "pink";
  const arrowColor = isPink ? "#FF5E8E" : "#4F86F7";
  const badgeBorder = isPink ? "border-[#FF5E8E]" : "border-[#4F86F7]";
  const textColor = isPink ? "text-[#FF5E8E]" : "text-[#4F86F7]";

  return (
    <div className={`inline-flex items-center gap-0.5 select-none pointer-events-none drop-shadow-sm ${className}`}>
      <svg width="13" height="16" viewBox="0 0 13 16" fill="none" className="shrink-0 drop-shadow-xs">
        <path
          d="M1 1L11.5 8.5L6 9.5L3 15L1 1Z"
          fill={arrowColor}
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-black uppercase tracking-wider bg-white border shadow-xs ${badgeBorder} ${textColor}`}>
        {name}
      </span>
    </div>
  );
}

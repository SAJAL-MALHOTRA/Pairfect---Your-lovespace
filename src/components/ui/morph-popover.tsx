"use client";

/**
 * Adapted from Kokonut UI Morph Popover (MIT License - kokonut-labs/kokonutui, @dorianbaffier)
 * for OG Pairfect (React 19, framer-motion v12, bg-white border-stone-200 & stone-900 button styling).
 */
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
  type Transition,
} from "framer-motion";
import {
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Loader2 } from "lucide-react";
import { PikaIcon } from "@pikaicons/react";
import { HeartDuoStrokeIcon } from "@pikaicons/core-free";
import { cn } from "@/lib/utils";

export interface MorphPopoverProps {
  label?: string;
  icon?: ReactNode;
  placeholder?: string;
  sentLabel?: string;
  submitLabel?: string;
  onSubmit: (value: string) => void | Promise<void>;
  align?: "start" | "end";
  width?: number;
  className?: string;
  triggerClassName?: string;
}

type Phase = "idle" | "open" | "sending" | "sent";

const MORPH: Transition = { type: "spring", duration: 0.4, bounce: 0.14 };
const FADE: Transition = { duration: 0.18, ease: [0.23, 1, 0.32, 1] };
const SENT_FOR = 1800;
const BUTTON_HEIGHT = 38;

const emptySubscribe = () => () => {};
const getIsApple = () =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export function MorphPopover({
  label = "Send hug",
  icon = <PikaIcon icon={HeartDuoStrokeIcon} size={15} className="text-rose-500" />,
  placeholder = "Write a quick whisper for your partner...",
  sentLabel = "Sent",
  submitLabel = "Send",
  onSubmit,
  align = "end",
  width = 320,
  className,
  triggerClassName,
}: MorphPopoverProps) {
  const id = useId();
  const [phase, setPhase] = useState<Phase>("idle");
  const [hasInteracted, setHasInteracted] = useState(false);
  const [value, setValue] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [size, setSize] = useState<{ idle: number; sent: number }>({
    idle: 112,
    sent: 96,
  });

  const isApple = useSyncExternalStore(emptySubscribe, getIsApple, () => false);
  const shortcut = isApple ? "⌘" : "Ctrl";

  const rootRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const idleSizer = useRef<HTMLSpanElement>(null);
  const sentSizer = useRef<HTMLSpanElement>(null);
  const wasOpen = useRef(false);
  const expanded = phase === "open" || phase === "sending";

  useEffect(() => {
    const measure = () => {
      const idleRect = idleSizer.current?.getBoundingClientRect();
      const sentRect = sentSizer.current?.getBoundingClientRect();
      const nextIdle = idleRect && idleRect.width > 0 ? Math.ceil(idleRect.width) : 112;
      const nextSent = sentRect && sentRect.width > 0 ? Math.ceil(sentRect.width) : 96;
      setSize((prev) =>
        prev.idle === nextIdle && prev.sent === nextSent
          ? prev
          : { idle: nextIdle, sent: nextSent }
      );
    };

    const rafId = requestAnimationFrame(measure);
    const observer = new ResizeObserver(() => requestAnimationFrame(measure));
    if (idleSizer.current) observer.observe(idleSizer.current);
    if (sentSizer.current) observer.observe(sentSizer.current);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [label, sentLabel]);

  useEffect(() => {
    if (phase === "open") {
      textareaRef.current?.focus({ preventScroll: true });
      wasOpen.current = true;
    } else if (phase === "idle" && wasOpen.current) {
      wasOpen.current = false;
      rootRef.current
        ?.querySelector<HTMLButtonElement>("button[aria-haspopup]")
        ?.focus({ preventScroll: true });
    }
  }, [phase]);

  useEffect(() => {
    if (phase !== "sent") return;
    const timer = window.setTimeout(() => setPhase("idle"), SENT_FOR);
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "open") return;
    const close = (event: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setPhase("idle");
        setErrorMsg(null);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [phase]);

  const submit = useCallback(
    async (event?: FormEvent) => {
      event?.preventDefault();
      const text = value.trim();
      if (!text || phase !== "open") return;
      setPhase("sending");
      setErrorMsg(null);
      try {
        await onSubmit(text);
        setValue("");
        setPhase("sent");
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Could not send note right now."
        );
        setPhase("open");
      }
    },
    [onSubmit, phase, value]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === "Escape" && phase === "open") {
        event.stopPropagation();
        setPhase("idle");
        setErrorMsg(null);
      }
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        void submit();
      }
    },
    [phase, submit]
  );

  let target: { width: number | string; height: number | string };
  if (expanded) {
    target = { width, height: "auto" };
  } else if (phase === "sent") {
    target = { width: size.sent, height: BUTTON_HEIGHT };
  } else {
    target = { width: size.idle, height: BUTTON_HEIGHT };
  }

  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup id={id}>
        <div
          className={cn("relative inline-block align-top", className)}
          ref={rootRef}
          style={{ height: BUTTON_HEIGHT }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none invisible absolute flex items-center gap-2 whitespace-nowrap border border-transparent px-3.5 font-heading font-bold text-xs"
            ref={idleSizer}
          >
            <span className="size-3.5 shrink-0" />
            {label}
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none invisible absolute flex items-center gap-2 whitespace-nowrap border border-transparent px-3.5 font-heading font-bold text-xs"
            ref={sentSizer}
          >
            <span className="size-3.5 shrink-0" />
            {sentLabel}
          </span>
          <span
            aria-hidden="true"
            className="invisible block"
            style={{ width: size.idle }}
          />
          <motion.div
            animate={{
              ...target,
              borderRadius: expanded ? 18 : BUTTON_HEIGHT / 2,
            }}
            className={cn(
              "absolute top-0 z-30 overflow-hidden border border-[var(--border)] bg-[var(--paper-warm)] text-[var(--text)] max-w-[calc(100vw-2rem)]",
              align === "start" ? "left-0" : "right-0",
              expanded ? "shadow-2xl" : "shadow-xs",
              phase === "idle" &&
                "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--burgundy)] has-[:focus-visible]:ring-offset-2"
            )}
            initial={false}
            onKeyDown={handleKeyDown}
            transition={MORPH}
          >
            <AnimatePresence initial={false} mode="popLayout">
              {phase === "idle" ? (
                <motion.button
                  animate={{ opacity: 1 }}
                  aria-expanded={false}
                  aria-haspopup="dialog"
                  className={cn(
                    "flex h-[36px] items-center gap-2 whitespace-nowrap px-3.5 font-heading font-bold text-xs text-[var(--text)] transition-colors duration-150 hover:bg-[var(--bg-secondary)] hover:text-[var(--burgundy)] focus-visible:outline-none cursor-pointer",
                    triggerClassName
                  )}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  initial={hasInteracted ? { opacity: 0 } : false}
                  key="idle"
                  onClick={() => {
                    setHasInteracted(true);
                    setPhase("open");
                  }}
                  transition={FADE}
                  type="button"
                >
                  <motion.span layoutId={`${id}-icon`}>{icon}</motion.span>
                  <motion.span layoutId={`${id}-label`}>{label}</motion.span>
                </motion.button>
              ) : null}

              {expanded ? (
                <motion.form
                  animate={{ opacity: 1 }}
                  aria-label={label}
                  className="flex flex-col"
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  initial={{ opacity: 0 }}
                  key="open"
                  onSubmit={submit}
                  style={{ width: Math.max(220, width - 2), maxWidth: "calc(100vw - 2.25rem)" }}
                  transition={FADE}
                >
                  <div className="flex items-center gap-2 px-3.5 pt-3 font-heading font-bold text-xs text-[var(--text)]">
                    <motion.span layoutId={`${id}-icon`}>{icon}</motion.span>
                    <motion.span layoutId={`${id}-label`}>{label}</motion.span>
                  </div>
                  <motion.div
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col"
                    initial={{ opacity: 0, y: 4 }}
                    transition={{ ...FADE, delay: 0.06 }}
                  >
                    <label className="sr-only" htmlFor={`${id}-text`}>
                      {placeholder}
                    </label>
                    <textarea
                      className="h-24 w-full resize-none bg-transparent px-3.5 pt-2 text-xs text-[var(--text)] leading-relaxed outline-none placeholder:text-[var(--text-soft)]/70 disabled:opacity-60"
                      disabled={phase === "sending"}
                      id={`${id}-text`}
                      maxLength={220}
                      onChange={(event) => setValue(event.target.value)}
                      placeholder={placeholder}
                      ref={textareaRef}
                      value={value}
                    />
                    {errorMsg && (
                      <p className="px-3.5 pb-1 text-[11px] font-mono text-[var(--burgundy)]">
                        {errorMsg}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--bg-secondary)]/70 px-3 py-2">
                      <span className="flex items-center gap-1 text-[11px] text-[var(--text-soft)] font-mono">
                        <kbd className="rounded border border-[var(--border)] bg-white px-1 text-[10px] text-[var(--text-soft)]">
                          {shortcut}
                        </kbd>
                        <kbd className="rounded border border-[var(--border)] bg-white px-1 text-[10px] text-[var(--text-soft)]">
                          ↵
                        </kbd>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPhase("idle");
                            setErrorMsg(null);
                          }}
                          className="h-7 rounded-lg px-2 text-[11px] font-mono text-[var(--text-soft)] hover:bg-white/80 transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          className="flex h-7 items-center gap-1.5 rounded-full bg-[var(--burgundy)] px-3.5 font-mono font-bold text-white text-[11px] uppercase tracking-wider transition-colors hover:bg-[var(--seal-red-hover)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                          disabled={!value.trim() || phase === "sending"}
                          type="submit"
                        >
                          {phase === "sending" ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : null}
                          {phase === "sending" ? "Sending" : submitLabel}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </motion.form>
              ) : null}

              {phase === "sent" ? (
                <motion.div
                  animate={{ opacity: 1 }}
                  className="flex h-[36px] items-center gap-2 whitespace-nowrap px-3.5 font-heading font-bold text-xs text-[var(--text)]"
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  initial={{ opacity: 0 }}
                  key="sent"
                  role="status"
                  transition={{ ...FADE, delay: 0.08 }}
                >
                  <svg
                    aria-hidden="true"
                    className="size-3.5 text-emerald-600"
                    fill="none"
                    viewBox="0 0 16 16"
                  >
                    <circle
                      cx="8"
                      cy="8"
                      fill="currentColor"
                      opacity="0.16"
                      r="8"
                    />
                    <motion.path
                      animate={{ pathLength: 1 }}
                      d="M4.75 8.25 7 10.5l4.25-4.75"
                      initial={{ pathLength: 0 }}
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.75"
                      transition={{ duration: 0.25, delay: 0.12 }}
                    />
                  </svg>
                  {sentLabel}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </motion.div>
        </div>
      </LayoutGroup>
    </MotionConfig>
  );
}

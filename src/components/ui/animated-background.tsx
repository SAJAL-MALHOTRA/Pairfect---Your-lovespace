"use client";

import React, { Children, cloneElement, useId } from "react";
import { AnimatePresence, motion, type Transition } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * Adapted from Motion-Primitives AnimatedBackground (MIT License - ibelick/motion-primitives).
 */
export interface AnimatedBackgroundProps {
  children:
    | React.ReactElement<{
        "data-id": string;
        className?: string;
        children?: React.ReactNode;
      }>[]
    | React.ReactElement<{
        "data-id": string;
        className?: string;
        children?: React.ReactNode;
      }>;
  value?: string | null;
  className?: string;
  transition?: Transition;
}

export function AnimatedBackground({
  children,
  value = null,
  className,
  transition = { type: "spring", stiffness: 360, damping: 32 },
}: AnimatedBackgroundProps) {
  const uniqueId = useId();

  return (
    <>
      {Children.map(children, (child, index) => {
        const id = child.props["data-id"];
        const isActive = value !== null && value === id;

        return cloneElement(
          child,
          {
            key: id ?? index,
            className: cn(
              "relative inline-flex items-center",
              child.props.className
            ),
            "data-checked": isActive ? "true" : "false",
          } as Partial<Record<string, unknown>>,
          <>
            <AnimatePresence initial={false}>
              {isActive && (
                <motion.span
                  layoutId={`animated-bg-${uniqueId}`}
                  className={cn(
                    "absolute inset-0 pointer-events-none",
                    className
                  )}
                  transition={transition}
                  initial={{ opacity: 0.85 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                />
              )}
            </AnimatePresence>
            <span
              className="relative z-10 flex items-center justify-center w-full gap-[inherit] leading-[inherit]"
              style={{ flexDirection: "inherit" }}
            >
              {child.props.children}
            </span>
          </>
        );
      })}
    </>
  );
}

"use client";

import { Children, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Adapted from Kibo UI AvatarStack (MIT License - shadcnblocks/kibo).
 */
export interface AvatarStackProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  animate?: boolean;
  size?: number;
}

export function AvatarStack({
  children,
  className,
  animate = false,
  size = 40,
  ...props
}: AvatarStackProps) {
  const items = Children.toArray(children);

  return (
    <div
      className={cn(
        "-space-x-1.5 flex items-center",
        animate && "hover:space-x-0.5 [&>*]:transition-all [&>*]:duration-200",
        className
      )}
      {...props}
    >
      {items.map((child, index) => (
        <div
          key={index}
          className="relative shrink-0 overflow-hidden rounded-full flex items-center justify-center"
          style={{
            width: size,
            height: size,
            maskImage:
              index > 0
                ? `radial-gradient(circle ${size * 0.54}px at -${size * 0.34}px 50%, transparent 99%, white 100%)`
                : undefined,
            WebkitMaskImage:
              index > 0
                ? `radial-gradient(circle ${size * 0.54}px at -${size * 0.34}px 50%, transparent 99%, white 100%)`
                : undefined,
          }}
        >
          {child}
        </div>
      ))}
    </div>
  );
}

"use client";

import { useRef, type ReactNode, type PointerEvent, type KeyboardEvent } from "react";
import { GripHorizontal } from "lucide-react";
import { playWallSound } from "@/lib/shared-wall/sound";
import type { PinPosition } from "@/lib/shared-wall/types";
import styles from "./wall-controls.module.css";

type Move = (x: number, y: number) => void;
type Drag = {
  id: number;
  startX: number;
  startY: number;
  origin: PinPosition;
  active: boolean;
};

function constrain(el: HTMLElement, x: number, y: number) {
  const board = el.parentElement!;
  return {
    x: Math.max(12, Math.min(Math.round(x), board.clientWidth - el.offsetWidth - 12)),
    y: Math.max(44, Math.min(Math.round(y), board.clientHeight - el.offsetHeight - 16)),
  };
}

// Capture the press on its original target so a tap still activates the native
// button. Only the grip owns a touch drag. Swiping a note scrolls the page.
export function WallPiece({ id, pos, magnet, sound, onMove, children }: {
  id: string;
  pos: PinPosition;
  magnet?: boolean;
  sound: boolean;
  onMove?: Move;
  children: ReactNode;
}) {
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);

  function start(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    suppressClick.current = false;
    const target = e.target as HTMLElement;
    if (!onMove || target.closest("button:not([data-open])")) return;
    if (!magnet && e.pointerType !== "mouse" && !target.closest("[data-grip]")) return;
    target.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, origin: pos, active: false };
  }

  function update(e: PointerEvent<HTMLDivElement>, finish = false) {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const el = e.currentTarget;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (finish) drag.current = null;
    if (!d.active && Math.hypot(dx, dy) < 6) return;
    if (!d.active) {
      d.active = true;
      suppressClick.current = true;
      el.dataset.moving = "";
      playWallSound("peel", sound);
    }
    const { x, y } = constrain(el, d.origin.x + dx, d.origin.y + dy);
    // Keep intermediate positions local. A cancelled drag never reaches sync.
    if (finish) {
      delete el.dataset.moving;
      el.style.removeProperty("translate");
      if (onMove && (pos.x !== x || pos.y !== y)) {
        onMove(x, y);
        playWallSound("snap", sound);
      }
    } else {
      el.style.translate = `${x - pos.x}px ${y - pos.y}px`;
    }
  }

  function cancel(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    delete e.currentTarget.dataset.moving;
    e.currentTarget.style.removeProperty("translate");
  }

  function moveByKey(e: KeyboardEvent<HTMLDivElement>) {
    if (!onMove || e.altKey || e.metaKey || e.ctrlKey) return;
    if (!magnet && !(e.target as HTMLElement).closest("[data-open]")) return;
    const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
    const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
    if (!dx && !dy) return;
    e.preventDefault();
    const step = e.shiftKey ? 1 : 12;
    const { x, y } = constrain(e.currentTarget, pos.x + dx * step, pos.y + dy * step);
    if (x !== pos.x || y !== pos.y) {
      const target = e.target as HTMLElement;
      onMove(x, y);
      requestAnimationFrame(() => {
        if (target === document.activeElement) target.scrollIntoView({ block: "nearest", inline: "nearest" });
      });
    }
  }

  return (
    <div
      data-wall-card={magnet ? undefined : id}
      data-wall-magnet={magnet ? id : undefined}
      className={`group ${styles.piece}`}
      style={{ transform: `translate(${pos.x}px, ${pos.y}px) rotate(${pos.rotate}deg)` }}
      onPointerDownCapture={start}
      onPointerMove={e => update(e)}
      onPointerUp={e => update(e, true)}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onKeyDown={moveByKey}
      onClickCapture={e => {
        if (e.detail && suppressClick.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {onMove && !magnet && (
        <span data-grip aria-hidden="true" className={styles.grip}>
          <GripHorizontal size={20} />
        </span>
      )}
      {children}
    </div>
  );
}

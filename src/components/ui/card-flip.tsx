"use client";

/**
 * Adapted from Kokonut UI Flick Card (CardFlip) (MIT License - kokonut-labs/kokonutui, @dorianbaffier)
 * for OG Pairfect (React 19 strict-ref-safe, white/stone cardstock).
 */
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

const DEG_PER_PX = 0.6;
const STIFFNESS = 170;
const DAMPING = 20;
const PROJECTION = 0.22;
const FLICK_SPEED = 450;
const MAX_HALF_TURNS = 6;
const DRAG_SLOP = 4;
const LIFT = 28;
const TILT = 5;
const THICKNESS = 6;
const SLICES = 5;
const SLICE_DEPTHS = Array.from(
  { length: SLICES },
  (_, i) => -THICKNESS / 2 + (THICKNESS * (i + 0.5)) / SLICES
);
const SUBSTEP = 1 / 240;
const VELOCITY_WINDOW = 80;
const INTERACTIVE = "button, a, input, select, textarea, [data-no-flip]";

type Axis = "x" | "y";

export interface CardFlipProps {
  front: ReactNode;
  back: ReactNode;
  flipped?: boolean;
  defaultFlipped?: boolean;
  onFlippedChange?: (flipped: boolean) => void;
  axis?: Axis;
  label?: string;
  className?: string;
  faceClassName?: string;
}

const mod2 = (n: number) => ((n % 2) + 2) % 2;
const sideOf = (angle: number) => mod2(Math.round(angle / 180)) === 1;
const nearestFace = (angle: number) => Math.round(angle / 180) * 180;

interface Sim {
  angle: number;
  velocity: number;
  target: number;
  raf: number;
  last: number;
  reduceMotion: boolean;
  pointerId: number | null;
  startX: number;
  startY: number;
  startAngle: number;
  dragging: boolean;
  samples: { t: number; a: number }[];
}

function cardTransform(axis: Axis, angle: number, lift: number) {
  const rotate = axis === "y" ? "rotateY" : "rotateX";
  return `translateZ(${lift.toFixed(2)}px) ${rotate}(${angle.toFixed(2)}deg)`;
}

function paintLight(
  axis: Axis,
  sin: number,
  bands: (HTMLDivElement | null)[],
  shades: (HTMLDivElement | null)[]
) {
  const turn = Math.abs(sin);
  const shift = `${(sin * 140).toFixed(1)}%`;
  const transform =
    axis === "y" ? `translateX(${shift})` : `translateY(${shift})`;
  const edge = turn > 0.25 ? Math.min(0.18, (turn - 0.25) * 0.25) : 0;
  for (const el of bands) {
    if (!el) continue;
    el.style.opacity = turn < 0.01 ? "0" : (turn * 0.45).toFixed(3);
    el.style.transform = transform;
  }
  for (const el of shades) {
    if (!el) continue;
    el.style.opacity = edge.toFixed(3);
  }
}

export function CardFlip({
  front,
  back,
  flipped: controlled,
  defaultFlipped = false,
  onFlippedChange,
  axis = "y",
  label,
  className,
  faceClassName,
}: CardFlipProps) {
  const headingId = useId();
  const [uncontrolled, setUncontrolled] = useState(defaultFlipped);
  const isControlled = controlled !== undefined;
  const flipped = isControlled ? controlled : uncontrolled;

  const [dragging, setDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const bandFront = useRef<HTMLDivElement>(null);
  const bandBack = useRef<HTMLDivElement>(null);
  const shadeFront = useRef<HTMLDivElement>(null);
  const shadeBack = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);

  const initialAngle = defaultFlipped ? 180 : 0;
  const sim = useRef<Sim>({
    angle: initialAngle,
    velocity: 0,
    target: initialAngle,
    raf: 0,
    last: 0,
    reduceMotion: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startAngle: initialAngle,
    dragging: false,
    samples: [],
  });

  const paint = useCallback(() => {
    const s = sim.current;
    const rad = (s.angle * Math.PI) / 180;
    const sin = Math.sin(rad);
    const turn = Math.abs(sin);
    const lift = turn * LIFT;
    const tilt = s.reduceMotion ? 0 : -sin * TILT;
    const card = cardRef.current;
    if (card) {
      card.style.transform =
        s.reduceMotion && s.dragging
          ? cardTransform(axis, s.angle, 0)
          : `${axis === "y" ? "rotateX" : "rotateY"}(${tilt.toFixed(2)}deg) ${cardTransform(axis, s.angle, lift)}`;
    }
    paintLight(
      axis,
      sin,
      [bandFront.current, bandBack.current],
      [shadeFront.current, shadeBack.current]
    );
    const shadow = shadowRef.current;
    if (shadow) {
      const k = 1 - Math.abs(Math.cos(rad));
      shadow.style.opacity = (0.3 + k * 0.45).toFixed(3);
      shadow.style.transform = `translateY(${(4 + k * 8).toFixed(1)}px) scale(${(1 + k * 0.05).toFixed(3)})`;
    }
  }, [axis]);

  const stop = useCallback(() => {
    const s = sim.current;
    if (s.raf) {
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    }
  }, []);

  const animateTo = useCallback(
    (target: number) => {
      const s = sim.current;
      s.target = target;
      if (s.reduceMotion) {
        stop();
        s.angle = target;
        s.velocity = 0;
        paint();
        return;
      }
      if (!s.raf) {
        s.last = 0;
        const stepFrame = () => {
          const state = sim.current;
          const now = performance.now();
          const dt = state.last ? Math.min((now - state.last) / 1000, 0.064) : 1 / 60;
          state.last = now;

          if (state.reduceMotion) {
            state.angle = state.target;
            state.velocity = 0;
            paint();
            state.raf = 0;
            return;
          }

          let remaining = dt;
          while (remaining > 0) {
            const substep = Math.min(remaining, SUBSTEP);
            const acc =
              -STIFFNESS * (state.angle - state.target) - DAMPING * state.velocity;
            state.velocity += acc * substep;
            state.angle += state.velocity * substep;
            remaining -= substep;
          }

          paint();

          if (
            Math.abs(state.angle - state.target) < 0.05 &&
            Math.abs(state.velocity) < 0.5
          ) {
            state.angle = state.target;
            state.velocity = 0;
            paint();
            state.raf = 0;
            return;
          }

          state.raf = requestAnimationFrame(stepFrame);
        };
        s.raf = requestAnimationFrame(stepFrame);
      }
    },
    [paint, stop]
  );

  const commit = useCallback(
    (target: number, velocity = 0) => {
      const s = sim.current;
      s.velocity = velocity;
      const next = sideOf(target);
      if (next !== flipped) {
        if (!isControlled) setUncontrolled(next);
        onFlippedChange?.(next);
      }
      animateTo(target);
    },
    [animateTo, flipped, isControlled, onFlippedChange]
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      sim.current.reduceMotion = mq.matches;
    };
    sync();
    mq.addEventListener("change", sync);
    return () => {
      mq.removeEventListener("change", sync);
      stop();
    };
  }, [stop]);

  useEffect(() => {
    const s = sim.current;
    if (s.dragging) return;
    if (sideOf(s.target) === flipped) return;
    const base = nearestFace(s.target);
    animateTo(base + (mod2(Math.round(base / 180)) === 1 ? -180 : 180));
  }, [animateTo, flipped]);

  const step = useCallback(
    (direction: 1 | -1) => {
      const s = sim.current;
      const goal = nearestFace(s.target) + direction * 180;
      if (s.reduceMotion) {
        s.angle = goal;
        paint();
      }
      commit(goal);
    },
    [commit, paint]
  );

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    if ((event.target as Element | null)?.closest(INTERACTIVE)) return;

    const s = sim.current;
    stop();
    s.pointerId = event.pointerId;
    s.startX = event.clientX;
    s.startY = event.clientY;
    s.startAngle = s.angle;
    s.dragging = false;
    s.velocity = 0;
    s.samples = [{ t: performance.now(), a: s.angle }];
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    if (s.pointerId !== event.pointerId) return;

    const dx = event.clientX - s.startX;
    const dy = event.clientY - s.startY;
    const delta = axis === "y" ? dx : -dy;
    const cross = axis === "y" ? dy : dx;

    if (!s.dragging) {
      if (Math.hypot(dx, dy) < DRAG_SLOP) return;
      if (Math.abs(cross) > Math.abs(delta) * 1.4) {
        s.pointerId = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        return;
      }
      s.dragging = true;
      setDragging(true);
    }

    s.angle = s.startAngle + delta * DEG_PER_PX;
    paint();

    const now = performance.now();
    s.samples.push({ t: now, a: s.angle });
    const cutoff = now - VELOCITY_WINDOW;
    while (s.samples.length > 2 && s.samples[0].t < cutoff) {
      s.samples.shift();
    }
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    if (s.pointerId !== event.pointerId) return;
    s.pointerId = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (!s.dragging) {
      const rect = event.currentTarget.getBoundingClientRect();
      const pos =
        axis === "y"
          ? event.clientX - rect.left - rect.width / 2
          : event.clientY - rect.top - rect.height / 2;
      const dir: 1 | -1 = axis === "y" ? (pos < 0 ? -1 : 1) : pos < 0 ? 1 : -1;
      step(dir);
      return;
    }

    s.dragging = false;
    setDragging(false);

    const now = performance.now();
    const recent = s.samples.filter((p) => now - p.t <= VELOCITY_WINDOW);
    let velocity = 0;
    if (recent.length >= 2) {
      const first = recent[0];
      const last = recent[recent.length - 1];
      const dt = (last.t - first.t) / 1000;
      if (dt > 0) velocity = (last.a - first.a) / dt;
    }

    const base = nearestFace(s.startAngle);
    let target: number;
    if (Math.abs(velocity) >= FLICK_SPEED) {
      const predicted = s.angle + velocity * PROJECTION;
      const cap = base + Math.sign(velocity) * MAX_HALF_TURNS * 180;
      const clamped =
        velocity > 0 ? Math.min(predicted, cap) : Math.max(predicted, cap);
      target = nearestFace(clamped);
      if (target === base) {
        target = base + Math.sign(velocity) * 180;
      }
    } else {
      target = nearestFace(s.angle);
    }

    commit(target, velocity);
  };

  const onPointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    if (s.pointerId !== event.pointerId) return;
    s.pointerId = null;
    s.dragging = false;
    setDragging(false);
    commit(nearestFace(s.angle));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (
      event.key === " " ||
      event.key === "Enter" ||
      event.key === "ArrowRight" ||
      event.key === "ArrowDown"
    ) {
      event.preventDefault();
      step(1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      step(-1);
    }
  };

  const faceStyle = cn(
    "absolute inset-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--paper-warm)] shadow-xs",
    faceClassName
  );
  const backRotate = axis === "y" ? "rotateY(180deg)" : "rotateX(180deg)";
  const bandGrad =
    axis === "y"
      ? "linear-gradient(90deg, transparent, rgba(255,255,255,0.6) 50%, transparent)"
      : "linear-gradient(180deg, transparent, rgba(255,255,255,0.6) 50%, transparent)";

  const touchAction = axis === "y" ? "pan-y" : "pan-x";

  return (
    <div
      aria-label={label}
      aria-labelledby={label ? undefined : headingId}
      className={cn(
        "relative select-none rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2",
        dragging ? "cursor-grabbing" : "cursor-grab",
        className
      )}
      onKeyDown={onKeyDown}
      onPointerCancel={onPointerCancel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      ref={stageRef}
      role="group"
      style={{ perspective: "1200px", touchAction }}
      tabIndex={0}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-2.5 inset-x-4 h-7 rounded-2xl bg-[var(--burgundy)]/12 blur-md"
        ref={shadowRef}
        style={{ opacity: 0.3 }}
      />

      <div
        className="relative h-full w-full"
        ref={cardRef}
        style={{
          transformStyle: "preserve-3d",
          transform: cardTransform(axis, initialAngle, 0),
        }}
      >
        {SLICE_DEPTHS.map((z, i) => (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl"
            key={z}
            style={{
              backgroundColor: i % 2 === 0 ? "#FFF4F7" : "#F5CAD6",
              transform: `translateZ(${z.toFixed(2)}px)`,
            }}
          />
        ))}

        <Face
          band={bandFront}
          bandGrad={bandGrad}
          className={faceStyle}
          hidden={flipped}
          onBack={false}
          rotate={backRotate}
          shade={shadeFront}
          z={THICKNESS / 2}
        >
          {front}
        </Face>

        <Face
          band={bandBack}
          bandGrad={bandGrad}
          className={faceStyle}
          hidden={!flipped}
          onBack
          rotate={backRotate}
          shade={shadeBack}
          z={THICKNESS / 2}
        >
          {back}
        </Face>
      </div>
    </div>
  );
}

interface FaceProps {
  onBack: boolean;
  hidden: boolean;
  z: number;
  rotate: string;
  bandGrad: string;
  className: string;
  band: Ref<HTMLDivElement>;
  shade: Ref<HTMLDivElement>;
  children: ReactNode;
}

function Face({
  onBack,
  hidden,
  z,
  rotate,
  bandGrad,
  className,
  band,
  shade,
  children,
}: FaceProps) {
  return (
    <div
      aria-hidden={hidden || undefined}
      className={className}
      inert={hidden}
      style={{
        backfaceVisibility: "hidden",
        WebkitBackfaceVisibility: "hidden",
        transform: onBack
          ? `${rotate} translateZ(${z}px)`
          : `translateZ(${z}px)`,
      }}
    >
      <div className="relative h-full w-full">{children}</div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        ref={shade}
        style={{ background: "rgba(0,0,0,1)", opacity: 0 }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        ref={band}
        style={{ background: bandGrad, opacity: 0 }}
      />
    </div>
  );
}

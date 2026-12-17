import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { animate, type MotionValue, type ValueAnimationTransition } from "framer-motion";

const preference = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(preference);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export const paperSpring = { type: "spring", stiffness: 240, damping: 28, mass: 0.8 } as const;

export function useRitualMotion() {
  const reduced = useSyncExternalStore(subscribe, () => window.matchMedia(preference).matches, () => false);
  const pending = useRef(new Map<MotionValue<number>, () => void>());

  useEffect(() => {
    const animations = pending.current;
    return () => {
      for (const cancel of animations.values()) cancel();
      animations.clear();
    };
  }, []);

  const move = useCallback((value: MotionValue<number>, destination: number,
    transition: ValueAnimationTransition<number> = paperSpring) => {
    pending.current.get(value)?.();
    if (window.matchMedia(preference).matches) {
      value.jump(destination);
      return Promise.resolve(true);
    }
    return new Promise<boolean>((resolve) => {
      // Motion stops values when their last visual subscriber unmounts.
      // A ritual can carry the same value across a swap between faces.
      const retain = value.on("change", () => {});
      const controls = animate(value, destination, {
        ...transition,
        onComplete: () => {
          retain();
          pending.current.delete(value);
          resolve(true);
        },
      });
      pending.current.set(value, () => {
        controls.stop();
        retain();
        pending.current.delete(value);
        resolve(false);
      });
    });
  }, []);

  return { move, reduced };
}

"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { beginMaterialSound } from "./ritual-audio";
import { paperSpring, useRitualMotion } from "./ritual-motion";
import styles from "./rituals.module.css";

type Stage = "sealed" | "fracture" | "flap" | "peek" | "extract" | "wings" | "upper" | "lower" | "reading";
type Gesture = { id: number; origin: number; lastY: number; time: number; velocity: number; excursion: number };

const waxPieces = [
  ["polygon(23% 6%, 51% 2%, 48% 24%, 37% 40%, 7% 30%)", -50, 105, -65],
  ["polygon(51% 2%, 79% 9%, 94% 29%, 64% 40%, 48% 24%)", 33, 94, 48],
  ["polygon(7% 30%, 37% 40%, 44% 59%, 26% 79%, 2% 62%)", -46, 145, -92],
  ["polygon(37% 40%, 48% 24%, 64% 40%, 62% 67%, 44% 59%)", 5, 130, 72],
  ["polygon(64% 40%, 94% 29%, 98% 57%, 75% 69%, 62% 67%)", 57, 139, 92],
  ["polygon(44% 59%, 62% 67%, 53% 98%, 27% 91%, 26% 79%)", -12, 160, -68],
  ["polygon(62% 67%, 75% 69%, 98% 57%, 85% 86%, 53% 98%)", 37, 172, 84],
] as const;

export function LetterEnvelope({ to, from, variant, alreadyOpen, candle = false, onUnseal, onRead, ink, children }: {
  to: string;
  from: string;
  variant: string;
  alreadyOpen: boolean;
  candle?: boolean;
  onUnseal: () => void;
  onRead: () => void;
  ink: ReactNode;
  children: ReactNode;
}) {
  const [stage, setStage] = useState<Stage>(alreadyOpen ? "reading" : "sealed");
  const [pressing, setPressing] = useState(false);
  const [pulling, setPulling] = useState(false);
  const { move, reduced } = useRitualMotion();
  const busy = useRef(false);
  const sealPointer = useRef<number | null>(null);
  const pull = useRef<Gesture | null>(null);
  const envelope = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const paperButton = useRef<HTMLButtonElement>(null);
  const readHeading = useRef<HTMLDivElement>(null);
  const focusNext = useRef<"peek" | "reading" | null>(null);
  const hoverBounds = useRef<DOMRect | null>(null);
  const restingY = useRef(0);
  const tiltXTarget = useMotionValue(0);
  const tiltYTarget = useMotionValue(0);
  const tiltX = useSpring(tiltXTarget, paperSpring);
  const tiltY = useSpring(tiltYTarget, paperSpring);
  const glare = useTransform(tiltY, [-9, 0, 9], [0.34, 0, 0.62]);
  const lightX = useTransform(tiltY, [-9, 9], [-70, 70]);
  const waxDepth = useMotionValue(1);
  const envelopeCant = useMotionValue(-1.6);
  const flap = useMotionValue(0);
  const y = useMotionValue(0);
  const sheetRotate = useMotionValue(-9.5);
  const bookWing = useMotionValue(-148);
  const quarterCrease = useMotionValue(0.85);
  const upper = useMotionValue(-177);
  const lower = useMotionValue(177);
  const envelopeY = useMotionValue(0);
  const envelopeOpacity = useMotionValue(1);
  const crackSound = useRef<ReturnType<typeof beginMaterialSound> | null>(null);
  const pullSound = useRef<ReturnType<typeof beginMaterialSound> | null>(null);
  const waxVisible = stage === "sealed";
  const revealInk = stage === "upper" || stage === "lower";
  const showQuarterWings = stage === "flap" || stage === "peek" || stage === "extract" || stage === "wings";
  const envelopeVisible = stage !== "reading" && stage !== "upper" && stage !== "lower";

  useEffect(() => {
    if (stage !== focusNext.current) return;
    let frame: number;
    // The grip becomes focusable after the transformed paper has been painted.
    let attempts = 0;
    const focusAfterPaint = () => {
      const target = stage === "peek" ? paperButton.current : readHeading.current;
      if (document.activeElement === document.body) target?.focus({ preventScroll: true });
      if (document.activeElement === document.body && ++attempts < 6) {
        frame = requestAnimationFrame(focusAfterPaint);
      } else {
        focusNext.current = null;
      }
    };
    frame = requestAnimationFrame(focusAfterPaint);
    return () => cancelAnimationFrame(frame);
  }, [stage]);

  function activateWithKey(event: KeyboardEvent<HTMLButtonElement>, activate: () => void) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (!event.repeat) activate();
  }

  function aim(event: PointerEvent) {
    if (reduced || stage !== "sealed") return;
    const rect = hoverBounds.current ?? envelope.current?.getBoundingClientRect();
    if (!rect) return;
    hoverBounds.current = rect;
    const clamp = (value: number) => Math.max(-1, Math.min(1, value));
    tiltXTarget.set(-7 * clamp((event.clientY - rect.top) / rect.height * 2 - 1));
    tiltYTarget.set(9 * clamp((event.clientX - rect.left) / rect.width * 2 - 1));
  }

  function level() {
    hoverBounds.current = null;
    tiltXTarget.set(0);
    tiltYTarget.set(0);
  }

  function pressSeal(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || busy.current) return;
    sealPointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    crackSound.current = beginMaterialSound();
    aim(event);
    setPressing(true);
    waxDepth.jump(0.95);
    void move(waxDepth, 0.86, { type: "spring", stiffness: 480, damping: 25 });
  }

  function cancelSeal(event: PointerEvent<HTMLButtonElement>) {
    if (sealPointer.current !== event.pointerId) return;
    sealPointer.current = null;
    setPressing(false);
    void move(waxDepth, 1);
    level();
  }

  async function breakSeal(keyboard: boolean) {
    if (busy.current || stage !== "sealed" || !envelope.current || !sheet.current) return;
    busy.current = true;
    level();
    setPressing(false);
    const sound = crackSound.current ?? beginMaterialSound();
    sound("wax");
    crackSound.current = null;
    const pocketY = envelope.current.offsetTop - sheet.current.offsetTop;
    restingY.current = pocketY - 52;
    y.jump(pocketY + 18);
    sheetRotate.jump(-12);
    bookWing.jump(-152);
    quarterCrease.jump(0.88);
    setStage("fracture");
    onUnseal();
    if (!await move(waxDepth, 0.78, { duration: 0.12 })) return;
    setStage("flap");
    sound("paper");
    void move(envelopeCant, 0, { type: "spring", stiffness: 210, damping: 25 });
    if (!await move(flap, -158, { type: "spring", stiffness: 205, damping: 27 })) return;
    // Frame 2: Quarter-folded sheet rises diagonally out of the real cotton pocket
    if (
      !(
        await Promise.all([
          move(y, restingY.current, { type: "spring", stiffness: 215, damping: 25 }),
          move(sheetRotate, -9.5, { type: "spring", stiffness: 205, damping: 25 }),
        ])
      ).every(Boolean)
    ) {
      return;
    }
    busy.current = false;
    if (keyboard) focusNext.current = "peek";
    setStage("peek");
  }

  function grip(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || busy.current) return;
    y.stop();
    if (!reduced) y.jump(y.get() - 2);
    event.currentTarget.setPointerCapture(event.pointerId);
    pullSound.current = beginMaterialSound();
    pull.current = { id: event.pointerId, origin: event.clientY - (y.get() - restingY.current),
      lastY: event.clientY, time: event.timeStamp, velocity: 0, excursion: 0 };
    setPulling(true);
  }

  function dragPaper(event: PointerEvent<HTMLButtonElement>) {
    const gesture = pull.current;
    if (gesture?.id !== event.pointerId) return;
    const distance = event.clientY - gesture.origin;
    const dt = Math.max(event.timeStamp - gesture.time, 1);
    gesture.velocity = Math.max(-1500, Math.min(1500, (event.clientY - gesture.lastY) / dt * 1000));
    gesture.excursion = Math.max(gesture.excursion, Math.abs(distance));
    gesture.lastY = event.clientY;
    gesture.time = event.timeStamp;
    if (!reduced) {
      const travel = distance > 0 ? distance * 0.18 : Math.max(-185, distance);
      y.set(restingY.current + travel);
      const progress = Math.max(0, Math.min(1, -travel / 120));
      sheetRotate.set(-9.5 + progress * 6.5);
      bookWing.set(-152 + progress * 72);
    }
    if (distance < -9 && pullSound.current) {
      pullSound.current("paper");
      pullSound.current = null;
    }
  }

  async function extract(velocity: number, keyboard: boolean) {
    if (busy.current || stage !== "peek" || !sheet.current || !envelope.current) return;
    busy.current = true;
    setStage("extract");
    const sound = pullSound.current ?? beginMaterialSound();
    pullSound.current = null;
    sound("paper");
    // Frames 3 & 4: Sheet rises cleanly while right quarter-fold wing swings open revealing the + cross crease
    const clearance = restingY.current + 22 - sheet.current.offsetHeight * 0.85;
    if (
      !(
        await Promise.all([
          move(y, Math.min(clearance, y.get() - 16), { ...paperSpring, velocity }),
          move(sheetRotate, -2.5, { type: "spring", stiffness: 195, damping: 24 }),
          move(bookWing, -24, { type: "spring", stiffness: 178, damping: 24 }),
        ])
      ).every(Boolean)
    ) {
      return;
    }
    setStage("wings");
    sound("paper");
    // Frame 4 -> 5: Wings flatten straight and tall above the open envelope
    if (
      !(
        await Promise.all([
          move(sheetRotate, 0, { type: "spring", stiffness: 210, damping: 26 }),
          move(bookWing, 0, { type: "spring", stiffness: 195, damping: 25 }),
          move(quarterCrease, 0.25, { duration: 0.34 }),
        ])
      ).every(Boolean)
    ) {
      return;
    }
    setStage("upper");
    sound("paper");
    const liftPocket = Promise.all([move(envelopeOpacity, 0, { duration: 0.28 }), move(envelopeY, 48)]);
    if (!(await Promise.all([move(y, 0), move(upper, 0, { ...paperSpring, stiffness: 188 })])).every(Boolean)) return;
    setStage("lower");
    sound("paper");
    if (!await move(lower, 0, { ...paperSpring, stiffness: 183 })) return;
    await liftPocket;
    if (keyboard) focusNext.current = "reading";
    setStage("reading");
    onRead();
  }

  function release(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const gesture = pull.current;
    if (gesture?.id !== event.pointerId) return;
    pull.current = null;
    setPulling(false);
    const delta = event.clientY - gesture.origin;
    const velocity = event.timeStamp - gesture.time < 85 ? gesture.velocity : 0;
    const tapped = Math.abs(delta) < 8 && gesture.excursion < 8 && Math.abs(y.get() - restingY.current) < 10;
    if (!cancelled && (tapped || delta + Math.min(0, velocity) * 0.065 < -52)) {
      void extract(velocity, false);
    } else {
      pullSound.current = null;
      void Promise.all([
        move(y, restingY.current, { ...paperSpring, velocity }),
        move(sheetRotate, -9.5),
        move(bookWing, -152),
      ]);
    }
  }

  if (stage === "reading") {
    return (
      <motion.div
        initial={reduced ? false : { opacity: 0.9 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.24 }}
        className={styles.readLetter}
        data-letter-stage="reading"
        data-candle={candle}
        tabIndex={-1}
        ref={readHeading}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <section className={styles.letterStage} data-letter-stage={stage} aria-label="Open your letter" data-envelope={variant}
      onPointerLeave={level}>
      <div className={styles.envelopeBounds} ref={envelope}
        onPointerMove={aim} onPointerEnter={aim} onPointerLeave={level} onPointerDown={aim}
        onPointerUp={(event) => { if (event.pointerType !== "mouse") level(); }} onPointerCancel={level}>
        <motion.div className={styles.envelopeBack} style={{ rotate: reduced ? 0 : envelopeCant, rotateX: tiltX, rotateY: tiltY, y: envelopeY, opacity: envelopeOpacity }} />
        <motion.div className={styles.envelopeHinge} style={{ rotate: reduced ? 0 : envelopeCant, rotateX: tiltX, rotateY: tiltY, y: envelopeY,
          opacity: envelopeOpacity, zIndex: waxVisible || stage === "fracture" ? 4 : 1 }}>
          <motion.div className={styles.flap} style={{ rotateX: flap }} aria-hidden="true">
            <div className={styles.flapFront} />
            <div className={styles.flapBack} />
          </motion.div>
        </motion.div>
        <motion.div className={styles.envelopePocket} style={{ rotate: reduced ? 0 : envelopeCant, rotateX: tiltX, rotateY: tiltY, y: envelopeY, opacity: envelopeOpacity }}>
          <div className={styles.pocket} />
        </motion.div>
        <motion.div className={styles.envelopeFront} style={{ rotate: reduced ? 0 : envelopeCant, rotateX: tiltX, rotateY: tiltY, y: envelopeY, opacity: envelopeOpacity }}>
          <motion.div aria-hidden="true" className={styles.paperLight} style={{ opacity: glare, x: lightX }} />
          <div className={styles.envelopeAddress}>
            <span>From {from}</span>
            <strong>To {to}</strong>
          </div>
          <motion.span
            aria-hidden="true"
            className={styles.envelopeBotanical}
            initial={false}
            animate={waxVisible ? { y: 0, x: 0, rotate: 0, opacity: 1 }
              : reduced ? { opacity: 0 } : { y: 19, x: -10, rotate: -11, opacity: 0 }}
            transition={{ duration: reduced ? 0 : .32 }}
          />
          {waxVisible && (
            <motion.button type="button" className={styles.wax} style={{ scale: waxDepth }}
              aria-label="Break the wax seal" data-pressing={pressing} onPointerDown={pressSeal}
              onPointerCancel={cancelSeal} onLostPointerCapture={cancelSeal}
              onPointerUp={(event) => {
                if (sealPointer.current !== event.pointerId) return;
                sealPointer.current = null;
                const hit = event.currentTarget.getBoundingClientRect();
                if (event.clientX < hit.left - 16 || event.clientX > hit.right + 16 ||
                    event.clientY < hit.top - 16 || event.clientY > hit.bottom + 16) {
                  setPressing(false);
                  void move(waxDepth, 1);
                  return;
                }
                void breakSeal(false);
              }}
              onKeyDown={(event) => activateWithKey(event, () => void breakSeal(true))}
              onClick={(event) => { if (event.detail === 0) void breakSeal(true); }}>
              <motion.span style={{ x: lightX, opacity: glare }} className={styles.waxLight} aria-hidden="true" />
              <svg viewBox="0 0 64 64" aria-hidden="true">
                <path className={styles.waxStamp} d="M32 43 C29 40 19 34 19 27.5 C19 20 28 19 32 25 C36 19 45 20 45 27.5 C45 34 35 40 32 43Z" />
                <path className={styles.waxCracks} d="M31 3 30 17 35 26 29 35 34 45 30 61 M35 26 43 25 54 16 M29 35 21 38 8 35 M34 45 44 48 48 56" />
              </svg>
            </motion.button>
          )}
          {!reduced && (stage === "fracture" || stage === "flap") && (
            <div className={styles.waxDebris} aria-hidden="true">
              {waxPieces.map(([clipPath, x, fall, spin]) => (
                <motion.span key={clipPath} className={styles.waxFragment} style={{ clipPath }}
                  initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                  animate={{ x, y: [-2, -12, fall], rotate: spin, opacity: [1, 1, 0] }}
                  transition={{ duration: 0.48, times: [0, 0.2, 1], ease: "easeIn" }} />
              ))}
            </div>
          )}
        </motion.div>
      </div>
      <motion.div
        className={styles.letterSheet}
        ref={sheet}
        style={{
          y,
          rotate: reduced ? 0 : sheetRotate,
          zIndex: envelopeVisible ? 2 : 6,
        }}
      >
        {showQuarterWings ? (
          /* Quarter-folded cotton sheet matching Frames 2 -> 3 -> 4 -> 5 inside Pairfect's real envelope */
          <div className={styles.quarterFoldWrap} aria-hidden="true">
            <div className={styles.quarterLeft}>
              <motion.span className={styles.quarterHCrease} style={{ opacity: quarterCrease }} />
            </div>
            <motion.div className={styles.quarterRightWing} style={{ rotateY: reduced ? 0 : bookWing }}>
              <div className={styles.quarterRightFace}>
                <motion.span className={styles.quarterHCrease} style={{ opacity: quarterCrease }} />
              </div>
              <div className={styles.quarterRightBack} />
            </motion.div>
            <motion.span className={styles.quarterVCrease} style={{ opacity: quarterCrease }} />
          </div>
        ) : (
          <>
            <div className={styles.letterCenter} aria-hidden="true">
              {revealInk && <div className={styles.inkMask}><div className={styles.centerInk}>{ink}</div></div>}
            </div>
            <motion.div className={styles.letterUpper} style={{ rotateX: upper }} aria-hidden="true">
              <div className={styles.sheetFace}>
                {revealInk && <div className={styles.inkMask}><div className={styles.upperInk}>{ink}</div></div>}
              </div>
              <div className={styles.sheetReverse} />
            </motion.div>
            <motion.div className={styles.letterLower} style={{ rotateX: lower }} aria-hidden="true">
              <div className={styles.sheetFace}>
                {revealInk && <div className={styles.inkMask}><div className={styles.lowerInk}>{ink}</div></div>}
              </div>
              <div className={styles.sheetReverse} />
            </motion.div>
          </>
        )}
        {stage === "peek" && (
          <button className={styles.paperGrip} type="button" ref={paperButton} data-pulling={pulling} aria-label="Pull out the letter"
            onPointerDown={grip} onPointerMove={dragPaper} onPointerUp={(event) => release(event)}
            onPointerCancel={(event) => release(event, true)} onLostPointerCapture={(event) => release(event, true)}
            onKeyDown={(event) => activateWithKey(event, () => void extract(0, true))}
            onClick={(event) => { if (event.detail === 0) void extract(0, true); }} />
        )}
      </motion.div>
      <p className={styles.letterHint} role="status">
        {stage === "sealed" ? "Press the wax seal" : stage === "peek" ? "Pull up or tap the folded letter" : "\u00a0"}
      </p>
    </section>
  );
}

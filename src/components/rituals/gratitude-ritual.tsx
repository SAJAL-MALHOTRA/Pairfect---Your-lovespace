"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { motion, useMotionValue, useTransform, type MotionValue } from "framer-motion";
import { PikaIcon } from "@pikaicons/react";
import {
  BookmarkDuoStrokeIcon,
  EnvelopeDuoStrokeIcon,
  MultipleCrossCancelDuoStrokeIcon,
  RefreshDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";

const WARM_PROMPTS = [
  "Thank you for…",
  "You made me smile when…",
  "I love how you always…",
];
import { format, isValid } from "date-fns";

function formatNoteDate(value?: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  return isValid(d) ? format(d, "MMMM d, yyyy") : "";
}
import { noteTint, paperTints, tintNames, type GratitudeNote, type PaperTint } from "@/lib/gratitude-paper";
import { pickNextGratitudeNote } from "@/lib/gratitude-draw";
import { beginMaterialSound } from "./ritual-audio";
import { paperSpring, useRitualMotion } from "./ritual-motion";
import { JarAdornment } from "./keepsake-previews";
import { parcelLayout, parcelSlot, visibleJarPile } from "./jar-layout";
import styles from "./rituals.module.css";

type Phase = "idle" | "folding" | "jostling" | "cork" | "over-neck" | "through-neck" | "landing" | "rising" | "unfolding";
type Flight = { text: string; tint: PaperTint; width: number; height: number; memory?: { author: string; date: string } };
type Point = { x: number; y: number };
type Scene = {
  paper: Point;
  neck: Point;
  width: number;
  height: number;
  pile: { left: number; bottom: number; width: number; parcelWidth: number; parcelHeight: number };
};

const corkSpring = { type: "spring", stiffness: 320, damping: 27, mass: 0.7 } as const;
const folded = -177;

function tintStyle(tint: PaperTint) {
  const paper = paperTints[tint];
  return { "--slip": paper.color, "--slip-edge": paper.edge } as CSSProperties;
}

function FoldingSlip({ flight, hinge }: { flight: Flight; hinge: MotionValue<number> }) {
  const ink = flight.memory ? (
    <div className={styles.slipMemoryInk}>
      <header>From {flight.memory.author}</header>
      <p>{flight.text}</p>
      <time>{flight.memory.date}</time>
    </div>
  ) : <p className={styles.slipTextInk}>{flight.text}</p>;

  return (
    <div className={styles.foldingSlip} style={{
      ...tintStyle(flight.tint),
      "--slip-width": `${flight.width}px`,
      "--slip-height": `${flight.height}px`,
    } as CSSProperties} aria-hidden="true">
      <div className={styles.slipHalf}>
        <div className={styles.slipFace}>{ink}</div>
        <div className={styles.slipReverse} />
      </div>
      <motion.div className={styles.slipHinge} style={{ rotateY: hinge }}>
        <div className={styles.slipFace}>{ink}</div>
        <div className={styles.slipReverse} />
      </motion.div>
    </div>
  );
}

function PileSlip({ note, index, hidden, horizontal, vertical }: {
  note: GratitudeNote;
  index: number;
  hidden: boolean;
  horizontal: MotionValue<number>;
  vertical: MotionValue<number>;
}) {
  const tint = noteTint(note);
  const side = index % 2 === 0 ? 1 : -1;
  const position = parcelLayout(index);
  const transform = useTransform(() => {
    const drift = horizontal.get() * side * (1 + index % 3 * 0.24);
    const hop = vertical.get() * (1 + index % 4 * 0.26);
    const rotation = position.angle + drift * 1.6;
    return `translate3d(${drift}px, ${hop}px, 0) rotate(${rotation}deg)`;
  });
  return <motion.span className={styles.jarParcel} data-tint={tint} data-note-id={note.id}
    style={{ ...tintStyle(tint), left: `${position.left}%`,
      bottom: position.bottom,
      transform, visibility: hidden ? "hidden" : "visible" }} />;
}

export function GratitudeRitual({ notes, userId, partnerName, onSave, onRead, onArchive }: {
  notes: GratitudeNote[];
  userId?: string;
  partnerName: string;
  onSave: (text: string, tint: PaperTint) => Promise<GratitudeNote>;
  onRead: (note: GratitudeNote) => void;
  onArchive: () => void;
}) {
  const [message, setMessage] = useState("");
  const [tint, setTint] = useState<PaperTint>("blush");
  const [phase, setPhase] = useState<Phase>("idle");
  const [flight, setFlight] = useState<Flight | null>(null);
  const [pileSnapshot, setPileSnapshot] = useState<GratitudeNote[] | null>(null);
  const [liftedId, setLiftedId] = useState<string | null>(null);
  const [openNote, setOpenNote] = useState<GratitudeNote | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const busy = useRef(false);
  const mountedRef = useRef(true);
  const jarPressedRef = useRef(false);
  const drawnIdsRef = useRef<Set<string>>(new Set());
  const lastDrawnIdRef = useRef<string | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const neck = useRef<HTMLDivElement>(null);
  const pile = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const jarHitbox = useRef<HTMLButtonElement>(null);
  const memory = useRef<HTMLElement>(null);
  const textInput = useRef<HTMLTextAreaElement>(null);
  const focusMemory = useRef(false);
  const { move, reduced } = useRitualMotion();
  const hinge = useMotionValue(0);
  const flightOrigin = useTransform(hinge, angle => `${50 - 25 * Math.min(1, Math.abs(angle) / Math.abs(folded))}% 50%`);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scaleX = useMotionValue(1);
  const scaleY = useMotionValue(1);
  const roll = useMotionValue(0);
  const tumble = useMotionValue(0);
  const corkX = useMotionValue(0);
  const corkY = useMotionValue(0);
  const corkAngle = useMotionValue(0);
  const wobble = useMotionValue(0);
  const jarScale = useMotionValue(1);
  const pileY = useMotionValue(0);
  const pileX = useMotionValue(0);
  const jarBusy = phase !== "idle";

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!openNote) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenNote(null);
        requestAnimationFrame(() => textInput.current?.focus({ preventScroll: true }));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openNote]);

  useLayoutEffect(() => {
    if (!openNote) return;
    if (focusMemory.current) memory.current?.focus({ preventScroll: true });
    memory.current?.scrollIntoView({ block: "nearest", behavior: reduced ? "instant" : "smooth" });
  }, [openNote, reduced]);

  useLayoutEffect(() => {
    if (error && phase === "idle") textInput.current?.focus({ preventScroll: true });
  }, [error, phase]);

  function measure(): Scene | undefined {
    if (!stage.current || !neck.current || !pile.current || !paper.current) return;
    const anchor = stage.current.getBoundingClientRect();
    const paperRect = paper.current.getBoundingClientRect();
    if (paperRect.width <= 0 || paperRect.height <= 0) return;
    const pileRect = pile.current.getBoundingClientRect();
    const pileStyle = getComputedStyle(pile.current);
    const point = (rect: DOMRect): Point => ({
      x: rect.left + rect.width / 2 - anchor.left,
      y: rect.top + rect.height / 2 - anchor.top,
    });
    return {
      paper: point(paperRect),
      neck: point(neck.current.getBoundingClientRect()),
      width: paperRect.width,
      height: paperRect.height,
      pile: {
        left: pileRect.left - anchor.left,
        bottom: pileRect.bottom - anchor.top,
        width: pileRect.width,
        parcelWidth: parseFloat(pileStyle.getPropertyValue("--parcel-width")),
        parcelHeight: parseFloat(pileStyle.getPropertyValue("--parcel-height")),
      },
    };
  }

  function parcelTarget(scene: Scene, slot: number) {
    const layout = parcelLayout(slot);
    return {
      center: {
        x: scene.pile.left + scene.pile.width * layout.left / 100,
        y: scene.pile.bottom - layout.bottom - scene.pile.parcelHeight / 2,
      },
      size: { x: scene.pile.parcelWidth * 2 / scene.width, y: scene.pile.parcelHeight / scene.height },
      angle: layout.angle,
    };
  }

  function pose(scene: Scene, center: Point, size: Point, spin = 0, isFolded = false) {
    x.jump(center.x - scene.width * (isFolded ? .25 : .5));
    y.jump(center.y - scene.height / 2);
    scaleX.jump(size.x);
    scaleY.jump(size.y);
    roll.jump(spin);
    tumble.jump(0);
  }

  async function travel(scene: Scene, center: Point, size: Point, spin: number, pitch: number, falling = false) {
    const transition = falling ? { duration: 0.25, ease: [0.45, 0, 0.8, 0.65] as const } : paperSpring;
    return (await Promise.all([
      move(x, center.x - scene.width / 4, transition),
      move(y, center.y - scene.height / 2, transition),
      move(scaleX, size.x, transition),
      move(scaleY, size.y, transition),
      move(roll, spin, transition),
      move(tumble, pitch, transition),
    ])).every(Boolean);
  }

  async function uncork(sound: ReturnType<typeof beginMaterialSound>) {
    setPhase("cork");
    sound("cork");
    return (await Promise.all([move(corkX, -62, corkSpring), move(corkY, -35, corkSpring),
      move(corkAngle, -24, corkSpring)])).every(Boolean);
  }

  function recork(sound: ReturnType<typeof beginMaterialSound>) {
    const settle = Promise.all([move(corkX, 0, corkSpring), move(corkY, 0, corkSpring), move(corkAngle, 0, corkSpring)]);
    return settle.then((done) => {
      if (done.every(Boolean)) sound("cork");
      return done.every(Boolean);
    });
  }

  async function jostle(velocity: number, afterLanding = false) {
    const direction = velocity > 0 ? 1 : -1;
    if (afterLanding) {
      // Start the impact from rest so the settled slip remains continuous
      // when its animated paper is replaced by the parcel in the jar.
      const impact = { duration: .09, ease: "easeOut" } as const;
      const arrived = await Promise.all([
        move(wobble, direction * 3, impact),
        move(pileX, direction * -2, impact),
        move(pileY, -2, impact),
      ]);
      if (!arrived.every(Boolean)) return false;
    } else {
      wobble.jump(direction * 5);
      pileX.jump(direction * -3);
      pileY.jump(-3);
    }
    return Promise.all([
      move(wobble, 0, { type: "spring", stiffness: 392, damping: 16, velocity }),
      move(pileX, 0, { type: "spring", stiffness: 290, damping: 15, velocity: velocity * 0.6 }),
      move(pileY, 0, { type: "spring", stiffness: 333, damping: 14, velocity: -70 }),
    ]).then((done) => done.every(Boolean));
  }

  function finish() {
    busy.current = false;
    setFlight(null);
    setPileSnapshot(null);
    setLiftedId(null);
    setDrawing(false);
    setPhase("idle");
  }

  async function drop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!message.trim() || busy.current) return;
    let scene = measure();
    if (!scene) return;
    busy.current = true;
    try {
    setError(null);
    setAnnouncement("");
    setOpenNote(null);
    setPileSnapshot(notes);
    const sound = beginMaterialSound();
    const text = message;
    const save = onSave(text.trim(), tint).then(note => ({ ok: true as const, note }), (reason: unknown) => ({ ok: false as const, reason }));
    setPhase("folding");
    if (!reduced) {
      pose(scene, scene.paper, { x: 1, y: 1 });
      hinge.jump(0);
      setFlight({ text, tint, width: scene.width, height: scene.height });
    }
    sound("paper");
    if (!await move(hinge, folded, { ...paperSpring, stiffness: 216 })) return;
    const result = await save;
    if (!result.ok) {
      setError(result.reason instanceof Error ? result.reason.message : "The jar could not save your note. Try again.");
      if (await move(hinge, 0)) finish();
      return;
    }

    if (!reduced) {
      const updated = measure();
      if (updated) scene = { ...updated, width: scene.width, height: scene.height };
      const nextNotes = [result.note, ...notes.filter(note => note.id !== result.note.id)];
      const target = parcelTarget(scene, parcelSlot(nextNotes, result.note.id));
      jarHitbox.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      if (!await uncork(sound)) return;
      setPhase("over-neck");
      if (!await travel(scene, { x: scene.neck.x, y: scene.neck.y - 36 }, target.size, -10, 16)) return;
      setPhase("through-neck");
      if (!await travel(scene, { x: scene.neck.x, y: scene.neck.y + 18 }, target.size, 12, 28, true)) return;
      setPhase("landing");
      if (!await travel(scene, { x: target.center.x, y: target.center.y - 8 }, target.size, target.angle + 80, 108, true)) return;
      sound("glass");
      if (!await travel(scene, target.center, target.size, target.angle, 0)) return;
      // The flying parcel and the same persisted parcel occupy the same slot.
      setFlight(null);
      setPileSnapshot(nextNotes);
      if (!(await Promise.all([recork(sound), jostle(50, true)])).every(Boolean)) return;
    } else {
      sound("glass");
    }
    if (!mountedRef.current) return;
    setMessage("");
    setAnnouncement("Your note is in the jar.");
    } finally {
      if (mountedRef.current) finish();
    }
  }

  async function draw(keyboard: boolean) {
    if (!notes.length || busy.current) return;
    let scene = measure();
    if (!scene) return;
    busy.current = true;
    try {
    setError(null);
    setAnnouncement("");
    setOpenNote(null);
    setDrawing(true);
    setPileSnapshot(notes);
    const picked = pickNextGratitudeNote(notes, userId, drawnIdsRef.current, lastDrawnIdRef.current);
    if (!picked.note) {
      finish();
      return;
    }
    const note = picked.note;
    const sound = beginMaterialSound();

    if (!reduced) {
      setPhase("jostling");
      sound("paper");
      if (!await jostle(-85)) return;
      if (!await uncork(sound)) return;
      scene = measure() ?? scene;
      const target = parcelTarget(scene, parcelSlot(notes, note.id));
      setLiftedId(note.id);
      hinge.jump(folded);
      pose(scene, target.center, target.size, target.angle, true);
      setFlight({
        text: note.content ?? "",
        tint: noteTint(note),
        width: scene.width,
        height: scene.height,
        memory: {
          author: note.user_id === userId ? "you" : partnerName,
          date: formatNoteDate(note.created_at),
        },
      });
      setPhase("rising");
      if (!await travel(scene, { x: scene.neck.x, y: scene.neck.y + 17 }, target.size, -8, 22)) return;
      if (!await travel(scene, { x: scene.neck.x, y: scene.neck.y - 32 }, target.size, 6, -12)) return;
      paper.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      const close = recork(sound);
      if (!await travel(scene, { x: scene.paper.x - scene.width / 4, y: scene.paper.y }, { x: 1, y: 1 }, 0, 0)) return;
      // The left panel is already aligned with the composer as the right unfolds.
      setPhase("unfolding");
      sound("paper");
      if (!(await Promise.all([move(hinge, 0, { ...paperSpring, stiffness: 190 }), close])).every(Boolean)) return;
    } else {
      sound("paper");
    }
    if (!mountedRef.current) return;
    drawnIdsRef.current = picked.nextDrawnIds;
    lastDrawnIdRef.current = picked.nextLastDrawnId;
    focusMemory.current = keyboard;
    setOpenNote(note);
    onRead(note);
    setAnnouncement("Your memory is open.");
    } finally {
      if (mountedRef.current) finish();
    }
  }

  return (
    <div ref={stage} className={styles.jarScene} data-jar-phase={phase}>
      <section className={styles.jarStation} aria-label="Your shared jar">
        <div className={styles.jarView}>
          <div ref={neck} className={styles.neckPoint} />
          <motion.div aria-hidden="true" className={styles.jarShell} style={{ rotate: wobble, scale: jarScale }}>
            <div className={styles.jarBody} />
            <div className={styles.jarPile} ref={pile}>
              {visibleJarPile(pileSnapshot ?? notes).map(({ note, slot }) => (
                <PileSlip key={note.id} note={note} index={slot}
                  hidden={note.id === liftedId || note.id === openNote?.id} horizontal={pileX} vertical={pileY} />
              ))}
            </div>
            {!notes.length && !flight && <span className={styles.jarEmpty}>Ready for your first note</span>}
          </motion.div>
          <motion.div aria-hidden="true" className={styles.jarGlass} style={{ rotate: wobble, scale: jarScale }}>
            <div className={styles.jarFront} />
            <div className={styles.jarRim} />
            <JarAdornment />
            <motion.div className={styles.jarCork} style={{ x: corkX, y: corkY, rotate: corkAngle }} />
          </motion.div>
          <button ref={jarHitbox} className={styles.jarHitbox} type="button"
            aria-label="Draw a memory from the jar" disabled={!notes.length || jarBusy}
            onPointerDown={(event) => {
              if (event.isPrimary && event.button === 0) {
                jarPressedRef.current = true;
                if (!reduced) jarScale.jump(0.984);
              }
            }}
            onPointerUp={() => { if (jarPressedRef.current) { jarPressedRef.current = false; void move(jarScale, 1); } }}
            onPointerLeave={() => { if (jarPressedRef.current) { jarPressedRef.current = false; void move(jarScale, 1); } }}
            onPointerCancel={() => { if (jarPressedRef.current) { jarPressedRef.current = false; void move(jarScale, 1); } }}
            onClick={(event) => void draw(event.detail === 0)} />
        </div>
        <div className={styles.jarControls}>
          <button type="button" className="btn-secondary" disabled={!notes.length || jarBusy}
            onClick={(event) => void draw(event.detail === 0)}>
            <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={15} className="text-[#E8527D]" /> Draw a memory
          </button>
          <button type="button" className="btn-secondary" onClick={onArchive} disabled={jarBusy}>
            <PikaIcon icon={BookmarkDuoStrokeIcon} size={15} className="text-[#E8527D]" /> Archive ({(pileSnapshot ?? notes).length})
          </button>
        </div>
      </section>

      <form className={styles.jarComposer} onSubmit={drop}>
        <div className={styles.paperTools} style={{ visibility: openNote ? "hidden" : "visible" }}>
          <label htmlFor="jar-note">Write a note</label>
          <div className={styles.tints} role="group" aria-label="Paper tint">
            {tintNames.map((choice) => (
              <button type="button" key={choice} title={paperTints[choice].name}
                aria-label={`${paperTints[choice].name} paper`} aria-pressed={choice === tint} disabled={jarBusy}
                onClick={() => setTint(choice)} style={tintStyle(choice)} />
            ))}
          </div>
        </div>
        <div ref={paper} className={styles.composerPaper} data-reading-layout={drawing || Boolean(openNote)}>
          {openNote && (
            <article ref={memory} tabIndex={-1} className={styles.memory} style={tintStyle(noteTint(openNote))}>
              <header>
                <span>From {openNote.user_id === userId ? "you" : partnerName}</span>
                <button type="button" aria-label="Put the note away" title="Put the note away" onClick={() => { setOpenNote(null); requestAnimationFrame(() => textInput.current?.focus({ preventScroll: true })); }}>
                  <PikaIcon icon={MultipleCrossCancelDuoStrokeIcon} size={15} />
                </button>
              </header>
              <p>{openNote.unavailable ? "This note is unavailable. Try again later." : openNote.content}</p>
              <footer>
                <time dateTime={openNote.created_at}>{formatNoteDate(openNote.created_at)}</time>
                {notes.length > 1 && (
                  <button
                    type="button"
                    disabled={jarBusy}
                    onClick={(event) => void draw(event.detail === 0)}
                    className={styles.memoryDrawAgain}
                  >
                    <PikaIcon icon={RefreshDuoStrokeIcon} size={13} />
                    <span>Draw another</span>
                  </button>
                )}
              </footer>
            </article>
          )}
          <textarea ref={textInput} id="jar-note" maxLength={2000} value={message} disabled={jarBusy} hidden={Boolean(openNote)}
            className={styles.composerText} style={{ ...tintStyle(tint), visibility: flight ? "hidden" : "visible" }}
            placeholder="Something they did that stayed with you…" onChange={(event) => setMessage(event.target.value)} />
        </div>
        {!openNote && !message.trim() && !flight && (
          <div className={styles.promptChips}>
            {WARM_PROMPTS.map((starter) => (
              <button
                key={starter}
                type="button"
                disabled={jarBusy}
                onClick={() => {
                  setMessage(`${starter.replace("…", "")} `);
                  textInput.current?.focus();
                }}
                className={styles.promptChip}
              >
                {starter}
              </button>
            ))}
          </div>
        )}
        {error && <p className={styles.ritualError} role="alert">{error}</p>}
        {!openNote && (
          <button className="btn-primary" type="submit" disabled={jarBusy || !message.trim()}>
            <PikaIcon icon={EnvelopeDuoStrokeIcon} size={15} /> Fold and drop
          </button>
        )}
      </form>

      {flight && (
        <motion.div className={styles.slipFlight} data-slip-in-flight data-tint={flight.tint}
          style={{ x, y, scaleX, scaleY, rotate: roll, rotateX: tumble,
            transformOrigin: flightOrigin, width: flight.width, height: flight.height }}>
          <FoldingSlip flight={flight} hinge={hinge} />
        </motion.div>
      )}
      <p role="status" className="sr-only">{announcement}</p>
    </div>
  );
}

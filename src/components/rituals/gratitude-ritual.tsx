"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { motion, useMotionValue, useTransform, type MotionValue } from "framer-motion";
import { Archive, ArrowDown, ArrowUp, X } from "lucide-react";
import { format } from "date-fns";
import { noteTint, paperTints, tintNames, type GratitudeNote, type PaperTint } from "@/lib/gratitude-paper";
import { beginMaterialSound } from "./ritual-audio";
import { paperSpring, useRitualMotion } from "./ritual-motion";
import styles from "./rituals.module.css";

type Phase = "idle" | "folding" | "jostling" | "cork" | "over-neck" | "through-neck" | "landing" | "rising" | "unfolding";
type Flight = { text: string; tint: PaperTint; width: number; height: number };
type Point = { x: number; y: number };
type Scene = { paper: Point; neck: Point; floor: Point; width: number; height: number };

const corkSpring = { type: "spring", stiffness: 320, damping: 27, mass: 0.7 } as const;
const folded = 177;

function tintStyle(tint: PaperTint) {
  const paper = paperTints[tint];
  return { "--slip": paper.color, "--slip-edge": paper.edge } as CSSProperties;
}

function FoldingSlip({ flight, hinge }: { flight: Flight; hinge: MotionValue<number> }) {
  return (
    <div className={styles.foldingSlip} style={{ ...tintStyle(flight.tint), "--slip-height": `${flight.height}px` } as CSSProperties} aria-hidden="true">
      <div className={styles.slipHalf}>
        <div className={styles.slipFace}><p>{flight.text}</p></div>
        <div className={styles.slipReverse} />
      </div>
      <motion.div className={styles.slipHinge} style={{ rotateX: hinge }}>
        <div className={styles.slipFace}><p>{flight.text}</p></div>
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
  const restingAngle = (index * 41) % 68 - 34;
  const transform = useTransform(() => {
    const drift = horizontal.get() * side * (1 + index % 3 * 0.24);
    const hop = vertical.get() * (1 + index % 4 * 0.26);
    const rotation = restingAngle + drift * 1.6;
    return `translate3d(${drift}px, ${hop}px, 0) rotate(${rotation}deg)`;
  });
  return <motion.span className={styles.jarParcel} data-tint={tint}
    style={{ ...tintStyle(tint), left: `${[31, 51, 66, 41, 73, 24][index % 6]}%`,
      bottom: `${15 + Math.floor(index / 6) * 14 + (index * 5) % 7}px`,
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
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const busy = useRef(false);
  const stage = useRef<HTMLDivElement>(null);
  const neck = useRef<HTMLDivElement>(null);
  const floor = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const jarHitbox = useRef<HTMLButtonElement>(null);
  const memory = useRef<HTMLElement>(null);
  const textInput = useRef<HTMLTextAreaElement>(null);
  const focusMemory = useRef(false);
  const { move, reduced } = useRitualMotion();
  const hinge = useMotionValue(0);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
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

  useLayoutEffect(() => {
    if (!openNote) return;
    if (focusMemory.current) memory.current?.focus({ preventScroll: true });
    memory.current?.scrollIntoView({ block: "nearest", behavior: reduced ? "instant" : "smooth" });
  }, [openNote, reduced]);

  useLayoutEffect(() => {
    if (error && phase === "idle") textInput.current?.focus({ preventScroll: true });
  }, [error, phase]);

  function measure(): Scene | undefined {
    if (!stage.current || !neck.current || !floor.current || !paper.current) return;
    const anchor = stage.current.getBoundingClientRect();
    const paperRect = paper.current.getBoundingClientRect();
    const point = (rect: DOMRect): Point => ({
      x: rect.left + rect.width / 2 - anchor.left,
      y: rect.top + rect.height / 2 - anchor.top,
    });
    return { paper: point(paperRect), neck: point(neck.current.getBoundingClientRect()),
      floor: point(floor.current.getBoundingClientRect()), width: paperRect.width, height: paperRect.height };
  }

  function pose(scene: Scene, center: Point, size: number, spin = 0) {
    x.jump(center.x - scene.width / 2);
    y.jump(center.y - scene.height / 2 + (size < 1 ? scene.height * size / 4 : 0));
    scale.jump(size);
    roll.jump(spin);
    tumble.jump(0);
  }

  async function travel(scene: Scene, center: Point, size: number, spin: number, pitch: number, falling = false) {
    const transition = falling ? { duration: 0.27, ease: [0.45, 0, 0.8, 0.65] as const } : paperSpring;
    return (await Promise.all([
      move(x, center.x - scene.width / 2, transition),
      move(y, center.y - scene.height / 2 + (size < 1 ? scene.height * size / 4 : 0), transition),
      move(scale, size, transition),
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

  function jostle(velocity: number) {
    wobble.jump(velocity > 0 ? 5 : -5);
    pileX.jump(velocity > 0 ? -3 : 3);
    pileY.jump(-3);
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
    setPhase("idle");
  }

  async function drop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!message.trim() || busy.current) return;
    let scene = measure();
    if (!scene) return;
    busy.current = true;
    setError(null);
    setAnnouncement("");
    setOpenNote(null);
    setPileSnapshot(notes);
    const sound = beginMaterialSound();
    const text = message;
    const save = onSave(text.trim(), tint).then(() => ({ ok: true as const }), (reason: unknown) => ({ ok: false as const, reason }));
    setPhase("folding");
    if (!reduced) {
      pose(scene, scene.paper, 1);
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
      scene = measure() ?? scene;
      jarHitbox.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      if (!await uncork(sound)) return;
      const small = Math.min(0.22, 54 / scene.width);
      setPhase("over-neck");
      if (!await travel(scene, { x: scene.neck.x, y: scene.neck.y - 37 }, small, -9, 16)) return;
      setPhase("through-neck");
      if (!await travel(scene, { x: scene.neck.x, y: scene.neck.y + 18 }, small, 13, 28, true)) return;
      setPhase("landing");
      if (!await travel(scene, scene.floor, small * 0.86, 119, 168, true)) return;
      sound("glass");
      setFlight(null);
      setPileSnapshot(null);
      if (!(await Promise.all([recork(sound), jostle(50)])).every(Boolean)) return;
    } else {
      sound("glass");
    }
    setMessage("");
    setAnnouncement("Your note is in the jar.");
    finish();
  }

  async function draw(keyboard: boolean) {
    if (!notes.length || busy.current) return;
    const scene = measure();
    if (!scene) return;
    busy.current = true;
    setError(null);
    setAnnouncement("");
    setOpenNote(null);
    setPileSnapshot(notes);
    const partners = notes.filter((note) => note.user_id !== userId);
    const candidates = partners.length ? partners : notes;
    const note = candidates[Math.floor(Math.random() * candidates.length)];
    const sound = beginMaterialSound();

    if (!reduced) {
      setPhase("jostling");
      sound("paper");
      if (!await jostle(-85)) return;
      if (!await uncork(sound)) return;
      setLiftedId(note.id);
      const small = Math.min(0.22, 54 / scene.width);
      pose(scene, scene.floor, small, -23);
      hinge.jump(folded);
      setFlight({ text: note.content, tint: noteTint(note), width: scene.width, height: scene.height });
      setPhase("rising");
      if (!await travel(scene, { x: scene.neck.x, y: scene.neck.y - 29 }, small, 6, -12)) return;
      paper.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      const close = recork(sound);
      if (!await travel(scene, { x: scene.paper.x, y: scene.paper.y + scene.height / 4 }, 1, 0, 0)) return;
      // Raise the folded parcel into the top-half position as the lower half swings down.
      setPhase("unfolding");
      sound("paper");
      if (!(await Promise.all([move(hinge, 0, { ...paperSpring, stiffness: 190 }),
        move(y, scene.paper.y - scene.height / 2), close])).every(Boolean)) return;
    } else {
      sound("paper");
    }
    finish();
    focusMemory.current = keyboard;
    setOpenNote(note);
    onRead(note);
    setAnnouncement("Your memory is open.");
  }

  return (
    <div ref={stage} className={styles.jarScene} data-jar-phase={phase}>
      <section className={styles.jarStation} aria-label="Your shared jar">
        <div className={styles.jarView}>
          <div ref={neck} className={styles.neckPoint} />
          <div ref={floor} className={styles.floorPoint} />
          <motion.div aria-hidden="true" className={styles.jarShell} style={{ rotate: wobble, scale: jarScale }}>
            <div className={styles.jarBackNeck} />
            <div className={styles.jarBody} />
            <div className={styles.jarPile}>
              {(pileSnapshot ?? notes).slice(0, 24).reverse().map((note, index, visibleNotes) => (
                <PileSlip key={note.id} note={note} index={visibleNotes.length - 1 - index}
                  hidden={note.id === liftedId} horizontal={pileX} vertical={pileY} />
              ))}
            </div>
            {!notes.length && !flight && <span className={styles.jarEmpty}>Ready for your first note</span>}
          </motion.div>
          <motion.div aria-hidden="true" className={styles.jarGlass} style={{ rotate: wobble, scale: jarScale }}>
            <div className={styles.jarFront} />
            <div className={styles.jarRim} />
            <motion.div className={styles.jarCork} style={{ x: corkX, y: corkY, rotate: corkAngle }} />
          </motion.div>
          <button ref={jarHitbox} className={styles.jarHitbox} type="button"
            aria-label="Draw a memory from the jar" disabled={!notes.length || jarBusy}
            onPointerDown={(event) => {
              if (event.isPrimary && event.button === 0 && !reduced) jarScale.jump(0.984);
            }}
            onPointerUp={() => void move(jarScale, 1)}
            onPointerLeave={() => void move(jarScale, 1)}
            onPointerCancel={() => void move(jarScale, 1)}
            onClick={(event) => void draw(event.detail === 0)} />
        </div>
        <div className={styles.jarControls}>
          <button type="button" className="btn-secondary" disabled={!notes.length || jarBusy}
            onClick={(event) => void draw(event.detail === 0)}><ArrowUp size={16} /> Draw a memory</button>
          <button type="button" className="btn-secondary" onClick={onArchive} disabled={jarBusy}>
            <Archive size={16} /> Archive ({(pileSnapshot ?? notes).length})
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
        <div ref={paper} className={styles.composerPaper}>
          {openNote && (
            <article ref={memory} tabIndex={-1} className={styles.memory} style={tintStyle(noteTint(openNote))}>
              <header>
                <span>From {openNote.user_id === userId ? "you" : partnerName}</span>
                <button type="button" aria-label="Put the note away" title="Put the note away" onClick={() => setOpenNote(null)}>
                  <X size={16} />
                </button>
              </header>
              <p>{openNote.content}</p>
              <time dateTime={openNote.created_at}>{format(new Date(openNote.created_at), "MMMM d, yyyy")}</time>
            </article>
          )}
          <textarea ref={textInput} id="jar-note" value={message} disabled={jarBusy} hidden={Boolean(openNote)}
            className={styles.composerText} style={{ ...tintStyle(tint), visibility: flight ? "hidden" : "visible" }}
            placeholder="Something they did that stayed with you…" onChange={(event) => setMessage(event.target.value)} />
        </div>
        {error && <p className={styles.ritualError} role="alert">{error}</p>}
        {!openNote && (
          <button className="btn-primary" type="submit" disabled={jarBusy || !message.trim()}>
            <ArrowDown size={16} /> Fold and drop
          </button>
        )}
      </form>

      {flight && (
        <motion.div className={styles.slipFlight} data-slip-in-flight data-tint={flight.tint}
          style={{ x, y, scale, rotate: roll, rotateX: tumble, width: flight.width, height: flight.height }}>
          <FoldingSlip flight={flight} hinge={hinge} />
        </motion.div>
      )}
      <p role="status" className="sr-only">{announcement}</p>
    </div>
  );
}

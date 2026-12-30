"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getImageProps } from "next/image";
import { Camera, CameraOff, Images, Undo2 } from "lucide-react";
import {
  renderPairfectStripCanvas, STRIP_STYLE_OPTIONS, type StripStyleKey,
} from "@/lib/booth/strip-canvas-renderer";
import { imageFrom, usePrint } from "./print";
import styles from "./studio.module.css";

// Decode one source at a time, keeping only strip-sized crops in memory.
async function frame(source: HTMLImageElement | HTMLVideoElement, mirror = false) {
  const width = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const height = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  if (!width || !height) throw new Error("Missing frame");
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 840;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Missing canvas");
  const scale = Math.max(1200 / width, 840 / height);
  if (mirror) {
    ctx.translate(1200, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, (1200 - width * scale) / 2, (840 - height * scale) / 2, width * scale, height * scale);
  return imageFrom(canvas.toDataURL("image/png"));
}

async function examples() {
  return Promise.all(["reunion", "cozy", "peace"].map(pose => imageFrom(getImageProps({
    src: `/booth/couple-${pose}.jpg`, width: 640, height: 450, alt: "",
  }).props.src)));
}

export function SoloBooth() {
  const [photos, setPhotos] = useState<HTMLImageElement[]>([]);
  const [style, setStyle] = useState<StripStyleKey>("strawberry_cafe");
  const [camera, setCamera] = useState<"off" | "starting" | "active">("off");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const attempt = useRef(0);
  const complete = photos.length === 3;
  const render = useCallback(async () => {
    const images = photos.length ? photos : await examples();
    await document.fonts.ready;
    // The strip renderer already prints pairfect.site below this caption.
    return renderPairfectStripCanvas(images, style, "none", "Three moments");
  }, [photos, style]);
  const { preview, actions } = usePrint(render, "photostrip", complete);

  const stop = useCallback(() => {
    attempt.current++;
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setCamera("off");
  }, []);

  useEffect(() => {
    const onVisibility = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", onVisibility);
      stop();
    };
  }, [stop]);

  async function start() {
    const token = ++attempt.current;
    setCamera("starting");
    setError("");
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "user", width: { ideal: 1600 }, height: { ideal: 1200 } },
      });
      if (attempt.current !== token || !video.current) {
        media.getTracks().forEach(track => track.stop());
        return;
      }
      stream.current = media;
      media.getVideoTracks()[0].onended = () => {
        if (token === attempt.current) {
          stop();
          setError("Camera disconnected. Open it again or choose photos.");
        }
      };
      video.current.srcObject = media;
      await video.current.play();
      if (token === attempt.current) setCamera("active");
    } catch {
      if (token === attempt.current) {
        stop();
        setError("Couldn’t start your camera. Allow access in your browser, or choose photos from this device.");
      }
    }
  }

  async function snap() {
    if (!video.current || busy || complete) return;
    setBusy(true);
    setError("");
    try {
      const image = await frame(video.current, true);
      setPhotos([...photos, image]);
      if (photos.length === 2) stop();
    } catch {
      setError("Couldn’t capture this frame. Wait a moment and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function choose(files: File[]) {
    if (!files.length || busy) return;
    stop();
    setBusy(true);
    setError("");
    const next = [...photos];
    try {
      if (files.length > 3 - photos.length) {
        setError(`Your strip has room for ${3 - photos.length} more. Choose fewer photos.`);
        return;
      }
      for (const file of files) {
        const heic = /^image\/hei[cf]$/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
        if (file.size > 25 * 1024 ** 2 || (!heic && !/^image\/(jpeg|png|webp|avif)$/.test(file.type))) {
          throw new Error("Unsupported photo");
        }
        const url = URL.createObjectURL(file);
        try {
          // Let the browser decode HEIC where supported. Never send personal images to a converter.
          const image = await imageFrom(url).catch(() => null);
          if (!image && heic) {
            setPhotos(next);
            setError("This browser couldn’t open the HEIC or HEIF photo. Save a JPEG copy on your device and choose it here. Earlier photos are still in your strip.");
            return;
          }
          if (!image) throw new Error("Unreadable photo");
          next.push(await frame(image));
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      setPhotos(next);
    } catch {
      setError("Couldn’t open that selection. Try JPG, PNG or WebP images under 25 MB each.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.stage}>
        <canvas className={styles.strip} hidden={camera !== "off"} ref={preview}
          role="img" aria-label={photos.length ? "Your photo strip" : "Example photo strip"} width={900} height={2160} />
        <video className={styles.video} hidden={camera === "off"} aria-label="Camera preview" ref={video} muted playsInline autoPlay />
        <p className={styles.caption} role="status">
          {camera === "starting" ? "Waiting for your camera…" : busy ? "Preparing photos…" :
            photos.length || camera === "active" ? `${photos.length} of 3 photos` : "Sample strip"}
        </p>
      </div>
      <div className={styles.controls}>
        {!complete && <>
          <div className={styles.actions}>
            {camera === "off" ? (
              <>
                <button className={styles.primary} disabled={busy} onClick={start}><Camera size={18} aria-hidden /> Open camera</button>
                <button className={styles.secondary} disabled={busy} onClick={() => picker.current?.click()}>
                  <Images size={17} aria-hidden /> Choose photos
                </button>
              </>
            ) : (
              <>
                <button className={styles.primary} disabled={camera !== "active" || busy} onClick={snap}>
                  <Camera size={18} aria-hidden /> Take photo {photos.length + 1}
                </button>
                <button className={styles.secondary} onClick={stop}><CameraOff size={17} aria-hidden /> Close</button>
              </>
            )}
          </div>
          <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif,.heic,.heif"
            multiple hidden aria-label="Select photos"
            onChange={e => { void choose(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
        </>}
        {error && <p className={styles.error} role="alert">{error}</p>}
        {photos.length > 0 && (
          <div className={styles.edit}>
            <button disabled={busy} onClick={() => { setPhotos(photos.slice(0, -1)); setError(""); }}>
              <Undo2 size={16} aria-hidden /> Undo last photo
            </button>
            <button disabled={busy} onClick={() => { setPhotos([]); setError(""); stop(); }}>Clear strip</button>
          </div>
        )}
        <fieldset>
          <legend>Frame</legend>
          <div className={styles.choices}>
            {STRIP_STYLE_OPTIONS.map(({ key, shortLabel, swatchBg }) => (
              <button key={key} aria-pressed={key === style} onClick={() => setStyle(key)}>
                <i style={{ background: swatchBg }} />{shortLabel}
              </button>
            ))}
          </div>
        </fieldset>
        {camera === "off" && actions}
      </div>
    </>
  );
}

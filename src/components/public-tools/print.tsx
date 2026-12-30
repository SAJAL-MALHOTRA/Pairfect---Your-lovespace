"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Share2 } from "lucide-react";
import styles from "./studio.module.css";

export async function imageFrom(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

type Print = { url: string; file: File; shareable: boolean };

// Keep the complete print inside the Story UI's top and bottom margins.
function storyCanvas(source: HTMLCanvasElement) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  ctx.fillStyle = "#f7dce3";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const scale = Math.min(920 / source.width, 1440 / source.height);
  const w = Math.round(source.width * scale);
  const h = Math.round(source.height * scale);
  ctx.shadowColor = "rgba(87,35,61,.15)";
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 16;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  return canvas;
}

// Keep the preview and shared file identical. Preparing the File before a tap
// lets mobile browsers open the native share sheet during user activation.
export function usePrint(draw: () => Promise<HTMLCanvasElement>, name: string, ready: boolean) {
  const [story, setStory] = useState(false);
  const render = useCallback(async () => {
    const canvas = await draw();
    return story ? storyCanvas(canvas) : canvas;
  }, [draw, story]);
  const preview = useRef<HTMLCanvasElement>(null);
  const [result, setResult] = useState<{
    source: typeof render;
    print?: Print;
    error?: string;
  }>();
  const [retry, setRetry] = useState(0);
  const [issue, setIssue] = useState("");

  useEffect(() => {
    let stale = false;
    let url = "";
    let timer: number;
    async function prepare() {
      try {
        const canvas = await render();
        if (stale) return;
        const target = preview.current;
        const ctx = target?.getContext("2d");
        if (!ctx || !target) throw new Error("Preview unavailable");
        target.width = canvas.width;
        target.height = canvas.height;
        ctx.drawImage(canvas, 0, 0);
        if (!ready) return;
        timer = window.setTimeout(() => {
          canvas.toBlob((blob) => {
            if (stale) return;
            if (!blob) {
              setResult({ source: render, error: "Couldn’t make a PNG. Try again." });
              return;
            }
            const file = new File([blob], `pairfect-${name}${story ? "-story" : ""}.png`, { type: "image/png" });
            url = URL.createObjectURL(file);
            setResult({ source: render, print: {
              file, url, shareable: navigator.canShare?.({ files: [file] }) ?? false,
            } });
          }, "image/png");
        }, 150);
      } catch {
        if (!stale) setResult({ source: render, error: "Couldn’t prepare the preview. Check your connection and retry." });
      }
    }
    void prepare();
    return () => {
      stale = true;
      window.clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [render, name, ready, retry, story]);

  const current = result?.source === render ? result : undefined;
  const print = current?.print;
  async function share() {
    if (!print) return;
    setIssue("");
    try {
      await navigator.share({ files: [print.file] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setIssue("Sharing is unavailable here. Download the PNG and attach it to your message.");
      }
    }
  }

  const actions = (
    <>
      <fieldset>
        <legend>Image size</legend>
        <div className={styles.choices}>
          <button aria-pressed={!story} onClick={() => setStory(false)}>Original</button>
          <button aria-pressed={story} onClick={() => setStory(true)}>Story · 9:16</button>
        </div>
      </fieldset>
      {current?.error ? (
        <p className={styles.error} role="alert">
          {current.error} <button onClick={() => { setResult(undefined); setRetry(n => n + 1); }}>Retry</button>
        </p>
      ) : (
        <div className={styles.actions}>
          {print ? (
            <a className={styles.primary} href={print.url} download={print.file.name}>
              <Download size={18} aria-hidden /> Download PNG
            </a>
          ) : (
            <button className={styles.primary} disabled>
              <Download size={18} aria-hidden /> {ready ? "Preparing…" : "Download PNG"}
            </button>
          )}
          {print?.shareable && <button className={styles.secondary} onClick={share}>
            <Share2 size={17} aria-hidden /> Share
          </button>}
        </div>
      )}
      {issue && <p className={styles.error} role="alert">{issue}</p>}
    </>
  );
  return { preview, actions };
}

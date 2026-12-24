"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  Camera,
  Heart,
  ImagePlus,
  Loader2,
  Lock,
  Pencil,
  Pin,
  Trash2,
  X,
} from "lucide-react";
import { EncryptedMemoryImage } from "@/components/ui/encrypted-memory-image";
import {
  PAPER_STOCKS,
  PIN_CHARMS,
  formatWallDate,
  isValidPhotoUrl,
  type SharedWallMoment,
  type SharedWallPhotoStrip,
  type UnifiedWallItem,
  type WallPaperColor,
  type WallPinCharm,
} from "@/lib/shared-wall/types";

export const STRIP_FRAME_SWATCHES: Array<{
  hex: string;
  label: string;
  border: string;
}> = [
  { hex: "#FFFFFF", label: "Classic White", border: "#E5D2DB" },
  { hex: "#FFF0F5", label: "Blush Cream", border: "#F4B6CB" },
  { hex: "#FEF9E7", label: "Buttercream", border: "#F3D37A" },
  { hex: "#F5F0FF", label: "Soft Lilac", border: "#D4BFF9" },
  { hex: "#ECFDF5", label: "Sage Mint", border: "#A7E3C3" },
  { hex: "#23191F", label: "Midnight Film", border: "#4A3944" },
];

export interface MemorySavePayload {
  existingMoment?: SharedWallMoment;
  title: string;
  description: string;
  momentDate: string;
  paper: WallPaperColor;
  charm: WallPinCharm;
  photoFile: File | null;
  removeExistingPhoto: boolean;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function MemoryEditorModal({
  open,
  mode,
  initialMoment,
  initialPaper,
  initialCharm,
  partnerName,
  saving,
  vaultMissingError,
  reducedMotion,
  onClose,
  onSave,
}: {
  open: boolean;
  mode: "create" | "edit";
  initialMoment?: SharedWallMoment | null;
  initialPaper: WallPaperColor;
  initialCharm: WallPinCharm;
  partnerName: string;
  saving: boolean;
  vaultMissingError: boolean;
  reducedMotion: boolean;
  onClose: () => void;
  onSave: (payload: MemorySavePayload) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [momentDate, setMomentDate] = useState(getTodayDateString());
  const [paper, setPaper] = useState<WallPaperColor>(initialPaper);
  const [charm, setCharm] = useState<WallPinCharm>(initialCharm);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(initialMoment?.title || "");
    setDescription(initialMoment?.description || "");
    const rawDate = initialMoment?.moment_date || initialMoment?.created_at || "";
    const parsedDate = /^\d{4}-\d{2}-\d{2}/.test(rawDate)
      ? rawDate.slice(0, 10)
      : getTodayDateString();
    setMomentDate(parsedDate);
    setPaper(initialPaper);
    setCharm(initialCharm);
    setPhotoFile(null);
    setPhotoPreviewUrl(null);
    setRemoveExistingPhoto(false);
    setPhotoError(null);
  }, [open, initialMoment, initialPaper, initialCharm]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, saving, onClose]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
      setPhotoError("Please choose a JPG, PNG, or WebP photo.");
      e.target.value = "";
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setPhotoError("Please pick a photo under 15 MB.");
      e.target.value = "";
      return;
    }
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
    setRemoveExistingPhoto(false);
  };

  const handleClearPhoto = () => {
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoPreviewUrl(null);
    setPhotoFile(null);
    setRemoveExistingPhoto(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const hasExistingPhoto =
    Boolean(initialMoment && isValidPhotoUrl(initialMoment.photo_url)) &&
    !removeExistingPhoto;
  const hasPhoto = Boolean(photoPreviewUrl || hasExistingPhoto);
  const canSubmit = Boolean(title.trim() || description.trim() || hasPhoto);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || saving) return;
    await onSave({
      existingMoment: initialMoment || undefined,
      title,
      description,
      momentDate,
      paper,
      charm,
      photoFile,
      removeExistingPhoto,
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={mode === "edit" ? "Edit memory" : "Add to Shared Wall"}
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-[#2D1B24]/45 backdrop-blur-[3px] overflow-y-auto"
          onClick={() => {
            if (!saving) onClose();
          }}
        >
          <motion.div
            initial={
              reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }
            }
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-[#FFFDFB] border border-[#F5CAD6] shadow-2xl p-5 sm:p-6 space-y-5 my-auto"
          >
            <div className="flex items-center justify-between border-b border-[#F5CAD6] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[#FFE8F0] flex items-center justify-center text-[#E8527D]">
                  {mode === "edit" ? (
                    <Pencil className="w-4 h-4" />
                  ) : (
                    <Heart className="w-4 h-4 fill-[#E8527D]" />
                  )}
                </div>
                <div>
                  <h2 className="font-heading font-bold text-base text-[#2D1B24]">
                    {mode === "edit"
                      ? "Edit Memory"
                      : "Add a Memory to Shared Wall"}
                  </h2>
                  <p className="text-[11px] font-sans text-[#6B4E5D]">
                    {mode === "edit"
                      ? `Updates live for both you and ${partnerName}`
                      : `Pin a photo memory or sticky note for ${partnerName}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                aria-label="Close memory editor"
                className="min-h-10 min-w-10 -mr-2 rounded-full flex items-center justify-center text-[#6B4E5D] hover:bg-[#FFE8F0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {vaultMissingError && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
                <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-heading font-bold">
                    Unlock your private vault to add encrypted photos
                  </p>
                  <p className="leading-relaxed opacity-90">
                    Your photos are encrypted on your device before upload. You can still save text notes now, or{" "}
                    <Link
                      href="/settings?vault=restore"
                      className="font-bold underline underline-offset-2 text-[#D13D68]"
                    >
                      restore your 12-word phrase in Settings
                    </Link>
                    .
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Optional Photo Upload / Preview */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-mono font-bold uppercase tracking-wider text-[#59474C]">
                  Photo (Optional)
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                  onChange={handleFilePick}
                  className="hidden"
                />

                {hasPhoto ? (
                  <div className="relative rounded-2xl overflow-hidden border border-[#F5CAD6] bg-[#FFF4F7] aspect-[16/10]">
                    {photoPreviewUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={photoPreviewUrl}
                        alt="Memory preview"
                        className="w-full h-full object-cover"
                      />
                    ) : initialMoment?.photo_url ? (
                      <EncryptedMemoryImage
                        src={initialMoment.photo_url}
                        pairId={initialMoment.pair_id}
                        stripId={initialMoment.id}
                        position={0}
                        alt={initialMoment.title || "Current memory photo"}
                        className="w-full h-full object-cover"
                        containerClassName="w-full h-full relative"
                      />
                    ) : null}

                    <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-full bg-white/95 hover:bg-white text-[#2D1B24] border border-[#F5CAD6] text-xs font-heading font-bold shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5 text-[#E8527D]" />
                        <span>Replace</span>
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleClearPhoto}
                        aria-label="Remove photo"
                        className="px-2.5 py-1.5 rounded-full bg-white/95 hover:bg-[#FFE8F0] text-[#D13D68] border border-[#F5CAD6] text-xs font-heading font-bold shadow-sm inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full rounded-2xl border-2 border-dashed border-[#F5CAD6] hover:border-[#E8527D] bg-[#FFF8FA] hover:bg-[#FFF0F5] px-4 py-4 flex items-center justify-center gap-3 text-left transition-colors cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#FFE8F0] text-[#E8527D] flex items-center justify-center shrink-0">
                      <ImagePlus className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-heading font-bold text-[#2D1B24]">
                        Add a photo to pin as a Polaroid
                      </p>
                      <p className="text-[11px] font-sans text-[#6B4E5D]">
                        End-to-end private · or leave empty for a sticky note
                      </p>
                    </div>
                  </button>
                )}

                {photoError && (
                  <p className="text-xs font-medium text-[#D13D68]">
                    {photoError}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_148px] gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="shared-wall-memory-title"
                    className="block text-[11px] font-mono font-bold uppercase tracking-wider text-[#59474C]"
                  >
                    Title
                  </label>
                  <input
                    id="shared-wall-memory-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Rainy coffee date ♡"
                    maxLength={72}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAD4DC] bg-white text-[#2D1B24] text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#E8527D]/40"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="shared-wall-memory-date"
                    className="block text-[11px] font-mono font-bold uppercase tracking-wider text-[#59474C]"
                  >
                    Date
                  </label>
                  <div className="relative">
                    <input
                      id="shared-wall-memory-date"
                      type="date"
                      value={momentDate}
                      onChange={(e) => setMomentDate(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#EAD4DC] bg-white text-[#2D1B24] text-sm focus:outline-none focus:ring-2 focus:ring-[#E8527D]/40"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="shared-wall-memory-body"
                  className="block text-[11px] font-mono font-bold uppercase tracking-wider text-[#59474C]"
                >
                  {hasPhoto ? "Caption or Story" : "Your Note"}
                </label>
                <textarea
                  id="shared-wall-memory-body"
                  rows={3}
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    hasPhoto
                      ? "Write what made this moment worth remembering…"
                      : "Leave a sweet reminder, inside joke, or tonight's date plan…"
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAD4DC] bg-white text-[#2D1B24] text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#E8527D]/40 resize-none"
                />
                <span className="block text-right text-[10px] font-mono text-[#6B4E5D]">
                  {description.length} / 500
                </span>
              </div>

              {/* Paper Stock & Pin Charm */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {!hasPhoto && (
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-mono font-bold uppercase tracking-wider text-[#59474C]">
                      Paper Stock
                    </span>
                    <div className="flex items-center gap-2">
                      {(Object.keys(PAPER_STOCKS) as WallPaperColor[]).map(
                        (key) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setPaper(key)}
                            aria-label={PAPER_STOCKS[key].label}
                            title={PAPER_STOCKS[key].label}
                            className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
                              PAPER_STOCKS[key].swatchClass
                            } ${
                              paper === key
                                ? "scale-110 ring-2 ring-[#2D1B24]"
                                : "hover:scale-105"
                            }`}
                          />
                        )
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-mono font-bold uppercase tracking-wider text-[#59474C]">
                    Pin Charm
                  </span>
                  <div className="flex items-center gap-2">
                    {(Object.keys(PIN_CHARMS) as WallPinCharm[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCharm(key)}
                        aria-label={PIN_CHARMS[key].label}
                        title={PIN_CHARMS[key].label}
                        className={`w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center border-2 border-white shadow-xs transition-transform cursor-pointer ${
                          PIN_CHARMS[key].bgClass
                        } ${
                          charm === key
                            ? "scale-110 ring-2 ring-[#2D1B24]"
                            : "hover:scale-105"
                        }`}
                      >
                        {PIN_CHARMS[key].glyph}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#F5CAD6]/70">
                <button
                  type="button"
                  disabled={saving}
                  onClick={onClose}
                  className="min-h-10 px-4 py-2 rounded-xl border border-[#EAD4DC] bg-white text-xs font-heading font-bold text-[#59474C] hover:bg-[#FFF5F8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !canSubmit}
                  className="min-h-10 px-5 py-2 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] text-white text-xs font-heading font-bold shadow-sm disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{mode === "edit" ? "Saving…" : "Pinning…"}</span>
                    </>
                  ) : (
                    <>
                      <Pin className="w-3.5 h-3.5" />
                      <span>
                        {mode === "edit" ? "Save Changes" : "Pin to Wall"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function PhotoStripEditorModal({
  strip,
  saving,
  reducedMotion,
  onClose,
  onSave,
}: {
  strip: SharedWallPhotoStrip | null;
  saving: boolean;
  reducedMotion: boolean;
  onClose: () => void;
  onSave: (stripId: string, caption: string, frameColor: string) => Promise<void>;
}) {
  const [caption, setCaption] = useState("");
  const [frameColor, setFrameColor] = useState("#FFFFFF");

  useEffect(() => {
    if (!strip) return;
    setCaption(strip.caption || "");
    setFrameColor(strip.frame_color || "#FFFFFF");
  }, [strip]);

  useEffect(() => {
    if (!strip) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [strip, saving, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!strip || saving) return;
    await onSave(strip.id, caption.trim(), frameColor);
  };

  return (
    <AnimatePresence>
      {strip && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit photo strip"
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-[#2D1B24]/45 backdrop-blur-[3px]"
          onClick={() => {
            if (!saving) onClose();
          }}
        >
          <motion.div
            initial={
              reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }
            }
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#FFFDFB] border border-[#F5CAD6] shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#F5CAD6] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[#FFE8F0] flex items-center justify-center text-[#E8527D]">
                  <Camera className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-heading font-bold text-base text-[#2D1B24]">
                    Edit Photo Strip
                  </h2>
                  <p className="text-[11px] font-sans text-[#6B4E5D]">
                    Update the caption or frame border on your Shared Wall
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                aria-label="Close photo strip editor"
                className="min-h-10 min-w-10 -mr-2 rounded-full flex items-center justify-center text-[#6B4E5D] hover:bg-[#FFE8F0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <label
                  htmlFor="shared-wall-strip-caption"
                  className="block text-[11px] font-mono font-bold uppercase tracking-wider text-[#59474C]"
                >
                  Caption
                </label>
                <input
                  id="shared-wall-strip-caption"
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="e.g. Saturday night booth ♡"
                  maxLength={64}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAD4DC] bg-white text-[#2D1B24] text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#E8527D]/40"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-[11px] font-mono font-bold uppercase tracking-wider text-[#59474C]">
                  Frame Border
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {STRIP_FRAME_SWATCHES.map((swatch) => {
                    const active =
                      frameColor.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => setFrameColor(swatch.hex)}
                        title={swatch.label}
                        aria-label={swatch.label}
                        className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                          active
                            ? "scale-110 ring-2 ring-[#E8527D]"
                            : "hover:scale-105"
                        }`}
                        style={{
                          backgroundColor: swatch.hex,
                          borderColor: swatch.border,
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={onClose}
                  className="min-h-10 px-4 py-2 rounded-xl border border-[#EAD4DC] bg-white text-xs font-heading font-bold text-[#59474C] hover:bg-[#FFF5F8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-10 px-5 py-2 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] text-white text-xs font-heading font-bold shadow-sm disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving…</span>
                    </>
                  ) : (
                    <span>Save Strip</span>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function MemoryLightboxModal({
  item,
  reducedMotion,
  onClose,
  onEdit,
  onDelete,
}: {
  item: UnifiedWallItem | null;
  reducedMotion: boolean;
  onClose: () => void;
  onEdit: (item: UnifiedWallItem) => void;
  onDelete: (item: UnifiedWallItem) => void;
}) {
  useEffect(() => {
    if (!item) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [item, onClose]);

  if (!item || item.type === "letter") return null;

  const isPhotoStrip = item.type === "photo";
  const stripImages = isPhotoStrip
    ? [...(item.data.photo_strip_images || [])].sort(
        (a, b) => a.position - b.position
      )
    : [];

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Inspect memory"
        className="fixed inset-0 z-[125] flex items-center justify-center p-4 bg-[#2D1B24]/55 backdrop-blur-[4px] overflow-y-auto"
        onClick={onClose}
      >
        <motion.div
          initial={
            reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }
          }
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={
            reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }
          }
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-3xl bg-[#FFFDFB] border border-[#F5CAD6] shadow-2xl p-5 sm:p-6 space-y-4 my-auto"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#8E2945]">
                <Calendar className="w-3 h-3" />
                <span>
                  {isPhotoStrip
                    ? formatWallDate(item.data.created_at)
                    : formatWallDate(
                        item.data.moment_date || item.data.created_at
                      )}
                </span>
              </p>
              <h2 className="font-heading font-bold text-xl text-[#2D1B24] break-words mt-0.5">
                {isPhotoStrip
                  ? item.data.caption || "Us"
                  : item.data.title || "A special moment"}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close memory preview"
              className="min-h-10 min-w-10 -mr-2 -mt-1 rounded-full flex items-center justify-center text-[#6B4E5D] hover:bg-[#FFE8F0] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isPhotoStrip ? (
            <div
              className="rounded-2xl p-3 border border-[#E7D3DC] space-y-2.5"
              style={{
                backgroundColor: item.data.frame_color || "#FFFFFF",
              }}
            >
              {stripImages.length > 0 ? (
                <div
                  className={`grid gap-2.5 ${
                    stripImages.length > 1 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1"
                  }`}
                >
                  {stripImages.map((img, idx) => (
                    <div
                      key={img.id || idx}
                      className="aspect-[4/5] rounded-xl overflow-hidden bg-black/5 relative"
                    >
                      <EncryptedMemoryImage
                        src={img.url}
                        pairId={item.data.pair_id}
                        stripId={item.data.id}
                        position={img.position ?? idx}
                        alt={item.data.caption || `Photo ${idx + 1}`}
                        className="w-full h-full object-cover"
                        containerClassName="w-full h-full relative"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-[#6B4E5D]">
                  No frames available on this photo strip.
                </div>
              )}
            </div>
          ) : (
            <>
              {isValidPhotoUrl(item.data.photo_url) && (
                <div className="rounded-2xl overflow-hidden border border-[#F5CAD6] bg-[#FFF4F7] max-h-[55dvh]">
                  <EncryptedMemoryImage
                    src={item.data.photo_url}
                    pairId={item.data.pair_id}
                    stripId={item.data.id}
                    position={0}
                    alt={item.data.title || "Shared moment"}
                    className="w-full max-h-[55dvh] object-contain bg-[#FFF4F7]"
                    containerClassName="w-full relative"
                  />
                </div>
              )}
              {item.data.description && (
                <p className="text-sm font-sans text-[#4A2E3B] leading-relaxed whitespace-pre-wrap break-words bg-[#FFF8FA] border border-[#F5CAD6]/80 rounded-2xl p-4">
                  {item.data.description}
                </p>
              )}
            </>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F5CAD6]/70">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(item);
              }}
              className="min-h-10 px-4 py-2 rounded-xl bg-[#FFE8F0] hover:bg-[#FFD9E6] text-[#8E2945] text-xs font-heading font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onDelete(item);
              }}
              className="min-h-10 px-4 py-2 rounded-xl border border-[#F5CAD6] bg-white hover:bg-[#FFF0F5] text-[#D13D68] text-xs font-heading font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

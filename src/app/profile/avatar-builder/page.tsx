"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Navigation from "@/components/navigation";
import {
  ChibiAvatar,
  parseAvatarConfig,
  stringifyAvatarConfig,
  SKIN_TONES,
  HAIR_STYLES,
  HAIR_COLORS,
  EYE_STYLES,
  GLASSES_OPTIONS,
  BEARD_OPTIONS,
  ACCESSORIES_OPTIONS,
  SWEATER_COLORS,
  SHIRT_COLORS,
  AvatarConfig,
} from "@/components/chibi-avatar";
import { Loader2, ArrowLeft, Save } from "lucide-react";

export default function AvatarBuilderPage() {
  const { user, profile, refreshSession, loading } = useAuth();
  if (loading) {
    return <div className="sanctuary-page-pane grid min-h-screen place-items-center"><Navigation /><p role="status">Loading portrait…</p></div>;
  }
  if (!user || !profile) {
    return (
      <div className="sanctuary-page-pane min-h-screen">
        <Navigation />
        <main className="mx-auto max-w-lg px-5 py-20">
          <h1 className="text-2xl font-bold">Portrait Builder</h1>
          <p className="mt-2 text-[var(--text-soft)]">{user ? "Your profile could not be loaded." : "Sign in to edit your portrait."}</p>
          <Link href={user ? "/profile" : "/login?redirect=%2Fprofile%2Favatar-builder"} className="mt-4 inline-block font-semibold underline">{user ? "Back to profile" : "Sign in"}</Link>
        </main>
      </div>
    );
  }
  return <PortraitEditor key={user.id} userId={user.id} avatarUrl={profile.avatar_url} refreshSession={refreshSession} />;
}

function PortraitEditor({ userId, avatarUrl, refreshSession }: {
  userId: string;
  avatarUrl?: string | null;
  refreshSession: () => Promise<void>;
}) {
  const supabase = createClient();
  const router = useRouter();

  const [config, setConfig] = useState(() => parseAvatarConfig(avatarUrl));
  const [selectedTab, setSelectedTab] = useState<"face" | "hair" | "style" | "clothes">("face");
  const [previewPose, setPreviewPose] = useState<"standing" | "writing" | "drinking-coffee" | "hugging">("standing");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateProp = (key: keyof AvatarConfig, val: string) => {
    setConfig(current => ({ ...current, [key]: val }));
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const avatarString = stringifyAvatarConfig(config);
      const { error: updateErr } = await supabase
        .from("users")
        .update({ avatar_url: avatarString })
        .eq("id", userId);

      if (updateErr) throw updateErr;

      await refreshSession();
      router.push("/profile");
    } catch (err) {
      console.error(err);
      setError("Could not save your portrait. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative min-h-[100dvh] sanctuary-page-pane" style={{ background: "var(--background)" }}>
      <Navigation />

      <main className="max-w-4xl mx-auto px-5 pt-20 pb-32 sm:px-8 lg:pt-8 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Link
            href="/profile"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--ink-mid)] hover:text-[var(--ink-dark)]"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Profile
          </Link>
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#A52C51] px-4 text-sm font-semibold text-white hover:bg-[#8E2444] disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? "Saving…" : "Save portrait"}
          </button>
        </div>

        <h1 className="font-heading text-3xl font-bold tracking-tight text-[var(--ink-dark)]">Portrait Builder</h1>

        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] lg:items-start">
          <section aria-label="Portrait preview" className="rounded-2xl border border-[#E9D8CB] bg-[#FCF5EC] p-3 sm:p-4">
            <ChibiAvatar config={config} pose={previewPose} noBackground viewBox="52 20 176 223" className="mx-auto block h-40 w-36 sm:h-48 sm:w-44" role="img" aria-label="Your portrait preview" />
            <div role="group" aria-label="Preview pose" className="grid grid-cols-2 gap-1.5">
              {([
                ["standing", "Portrait"],
                ["writing", "Writing"],
                ["drinking-coffee", "Coffee"],
                ["hugging", "Hug"],
              ] as const).map(([pose, label]) => (
                <button
                  key={pose}
                  type="button"
                  aria-pressed={previewPose === pose}
                  onClick={() => setPreviewPose(pose)}
                  className={`min-h-10 rounded-lg px-2 text-sm font-medium transition-colors ${
                    previewPose === pose
                      ? "bg-white text-[#8E2444] ring-1 ring-[#DFC6BB]"
                      : "text-[#654943] hover:bg-white/70"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          {/* Builder controls */}
          <div className="rounded-2xl border border-[var(--border)] bg-white">
            {/* Tab headers */}
            <div role="group" aria-label="Portrait options" className="flex border-b border-[var(--border)] px-2 text-center text-sm font-medium capitalize">
              {(["face", "hair", "style", "clothes"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={selectedTab === tab}
                  onClick={() => setSelectedTab(tab)}
                  className={`min-h-11 flex-1 border-b-2 cursor-pointer transition-colors ${
                    selectedTab === tab
                      ? "border-[#A52C51] text-[#8E2444] font-semibold"
                      : "border-transparent text-[var(--ink-mid)] hover:bg-[var(--background)]"
                  }`}
                  style={{ borderColor: "var(--border-mid)" }}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Tab content panel */}
            <div className="p-6 space-y-6">
              {/* FACE TAB */}
              {selectedTab === "face" && (
                <div className="space-y-5">
                  {/* Skin tone */}
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-[var(--ink-dark)]">Skin Tone</h2>
                    <div className="flex flex-wrap gap-2.5">
                      {SKIN_TONES.map((t) => (
                        <button
                          key={t.value}
                          type="button"
                          aria-pressed={config.skin === t.value}
                          onClick={() => updateProp("skin", t.value)}
                          className={`w-9 h-9 rounded-full border-2 transition-all cursor-pointer ${
                            config.skin === t.value ? "border-[var(--seal-red)] scale-110 shadow-sm" : "border-transparent"
                          }`}
                          style={{ backgroundColor: t.value }}
                          aria-label={t.name}
                          title={t.name}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Eye style */}
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-[var(--ink-dark)]">Eye Style</h2>
                    <div className="flex flex-wrap gap-1.5">
                      {EYE_STYLES.map((e) => (
                        <button
                          key={e.value}
                          type="button"
                          aria-pressed={config.eyeStyle === e.value}
                          onClick={() => updateProp("eyeStyle", e.value)}
                          className={`min-h-10 rounded-lg border px-3 text-sm font-medium transition-colors cursor-pointer ${
                            config.eyeStyle === e.value
                              ? "bg-[var(--ink-dark)] text-[var(--background)] border-[var(--ink-dark)]"
                              : "bg-[var(--background)] text-[var(--ink-mid)] border-[var(--border-mid)] hover:bg-[var(--paper-warm)]"
                          }`}
                        >
                          {e.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Beard */}
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-[var(--ink-dark)]">Beard / Facial Hair</h2>
                    <div className="flex flex-wrap gap-1.5">
                      {BEARD_OPTIONS.map((b) => (
                        <button
                          key={b.value}
                          type="button"
                          aria-pressed={config.beard === b.value}
                          onClick={() => updateProp("beard", b.value)}
                          className={`min-h-10 rounded-lg border px-3 text-sm font-medium transition-colors cursor-pointer ${
                            config.beard === b.value
                              ? "bg-[var(--ink-dark)] text-[var(--background)] border-[var(--ink-dark)]"
                              : "bg-[var(--background)] text-[var(--ink-mid)] border-[var(--border-mid)] hover:bg-[var(--paper-warm)]"
                          }`}
                        >
                          {b.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* HAIR TAB */}
              {selectedTab === "hair" && (
                <div className="space-y-5">
                  {/* Hair styles */}
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-[var(--ink-dark)]">Hair Style</h2>
                    <div className="flex flex-wrap gap-1.5">
                      {HAIR_STYLES.map((h) => (
                        <button
                          key={h.value}
                          type="button"
                          aria-pressed={config.hairStyle === h.value}
                          onClick={() => updateProp("hairStyle", h.value)}
                          className={`min-h-10 rounded-lg border px-3 text-sm font-medium transition-colors cursor-pointer ${
                            config.hairStyle === h.value
                              ? "bg-[var(--ink-dark)] text-[var(--background)] border-[var(--ink-dark)]"
                              : "bg-[var(--background)] text-[var(--ink-mid)] border-[var(--border-mid)] hover:bg-[var(--paper-warm)]"
                          }`}
                        >
                          {h.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Hair color */}
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-[var(--ink-dark)]">Hair Color</h2>
                    <div className="flex flex-wrap gap-2.5">
                      {HAIR_COLORS.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          aria-pressed={config.hairColor === c.value}
                          onClick={() => updateProp("hairColor", c.value)}
                          className={`w-9 h-9 rounded-full border-2 transition-all cursor-pointer ${
                            config.hairColor === c.value ? "border-[var(--seal-red)] scale-110 shadow-sm" : "border-transparent"
                          }`}
                          style={{ backgroundColor: c.value }}
                          aria-label={c.name}
                          title={c.name}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* STYLE TAB */}
              {selectedTab === "style" && (
                <div className="space-y-5">
                  {/* Glasses */}
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-[var(--ink-dark)]">Glasses</h2>
                    <div className="flex flex-wrap gap-1.5">
                      {GLASSES_OPTIONS.map((g) => (
                        <button
                          key={g.value}
                          type="button"
                          aria-pressed={config.glasses === g.value}
                          onClick={() => updateProp("glasses", g.value)}
                          className={`min-h-10 rounded-lg border px-3 text-sm font-medium transition-colors cursor-pointer ${
                            config.glasses === g.value
                              ? "bg-[var(--ink-dark)] text-[var(--background)] border-[var(--ink-dark)]"
                              : "bg-[var(--background)] text-[var(--ink-mid)] border-[var(--border-mid)] hover:bg-[var(--paper-warm)]"
                          }`}
                        >
                          {g.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Accessories */}
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-[var(--ink-dark)]">Accessories</h2>
                    <div className="flex flex-wrap gap-1.5">
                      {ACCESSORIES_OPTIONS.map((a) => (
                        <button
                          key={a.value}
                          type="button"
                          aria-pressed={config.accessories === a.value}
                          onClick={() => updateProp("accessories", a.value)}
                          className={`min-h-10 rounded-lg border px-3 text-sm font-medium transition-colors cursor-pointer ${
                            config.accessories === a.value
                              ? "bg-[var(--ink-dark)] text-[var(--background)] border-[var(--ink-dark)]"
                              : "bg-[var(--background)] text-[var(--ink-mid)] border-[var(--border-mid)] hover:bg-[var(--paper-warm)]"
                          }`}
                        >
                          {a.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* CLOTHES TAB */}
              {selectedTab === "clothes" && (
                <div className="space-y-5">
                  {/* Sweater color */}
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-[var(--ink-dark)]">Sweater Color</h2>
                    <div className="flex flex-wrap gap-2.5">
                      {SWEATER_COLORS.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          aria-pressed={config.sweater === c.value}
                          onClick={() => updateProp("sweater", c.value)}
                          className={`w-9 h-9 rounded-full border-2 transition-all cursor-pointer ${
                            config.sweater === c.value ? "border-[var(--seal-red)] scale-110 shadow-sm" : "border-transparent"
                          }`}
                          style={{ backgroundColor: c.value }}
                          aria-label={c.name}
                          title={c.name}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Shirt color */}
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-[var(--ink-dark)]">Shirt Collar Color</h2>
                    <div className="flex flex-wrap gap-2.5">
                      {SHIRT_COLORS.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          aria-pressed={config.shirt === c.value}
                          onClick={() => updateProp("shirt", c.value)}
                          className={`w-9 h-9 rounded-full border-2 transition-all cursor-pointer ${
                            config.shirt === c.value ? "border-[var(--seal-red)] scale-110 shadow-sm" : "border-transparent"
                          }`}
                          style={{ backgroundColor: c.value }}
                          aria-label={c.name}
                          title={c.name}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

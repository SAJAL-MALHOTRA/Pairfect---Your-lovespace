"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  generateRecoveryPhrase,
  validateRecoveryPhrase,
  wrapVaultKeyWithPhrase,
  unwrapVaultKeyWithPhrase,
} from "@/lib/crypto/recovery-phrase";
import {
  fetchTransportPairKey,
  generateCoupleKey,
  getPairKey,
  notifyVaultUnlocked,
  resolvePairKey,
  savePairKey,
  syncCodeTransportEnvelope,
} from "@/lib/crypto/e2ee";
import { toast } from "@/components/ui/toast";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Key,
  Loader2,
  Lock,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  Unlock,
  X,
} from "lucide-react";

interface RecoveryPhraseModalProps {
  isOpen: boolean;
  onClose: () => void;
  pairId?: string;
  inviteCode?: string;
  initialTab?: "backup" | "restore";
  keyMismatch?: boolean;
  onUnlocked?: () => void;
}

function isRecoveryBackupEnvelope(raw: unknown): raw is string {
  if (typeof raw !== "string" || !raw) return false;
  try {
    const parsed = JSON.parse(raw) as { v?: unknown; type?: unknown } | null;
    return Boolean(
      parsed &&
        parsed.v === 2 &&
        parsed.type === "bip39_recovery_envelope"
    );
  } catch {
    return false;
  }
}

export function RecoveryPhraseModal({
  isOpen,
  onClose,
  pairId,
  inviteCode,
  initialTab,
  keyMismatch = false,
  onUnlocked,
}: RecoveryPhraseModalProps) {
  const titleId = useId();
  const unlockTabId = useId();
  const backupTabId = useId();
  const unlockPanelId = useId();
  const backupPanelId = useId();

  const [activeTab, setActiveTab] = useState<"backup" | "restore">(
    initialTab ?? "restore"
  );

  // Live vault inspection status
  const [checkingVault, setCheckingVault] = useState(false);
  const [hasLocalKey, setHasLocalKey] = useState<boolean | null>(null);
  const [hasServerBackup, setHasServerBackup] = useState<boolean | null>(null);

  // Backup state
  const [phrase, setPhrase] = useState<string>("");
  const [isMasked, setIsMasked] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [isDeletingEnvelope, setIsDeletingEnvelope] = useState<boolean>(false);
  const [backupConfirmed, setBackupConfirmed] = useState<boolean>(false);
  const [isSyncingEnvelope, setIsSyncingEnvelope] = useState<boolean>(false);

  // Purge confirmation dialog state
  const [showPurgeConfirm, setShowPurgeConfirm] = useState<boolean>(false);
  const [purgeWordInput, setPurgeWordInput] = useState<string>("");
  const [purgeError, setPurgeError] = useState<string | null>(null);

  // Restore / Reset Vault state
  const [restoreInput, setRestoreInput] = useState<string>("");
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreSuccess, setRestoreSuccess] = useState<boolean>(false);
  const [isRestoring, setIsRestoring] = useState<boolean>(false);
  const [showFreshVaultConfirm, setShowFreshVaultConfirm] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [creatingFreshVault, setCreatingFreshVault] = useState(false);
  const [replaceKeyMode, setReplaceKeyMode] = useState(false);
  const [isSyncingPartnerKey, setIsSyncingPartnerKey] = useState(false);

  const busy =
    isRestoring ||
    creatingFreshVault ||
    isSyncingEnvelope ||
    isDeletingEnvelope;

  const busyRef = useRef(busy);
  const onCloseRef = useRef(onClose);
  const dialogRef = useRef<HTMLDivElement>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const clearTimers = () => {
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  // Clear timers & wipe sensitive state whenever modal closes or pairId changes
  useEffect(() => {
    if (isOpen) return;
    clearTimers();
    const raf = requestAnimationFrame(() => {
      setPhrase("");
      setIsMasked(true);
      setCopied(false);
      setBackupError(null);
      setBackupConfirmed(false);
      setShowPurgeConfirm(false);
      setPurgeWordInput("");
      setPurgeError(null);
      setRestoreInput("");
      setRestoreError(null);
      setRestoreSuccess(false);
      setShowFreshVaultConfirm(false);
      setResetConfirmText("");
      setHasLocalKey(null);
      setHasServerBackup(null);
      setReplaceKeyMode(false);
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen, pairId]);

  useEffect(() => clearTimers, []);

  // Scroll lock, focus management, and guarded Escape dismissal while open
  useEffect(() => {
    if (!isOpen) return;
    prevFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusRaf = requestAnimationFrame(() => {
      dialogRef.current?.focus();
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyRef.current) {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(focusRaf);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      prevFocusRef.current?.focus();
    };
  }, [isOpen]);

  // Inspect device key + server recovery backup whenever modal opens
  useEffect(() => {
    if (!isOpen || !pairId) return;
    let cancelled = false;

    async function inspectVault() {
      setCheckingVault(true);
      setBackupError(null);
      setRestoreError(null);
      setRestoreSuccess(false);

      try {
        const [localKey, envRes] = await Promise.all([
          resolvePairKey(pairId!, inviteCode),
          fetch(
            `/api/vault/envelope?pairId=${encodeURIComponent(pairId!)}&type=recovery`
          ),
        ]);
        const envData = await envRes.json().catch(() => ({ success: false }));
        if (cancelled) return;

        const keyPresent = Boolean(localKey);
        const backupPresent = Boolean(
          envData?.success && isRecoveryBackupEnvelope(envData?.envelope)
        );

        setHasLocalKey(keyPresent);
        setHasServerBackup(backupPresent);

        if (initialTab) {
          setActiveTab(initialTab);
        } else {
          setActiveTab(keyPresent ? "backup" : "restore");
        }
      } catch (err) {
        console.warn("[Recovery Modal] Vault status check failed:", err);
        if (!cancelled) {
          setHasLocalKey(false);
          setHasServerBackup(false);
        }
      } finally {
        if (!cancelled) setCheckingVault(false);
      }
    }

    void inspectVault();
    return () => {
      cancelled = true;
    };
  }, [isOpen, pairId, inviteCode, initialTab]);

  const handleGenerateNewPhrase = async () => {
    if (!pairId || isSyncingEnvelope) return;
    setIsSyncingEnvelope(true);
    setBackupError(null);
    setPurgeError(null);
    try {
      const vaultKey = await resolvePairKey(pairId, inviteCode);
      if (!vaultKey) {
        setBackupError(
          "Unlock your vault in the Unlock tab before creating a backup phrase."
        );
        return;
      }
      const newPhrase = await generateRecoveryPhrase();
      const recoveryEnvelopeStr = await wrapVaultKeyWithPhrase(
        vaultKey,
        newPhrase,
        pairId
      );
      const res = await fetch("/api/vault/envelope", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pairId,
          envelope: recoveryEnvelopeStr,
          type: "recovery",
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || "Could not save your encrypted backup.");
      }
      void syncCodeTransportEnvelope(pairId, inviteCode, vaultKey);
      setPhrase(newPhrase);
      setIsMasked(false);
      setHasServerBackup(true);
      toast.success("New 12-word recovery phrase created. Save it somewhere private.");
    } catch (err) {
      const msg =
        err instanceof Error && err.message.trim()
          ? err.message
          : "Could not create a recovery phrase right now.";
      setBackupError(msg);
      toast.error(msg);
    } finally {
      setIsSyncingEnvelope(false);
    }
  };

  const needsTypedReset = hasServerBackup === true;

  const handleCreateFreshVault = async () => {
    if (!pairId || creatingFreshVault) return;
    if (needsTypedReset && resetConfirmText.trim().toUpperCase() !== "RESET") {
      setRestoreError('Type RESET to confirm replacing your couple backup.');
      return;
    }

    setCreatingFreshVault(true);
    setRestoreError(null);
    try {
      const freshKey = await generateCoupleKey();
      const newPhrase = await generateRecoveryPhrase();
      const recoveryEnvelopeStr = await wrapVaultKeyWithPhrase(
        freshKey,
        newPhrase,
        pairId
      );
      const res = await fetch("/api/vault/envelope", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pairId,
          envelope: recoveryEnvelopeStr,
          type: "recovery",
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || "Could not create your Private Vault.");
      }
      await savePairKey(pairId, freshKey);
      void syncCodeTransportEnvelope(pairId, inviteCode, freshKey);
      notifyVaultUnlocked(pairId);
      setHasLocalKey(true);
      setHasServerBackup(true);
      setPhrase(newPhrase);
      setIsMasked(false);
      setShowFreshVaultConfirm(false);
      setResetConfirmText("");
      setActiveTab("backup");
      onUnlocked?.();
      toast.success("Private Vault ready. Save and share these 12 words with your partner.");
    } catch (err) {
      const msg =
        err instanceof Error && err.message.trim()
          ? err.message
          : "Could not set up a new Private Vault right now.";
      setRestoreError(msg);
      toast.error(msg);
    } finally {
      setCreatingFreshVault(false);
    }
  };

  if (!isOpen) return null;

  const words = phrase ? phrase.split(" ") : [];
  const confirmationTargetWord = words[2] || "";

  const handleCopy = async () => {
    if (!phrase) return;
    try {
      await navigator.clipboard.writeText(phrase);
      setCopied(true);
      toast.success("12-word recovery phrase copied.");
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Select the words above instead.");
    }
  };

  const handleDownload = () => {
    if (!phrase) return;
    const content =
      "PAIRFECT PRIVATE VAULT RECOVERY PHRASE\n" +
      "======================================\n" +
      `Space ID: ${pairId}\n` +
      `Date Created: ${new Date().toLocaleDateString()}\n\n` +
      "12-Word Secret Recovery Phrase:\n" +
      phrase +
      "\n\n" +
      "IMPORTANT:\n" +
      "These 12 words unlock encrypted love letters, voice whispers, and photo strips on any new device.\n" +
      "Pairfect servers never store or see these words. Keep this file somewhere private.\n";

    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pairfect-vault-recovery-${pairId ? pairId.substring(0, 8) : "phrase"}.txt`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleConfirmPurge = async () => {
    if (!pairId) return;
    setPurgeError(null);

    if (
      purgeWordInput.trim().toLowerCase() !==
      confirmationTargetWord.toLowerCase()
    ) {
      setPurgeError(
        "Word #3 does not match. Check the 3rd word in your phrase above."
      );
      return;
    }

    if (!phrase) {
      setPurgeError("Create or reveal your recovery phrase first.");
      return;
    }

    setIsDeletingEnvelope(true);
    try {
      const localKey = await getPairKey(pairId);
      if (!localKey) {
        setPurgeError(
          "This device does not hold your active Private Vault key. Unlock this device first before deleting the cloud backup."
        );
        setIsDeletingEnvelope(false);
        return;
      }
      {
        const envRes = await fetch(
          `/api/vault/envelope?pairId=${encodeURIComponent(pairId)}&type=recovery`
        );
        const envData = await envRes.json();
        if (envData.success && isRecoveryBackupEnvelope(envData.envelope)) {
          try {
            const testRecoveredKey = await unwrapVaultKeyWithPhrase(
              envData.envelope,
              phrase,
              pairId
            );
            const testBytes = await window.crypto.subtle.exportKey(
              "raw",
              testRecoveredKey
            );
            const localBytes = await window.crypto.subtle.exportKey(
              "raw",
              localKey
            );
            const testArr = new Uint8Array(testBytes);
            const localArr = new Uint8Array(localBytes);
            let matches = testArr.byteLength === localArr.byteLength;
            if (matches) {
              for (let i = 0; i < testArr.byteLength; i++) {
                if (testArr[i] !== localArr[i]) {
                  matches = false;
                  break;
                }
              }
            }
            testArr.fill(0);
            localArr.fill(0);
            if (!matches) {
              setPurgeError(
                "Safety check failed: this phrase does not match your active key."
              );
              return;
            }
          } catch (unwrapErr) {
            setPurgeError(
              `Safety check failed (${
                unwrapErr instanceof Error ? unwrapErr.message : "invalid key"
              }).`
            );
            return;
          }
        }
      }

      const res = await fetch(
        `/api/vault/envelope?pairId=${encodeURIComponent(pairId)}&type=recovery`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setHasServerBackup(false);
        setShowPurgeConfirm(false);
        setPurgeWordInput("");
        toast.success("Encrypted cloud backup deleted.");
      } else {
        const data = await res.json().catch(() => null);
        setPurgeError(data?.error || "Could not delete cloud backup.");
      }
    } catch (e) {
      setPurgeError(
        e instanceof Error ? e.message : "Network error deleting cloud backup."
      );
    } finally {
      setIsDeletingEnvelope(false);
    }
  };

  const handleSyncFromPartner = async () => {
    if (!pairId || isSyncingPartnerKey) return;
    setIsSyncingPartnerKey(true);
    setRestoreError(null);
    setRestoreSuccess(false);
    try {
      const transportKey = await fetchTransportPairKey(pairId, inviteCode);
      if (!transportKey) {
        setRestoreError(
          "No partner sync key is waiting yet. Ask your partner to open Love Letters or Whisper Radio once, or paste your shared 12-word phrase below."
        );
        return;
      }
      await savePairKey(pairId, transportKey);
      notifyVaultUnlocked(pairId);
      setHasLocalKey(true);
      setReplaceKeyMode(false);
      setRestoreSuccess(true);
      toast.success("Synced your partner's Private Vault key!");
      onUnlocked?.();
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      closeTimerRef.current = setTimeout(() => {
        onCloseRef.current();
      }, 700);
    } catch {
      setRestoreError("Could not sync your partner's key right now. Try entering your 12-word phrase below.");
    } finally {
      setIsSyncingPartnerKey(false);
    }
  };

  const handleRestoreFromPhrase = async (e: React.FormEvent) => {
    e.preventDefault();
    setRestoreError(null);
    setRestoreSuccess(false);

    if (!pairId) {
      setRestoreError("Connect with your partner first.");
      return;
    }

    const normalized = restoreInput.trim().toLowerCase().replace(/\s+/g, " ");
    const validation = await validateRecoveryPhrase(normalized);
    if (!validation.valid) {
      setRestoreError(
        validation.error ||
          "Check your 12 words and make sure they are separated by spaces."
      );
      return;
    }

    setIsRestoring(true);
    try {
      const envRes = await fetch(
        `/api/vault/envelope?pairId=${encodeURIComponent(pairId)}&type=recovery`
      );
      const envData = await envRes.json();

      if (!envData.success || !isRecoveryBackupEnvelope(envData.envelope)) {
        setHasServerBackup(false);
        setRestoreError(
          "No 12-word backup was found for this space. You can set up a fresh vault below."
        );
        return;
      }

      const recoveredKey = await unwrapVaultKeyWithPhrase(
        envData.envelope,
        normalized,
        pairId
      );
      await savePairKey(pairId, recoveredKey);
      void syncCodeTransportEnvelope(pairId, inviteCode, recoveredKey);
      notifyVaultUnlocked(pairId);

      setHasLocalKey(true);
      setRestoreSuccess(true);
      toast.success("Private Vault unlocked on this device.");
      onUnlocked?.();
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      closeTimerRef.current = setTimeout(() => {
        onCloseRef.current();
      }, 900);
    } catch (err) {
      setRestoreError(
        err instanceof Error && err.message.trim()
          ? err.message
          : "Those 12 words did not match this couple vault. Check spelling and order."
      );
    } finally {
      setIsRestoring(false);
    }
  };

  const wordCount = restoreInput.trim()
    ? restoreInput.trim().split(/\s+/).length
    : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={() => {
        if (!busy) onClose();
      }}
      className="fixed inset-0 z-[135] flex items-center justify-center p-4 bg-[#2D1B24]/50 backdrop-blur-[3px]"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg bg-[var(--bg)] rounded-3xl shadow-2xl border border-[var(--border)] overflow-hidden flex flex-col max-h-[90dvh] outline-none"
      >
        {/* Header */}
        <div className="p-5 border-b border-[var(--border)] flex items-center justify-between gap-3 bg-[var(--paper-warm)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#FFE6EE] border border-[#F5CAD6] flex items-center justify-center text-[#E8527D] shrink-0">
              {hasLocalKey ? (
                <Unlock className="w-4 h-4" />
              ) : (
                <Shield className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id={titleId}
                className="font-heading font-bold text-base text-[var(--text)] leading-snug"
              >
                Private Couple Vault
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                {!pairId ? (
                  <span className="text-[11px] font-sans text-[var(--text-soft)]">
                    Pair with your partner to use the vault
                  </span>
                ) : checkingVault || hasLocalKey === null ? (
                  <span className="text-[11px] font-sans text-[var(--text-soft)] inline-flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" /> Checking this device…
                  </span>
                ) : keyMismatch ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                    <AlertTriangle className="w-3.5 h-3.5" /> Key mismatch on this device
                  </span>
                ) : hasLocalKey ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked on this device
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B8325B]">
                    <Lock className="w-3 h-3" /> Locked on this device
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close vault modal"
            className="min-h-10 min-w-10 -mr-1 rounded-full flex items-center justify-center text-[var(--text-soft)] hover:text-[var(--text)] hover:bg-[#FFE6EE]/60 transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unpaired or Loading Body */}
        {!pairId ? (
          <div className="p-6 text-center space-y-2">
            <p className="text-sm font-heading font-bold text-[var(--text)]">
              Connect with your partner first
            </p>
            <p className="text-xs text-[var(--text-soft)] leading-relaxed">
              Your shared encryption key is created once both of you are paired.
            </p>
          </div>
        ) : checkingVault || hasLocalKey === null ? (
          <div className="p-10 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-5 h-5 text-[#E8527D] animate-spin" />
            <p className="text-xs font-sans text-[var(--text-soft)]">
              Checking your vault on this device…
            </p>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div
              role="tablist"
              aria-label="Vault sections"
              className="grid grid-cols-2 p-1 bg-[var(--paper-warm)] border border-[var(--border)] mx-5 mt-4 rounded-2xl text-xs font-heading font-bold"
            >
              <button
                id={unlockTabId}
                type="button"
                role="tab"
                aria-selected={activeTab === "restore"}
                aria-controls={unlockPanelId}
                onClick={() => setActiveTab("restore")}
                className={`py-2 rounded-xl transition-colors cursor-pointer ${
                  activeTab === "restore"
                    ? "bg-white text-[var(--text)] shadow-xs"
                    : "text-[var(--text-soft)] hover:text-[var(--text)]"
                }`}
              >
                Unlock
              </button>
              <button
                id={backupTabId}
                type="button"
                role="tab"
                aria-selected={activeTab === "backup"}
                aria-controls={backupPanelId}
                onClick={() => setActiveTab("backup")}
                className={`py-2 rounded-xl transition-colors cursor-pointer ${
                  activeTab === "backup"
                    ? "bg-white text-[var(--text)] shadow-xs"
                    : "text-[var(--text-soft)] hover:text-[var(--text)]"
                }`}
              >
                Backup
              </button>
            </div>

            {/* Tab 1: Unlock */}
            {activeTab === "restore" && (
              <div
                id={unlockPanelId}
                role="tabpanel"
                aria-labelledby={unlockTabId}
                className="p-5 space-y-4 overflow-y-auto"
              >
                <p className="text-xs text-[var(--text-soft)] leading-relaxed">
                  Letters, voice whispers, and photo strips are encrypted on your devices so Pairfect cannot read them. Enter your 12-word phrase once on each new browser or phone.
                </p>

                {hasLocalKey && !keyMismatch && !replaceKeyMode ? (
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-2.5">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="font-heading font-bold">
                          Unlocked on this device
                        </p>
                        <p className="text-emerald-800 leading-relaxed">
                          You can send and read sealed letters here. Open the{" "}
                          <strong>Backup</strong> tab anytime to save a 12-word phrase for another device.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplaceKeyMode(true)}
                      className="text-[11px] font-heading font-semibold text-emerald-900 underline underline-offset-2 hover:text-[#B8325B] cursor-pointer"
                    >
                      Can&apos;t open a partner&apos;s letter or whisper? Sync or replace key
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {(keyMismatch || replaceKeyMode) && (
                      <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs space-y-2.5">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <p className="leading-relaxed">
                            This browser holds a different key than the one that sealed your partner&apos;s message. Sync automatically from your partner or paste your shared 12-word phrase below to switch keys.
                          </p>
                        </div>
                        {inviteCode && (
                          <button
                            type="button"
                            disabled={isSyncingPartnerKey}
                            onClick={() => void handleSyncFromPartner()}
                            className="w-full min-h-10 py-2 px-3.5 rounded-xl bg-amber-900 hover:bg-amber-950 disabled:opacity-55 text-white text-xs font-heading font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                          >
                            {isSyncingPartnerKey ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Checking partner sync key…</span>
                              </>
                            ) : (
                              <>
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>Auto-sync key from partner</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  <form onSubmit={handleRestoreFromPhrase} className="space-y-3.5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="vault-restore-phrase"
                          className="text-xs font-heading font-bold text-[var(--text)]"
                        >
                          12-word recovery phrase
                        </label>
                        <span className="text-[11px] font-mono text-[var(--text-soft)]">
                          {wordCount} / 12 words
                        </span>
                      </div>
                      <textarea
                        id="vault-restore-phrase"
                        rows={3}
                        value={restoreInput}
                        onChange={(e) => setRestoreInput(e.target.value)}
                        placeholder="Paste or type your 12 words separated by spaces…"
                        className="w-full p-3 rounded-2xl bg-white border border-[var(--border)] text-base sm:text-xs font-mono text-[var(--text)] placeholder:text-[var(--text-soft)]/70 focus:outline-none focus:ring-2 focus:ring-[#E8527D]/35 resize-none"
                      />
                    </div>

                    {restoreError && (
                      <div
                        role="alert"
                        className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2"
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                        <span className="leading-relaxed">{restoreError}</span>
                      </div>
                    )}

                    {restoreSuccess && (
                      <div
                        role="status"
                        className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2"
                      >
                        <Check className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>Vault unlocked on this device.</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isRestoring || !restoreInput.trim()}
                      className="w-full min-h-11 py-2.5 px-4 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] disabled:opacity-50 text-white text-xs font-heading font-bold shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isRestoring ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Unlocking vault…</span>
                        </>
                      ) : (
                        <>
                          <Key className="w-4 h-4" />
                          <span>Unlock Private Vault</span>
                        </>
                      )}
                    </button>
                  </form>
                  </div>
                )}

                {/* Escape hatch for legacy spaces, mismatched keys, or lost 12 words */}
                {(!hasLocalKey || keyMismatch || replaceKeyMode) && (
                  <div className="pt-3 border-t border-[var(--border)] space-y-2.5">
                    {!showFreshVaultConfirm ? (
                      <button
                        type="button"
                        onClick={() => setShowFreshVaultConfirm(true)}
                        className="inline-flex items-center gap-1 text-xs font-heading font-semibold text-[var(--text-soft)] hover:text-[#B8325B] underline underline-offset-2 cursor-pointer"
                      >
                        <span>
                          {hasServerBackup === false
                            ? "No backup yet? Create a Private Vault"
                            : "Lost your 12 words? Reset Private Vault"}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-3 text-xs">
                        <div className="flex items-start gap-2 text-rose-950">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <p className="font-heading font-bold">
                              {needsTypedReset
                                ? "Overwrite your couple's cloud backup?"
                                : "Create a Private Vault key?"}
                            </p>
                            <p className="text-[11px] text-rose-900 leading-relaxed">
                              {needsTypedReset
                                ? "This replaces the shared cloud backup with a new key. Older encrypted letters and photos will be unreadable on this device, and your partner will need the new 12 words."
                                : "Creates a new encryption key and 12-word phrase for your space. Share the 12 words with your partner so both devices stay in sync."}
                            </p>
                          </div>
                        </div>

                        {needsTypedReset && (
                          <div className="space-y-1">
                            <label
                              htmlFor="vault-reset-confirm"
                              className="block text-[11px] font-mono text-rose-900"
                            >
                              Type <strong>RESET</strong> to confirm:
                            </label>
                            <input
                              id="vault-reset-confirm"
                              type="text"
                              value={resetConfirmText}
                              onChange={(e) =>
                                setResetConfirmText(e.target.value.toUpperCase())
                              }
                              placeholder="RESET"
                              className="w-full px-3 py-2 rounded-lg bg-white border border-rose-200 text-base sm:text-xs font-mono text-[var(--text)]"
                            />
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={
                              creatingFreshVault ||
                              (needsTypedReset &&
                                resetConfirmText.trim().toUpperCase() !== "RESET")
                            }
                            onClick={handleCreateFreshVault}
                            className={`min-h-9 px-3.5 py-1.5 rounded-xl text-white text-xs font-heading font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer ${
                              needsTypedReset
                                ? "bg-rose-600 hover:bg-rose-700"
                                : "bg-[#E8527D] hover:bg-[#D13D68]"
                            }`}
                          >
                            {creatingFreshVault ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {needsTypedReset ? "Reset Vault" : "Create Vault"}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={creatingFreshVault}
                            onClick={() => {
                              setShowFreshVaultConfirm(false);
                              setResetConfirmText("");
                            }}
                            className="min-h-9 px-3 py-1.5 rounded-xl text-xs font-heading font-semibold text-[var(--text-soft)] hover:bg-rose-100 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Backup */}
            {activeTab === "backup" && (
              <div
                id={backupPanelId}
                role="tabpanel"
                aria-labelledby={backupTabId}
                className="p-5 space-y-4 overflow-y-auto"
              >
                <p className="text-xs text-[var(--text-soft)] leading-relaxed">
                  Pairfect never stores your readable 12 words. Keep them in a private note or password manager so you and your partner can unlock any new device.
                </p>

                {backupError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    <span>{backupError}</span>
                  </div>
                )}

                {words.length > 0 ? (
                  <>
                    <div className="relative p-4 rounded-2xl bg-[var(--paper-warm)] border border-[var(--border)]">
                      <div className="grid grid-cols-3 gap-2">
                        {words.map((word, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white border border-[var(--border)] text-xs font-mono shadow-2xs"
                          >
                            <span className="text-[10px] text-[var(--text-soft)] select-none">
                              {idx + 1}.
                            </span>
                            <span
                              className={`font-semibold transition-all ${
                                isMasked
                                  ? "select-none text-[var(--text-soft)] tracking-widest"
                                  : "text-[var(--text)]"
                              }`}
                            >
                              {isMasked ? "•••••" : word}
                            </span>
                          </div>
                        ))}
                      </div>

                      {isMasked && (
                        <div className="absolute inset-0 flex items-center justify-center bg-[var(--paper-warm)]/75 backdrop-blur-[1px] rounded-2xl">
                          <button
                            type="button"
                            onClick={() => setIsMasked(false)}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[var(--border)] text-[var(--text)] text-xs font-heading font-bold shadow-xs hover:bg-[#FFF5F8] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#E8527D]" />
                            <span>Reveal 12 words</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsMasked((m) => !m)}
                        className="inline-flex items-center gap-1.5 text-xs font-heading font-semibold text-[var(--text-soft)] hover:text-[var(--text)] py-2 px-3 rounded-xl hover:bg-[#FFE8F0] cursor-pointer"
                      >
                        {isMasked ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                        <span>{isMasked ? "Reveal" : "Hide"}</span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleDownload}
                          className="inline-flex items-center gap-1.5 text-xs font-heading font-semibold text-[var(--text-soft)] hover:text-[var(--text)] py-2 px-3 rounded-xl border border-[var(--border)] hover:bg-[#FFF5F8] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Save .txt</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopy()}
                          className="inline-flex items-center gap-1.5 text-xs font-heading font-bold bg-[#E8527D] hover:bg-[#D13D68] text-white py-2 px-3.5 rounded-xl shadow-xs cursor-pointer"
                        >
                          {copied ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copied ? "Copied" : "Copy Phrase"}</span>
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="p-4 rounded-2xl bg-[var(--paper-warm)] border border-[var(--border)] text-center space-y-3">
                    <p className="text-xs text-[var(--text-soft)] leading-relaxed">
                      {hasLocalKey
                        ? hasServerBackup
                          ? "Creating a new phrase replaces your previous 12-word backup while keeping the same vault key."
                          : "Create a 12-word backup phrase so you can unlock this vault on another device."
                        : "Unlock this device in the Unlock tab before creating a backup phrase."}
                    </p>
                    {hasLocalKey ? (
                      <button
                        type="button"
                        onClick={handleGenerateNewPhrase}
                        disabled={isSyncingEnvelope}
                        className="inline-flex items-center gap-2 min-h-10 px-4 py-2 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] disabled:opacity-50 text-white text-xs font-heading font-bold shadow-xs cursor-pointer"
                      >
                        {isSyncingEnvelope ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Key className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isSyncingEnvelope
                            ? "Creating phrase…"
                            : hasServerBackup
                            ? "Replace 12-word backup"
                            : "Create 12-word backup"}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveTab("restore")}
                        className="inline-flex items-center gap-2 min-h-10 px-4 py-2 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] text-white text-xs font-heading font-bold shadow-xs cursor-pointer"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Open Unlock Tab</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Optional Advanced: Remove cloud backup */}
                {words.length > 0 && (
                  <div className="pt-2 border-t border-[var(--border)] space-y-3">
                    <label className="flex items-start gap-2.5 text-xs text-[var(--text-soft)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={backupConfirmed}
                        onChange={(e) => setBackupConfirmed(e.target.checked)}
                        className="mt-0.5 rounded border-[var(--border)] text-[#E8527D] focus:ring-[#E8527D]"
                      />
                      <span>
                        I have saved my 12-word recovery phrase somewhere private.
                      </span>
                    </label>

                    {backupConfirmed && (
                      <div className="p-4 rounded-2xl bg-[var(--paper-warm)] border border-[var(--border)] space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-[#E8527D]" />
                            <span className="text-xs font-heading font-bold text-[var(--text)]">
                              Advanced: Remove cloud backup
                            </span>
                          </div>
                          {hasServerBackup === false && (
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                              Removed
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--text-soft)] leading-relaxed">
                          {hasServerBackup === false
                            ? "No encrypted cloud backup is stored on Pairfect servers."
                            : "Optional: delete the encrypted backup stored on Pairfect servers so your key lives only on your current devices."}
                        </p>

                        {hasServerBackup !== false && !showPurgeConfirm && (
                          <button
                            type="button"
                            onClick={() => setShowPurgeConfirm(true)}
                            className="inline-flex items-center gap-1.5 text-xs font-heading font-bold text-rose-700 hover:text-rose-900 bg-white border border-rose-200 hover:bg-rose-50 px-3 py-1.5 rounded-xl cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete cloud backup</span>
                          </button>
                        )}

                        {showPurgeConfirm && hasServerBackup !== false && (
                          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2.5 text-xs">
                            <div className="flex items-start gap-2 text-rose-900">
                              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                              <p className="text-[11px] leading-relaxed">
                                After deleting the cloud backup, a new device cannot restore your vault using the 12 words alone.
                              </p>
                            </div>

                            <div>
                              <label
                                htmlFor="vault-purge-word"
                                className="block text-[11px] font-mono text-[var(--text-soft)] mb-1"
                              >
                                Type word #3 from your 12-word phrase above to confirm:
                              </label>
                              <input
                                id="vault-purge-word"
                                type="text"
                                value={purgeWordInput}
                                onChange={(e) => setPurgeWordInput(e.target.value)}
                                placeholder="Word #3"
                                className="w-full px-3 py-2 rounded-lg bg-white border border-rose-200 text-base sm:text-xs font-mono text-[var(--text)]"
                              />
                            </div>

                            {purgeError && (
                              <p role="alert" className="text-[11px] text-rose-700 font-medium">
                                {purgeError}
                              </p>
                            )}

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={handleConfirmPurge}
                                disabled={isDeletingEnvelope || !purgeWordInput.trim()}
                                className="min-h-9 inline-flex items-center gap-1.5 text-xs font-heading font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 px-3 py-1.5 rounded-lg cursor-pointer"
                              >
                                {isDeletingEnvelope ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                                <span>Delete backup</span>
                              </button>
                              <button
                                type="button"
                                disabled={isDeletingEnvelope}
                                onClick={() => {
                                  setShowPurgeConfirm(false);
                                  setPurgeWordInput("");
                                  setPurgeError(null);
                                }}
                                className="min-h-9 text-xs font-heading font-semibold text-[var(--text-soft)] hover:text-[var(--text)] px-2.5 py-1.5 rounded-lg hover:bg-rose-100/60 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

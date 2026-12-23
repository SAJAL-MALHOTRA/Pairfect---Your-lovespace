"use client";

import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Heart,
  Copy,
  Check,
  LogOut,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Camera,
  Smartphone,
  CheckCircle2,
  Key,
} from "lucide-react";
import {
  generateRecoveryPhrase,
  validateRecoveryPhrase,
  wrapVaultKeyWithPhrase,
  unwrapVaultKeyWithPhrase,
} from "@/lib/crypto/recovery-phrase";
import {
  generateCoupleKey,
  savePairKey,
  savePendingKey,
  promotePendingKey,
  importKeyFromFragment,
  unwrapVaultKeyWithCode,
  getPairKey,
  generateInviteSecret,
  encodeCrockfordBase32,
  decodeCrockfordBase32,
  encodeInvite,
  parseInvite,
  joinProof,
  joinVerifier,
  wrapVaultKeyV3,
  unwrapVaultKeyV3,
} from "@/lib/crypto/e2ee";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import {
  authPagePath,
  clearPendingPartnerInvite,
  normalizePartnerInviteCode,
  partnerInvitePath,
  readPendingPartnerInvite,
} from "@/lib/partner-invite";
import { trackActivationEvent } from "@/lib/analytics";
import { PairfectWordmark } from "@/components/ui/pairfect-wordmark";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import connection from "@/components/ui/connection.module.css";
import { PartnerInviteShare } from "@/components/partner-invite-share";

function generateSecureInviteCode(length = 6): string {
  const charset = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const randomValues = new Uint8Array(length);
  if (typeof window !== "undefined" && window.crypto) {
    window.crypto.getRandomValues(randomValues);
  } else {
    for (let i = 0; i < length; i++) {
      randomValues[i] = Math.floor(Math.random() * 256);
    }
  }

  let code = "";
  for (let i = 0; i < length; i++) {
    code += charset[randomValues[i] % charset.length];
  }
  return code;
}

const INVITE_SECRET_TTL_MS = 48 * 60 * 60 * 1000; // 48 hours

function saveStoredInviteSecret(pairId: string, secretB32: string): void {
  if (typeof window === "undefined") return;
  try {
    const payload = JSON.stringify({
      secret: secretB32,
      expiresAt: Date.now() + INVITE_SECRET_TTL_MS,
    });
    localStorage.setItem(`pairfect_invite_secret_${pairId}`, payload);
  } catch {}
}

function getStoredInviteSecret(pairId: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`pairfect_invite_secret_${pairId}`);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && parsed.secret) {
        if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
          localStorage.removeItem(`pairfect_invite_secret_${pairId}`);
          return null;
        }
        return parsed.secret;
      }
    } catch {
      return raw;
    }
    return raw;
  } catch {
    return null;
  }
}

function clearStoredInviteSecret(pairId: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(`pairfect_invite_secret_${pairId}`);
  } catch {}
}

function pruneExpiredInviteSecrets(): void {
  if (typeof window === "undefined") return;
  try {
    const now = Date.now();
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("pairfect_invite_secret_")) {
        try {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.expiresAt && now > parsed.expiresAt) {
              localStorage.removeItem(key);
            }
          }
        } catch {}
      }
    }
  } catch {}
}

export default function OnboardingPage() {
  const { user, profile, pair, pairingStatus, signOut, refreshSession, loading: authLoading } = useAuth();
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      if (p.get("mode") === "restore" || p.get("restore") === "true") return 3;
    }
    return 1;
  });
  const [mode, setMode] = useState<"choice" | "create" | "join" | "restore">(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      if (p.get("mode") === "restore" || p.get("restore") === "true") return "restore";
    }
    return "choice";
  });
  const [inviteCode, setInviteCode] = useState("");
  const [inputCode, setInputCode] = useState("");
  const [tempDisplayName, setTempDisplayName] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [copiedFullInvite, setCopiedFullInvite] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inviteLinkCode, setInviteLinkCode] = useState<string | null>(null);
  const [inviteRead, setInviteRead] = useState(false);
  const [welcome, setWelcome] = useState(false);
  const [invalidInvite, setInvalidInvite] = useState(false);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const shareLinkRef = useRef<HTMLInputElement>(null);
  const inviteStringRef = useRef<HTMLTextAreaElement>(null);
  const invalidTitleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (invalidInvite) invalidTitleRef.current?.focus();
  }, [invalidInvite]);

  // E2EE states
  const [secretInviteLink, setSecretInviteLink] = useState("");
  const [fullInviteString, setFullInviteString] = useState("");
  const [detectedFragmentKey, setDetectedFragmentKey] = useState<CryptoKey | null>(null);
  const [detectedSecretBytes, setDetectedSecretBytes] = useState<Uint8Array | null>(null);
  const [recoveryPhrase, setRecoveryPhrase] = useState("");
  const [copiedPhrase, setCopiedPhrase] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [regenerateSuccess, setRegenerateSuccess] = useState(false);

  // Recovery phrase verification gate states
  const [phraseVerified, setPhraseVerified] = useState(false);
  const [verifyPositions, setVerifyPositions] = useState<[number, number]>([3, 8]);
  const [verifyInput1, setVerifyInput1] = useState("");
  const [verifyInput2, setVerifyInput2] = useState("");
  const [verifyError, setVerifyError] = useState<string | null>(null);

  // Restore flow states
  const [restorePhraseInput, setRestorePhraseInput] = useState("");
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreSuccess, setRestoreSuccess] = useState(false);

  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    pruneExpiredInviteSecrets();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = normalizePartnerInviteCode(params.get("code"));
    if (params.get("welcome") === "1") setWelcome(true);
    if (!code) {
      setInviteRead(true);
      return;
    }

    setInviteLinkCode(code);
    setInputCode(code);
    setMode("join");
    const { secret, legacyKey } = readPendingPartnerInvite(code);
    if (secret) setDetectedSecretBytes(decodeCrockfordBase32(secret));

    if (secret || legacyKey) trackActivationEvent("partner_invite_opened", code);

    if (legacyKey && !secret) {
      void importKeyFromFragment(legacyKey)
        .then(setDetectedFragmentKey)
        .catch(() => setError("This older invite could not be read. Ask your partner for a fresh link."))
        .finally(() => setInviteRead(true));
    } else {
      setInviteRead(true);
    }
  }, []);

  useEffect(() => {
    if (inviteRead && inviteLinkCode && user && profile?.display_name) setCurrentStep(3);
  }, [inviteRead, inviteLinkCode, user, profile?.display_name]);

  useEffect(() => {
    if (welcome && pair?.status === "active") setCurrentStep(4);
  }, [welcome, pair?.status]);

  // Sync display name input with profile
  useEffect(() => {
    if (profile?.display_name && !tempDisplayName) {
      setTempDisplayName(profile.display_name);
    }
  }, [profile, tempDisplayName]);

  // If user A is waiting for user B, set up subscription & polling fallback
  useEffect(() => {
    if (recoveryPhrase && !phraseVerified) return;
    if (inviteRead && pair?.status === "pending" && pair.user_a_id === user?.id
      && (!inviteLinkCode || inviteLinkCode === pair.invite_code)) {
      window.history.replaceState(window.history.state, "", "/onboarding?welcome=1");
      setWelcome(true);
      setMode("create");
      setCurrentStep(3);
      setPhraseVerified(true);
      setInviteCode(pair.invite_code);

      try {
        const storedSecretB32 = getStoredInviteSecret(pair.id);
        if (storedSecretB32) {
          const secretBytes = decodeCrockfordBase32(storedSecretB32);
          const formattedInvite = encodeInvite(pair.invite_code, secretBytes);
          setFullInviteString(formattedInvite);
          const origin = typeof window !== "undefined" ? window.location.origin : "https://pairfect.site";
          setSecretInviteLink(`${origin}/onboarding?code=${pair.invite_code}#s=${storedSecretB32}`);
        }
      } catch {}

      getPairKey(pair.id)
        .then(async (existingKey) => {
          let key = existingKey;
          if (!key) {
            key = await generateCoupleKey();
            await savePairKey(pair.id, key);
            await savePendingKey(pair.invite_code, key);
          }
          const storedSecretB32 = getStoredInviteSecret(pair.id);
          if (storedSecretB32) {
            try {
              const secretBytes = decodeCrockfordBase32(storedSecretB32);
              const envelopeStr = await wrapVaultKeyV3(key, secretBytes, pair.id);
              await fetch("/api/vault/envelope", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ pairId: pair.id, envelope: envelopeStr, type: "transport" }),
              });
              const origin = typeof window !== "undefined" ? window.location.origin : "https://pairfect.site";
              setSecretInviteLink(`${origin}/onboarding?code=${pair.invite_code}#s=${storedSecretB32}`);
            } catch {
              console.warn("[E2EE] Transport envelope refresh warning");
            }
          }
        })
        .catch(() => console.warn("Failed to load pair key"));

      let connected = false;
      const finish = () => {
        if (connected) return;
        connected = true;
        clearStoredInviteSecret(pair.id);
        void refreshSession(false);
      };

      const channel = supabase
        .channel(`onboarding-pair-${pair.id}`)
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "pairs", filter: `id=eq.${pair.id}` },
          (payload: { new: { status?: string } }) => { if (payload.new.status === "active") finish(); },
        )
        .subscribe();

      const interval = setInterval(async () => {
        if (connected) return;
        const { data } = await supabase.from("pairs").select("status").eq("id", pair.id).single();
        if (data?.status === "active") finish();
      }, 2000);

      return () => {
        supabase.removeChannel(channel);
        clearInterval(interval);
      };
    }
  }, [inviteRead, inviteLinkCode, pair, user, supabase, refreshSession, recoveryPhrase, phraseVerified]);

  const handleNameNext = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempDisplayName.trim()) return;

    if (user && tempDisplayName.trim() !== profile?.display_name) {
      setLoading(true);
      setError(null);
      try {
        const { error: updateErr } = await supabase
          .from("users")
          .update({ display_name: tempDisplayName.trim() })
          .eq("id", user.id);

        if (updateErr) throw updateErr;
        await refreshSession();
      } catch (err: any) {
        console.error(err);
        setError(err.message || "Failed to update display name.");
        setLoading(false);
        return;
      } finally {
        setLoading(false);
      }
    }

    if (inputCode || inviteLinkCode) {
      setMode("join");
      setCurrentStep(3);
    } else {
      setCurrentStep(2);
    }
  };

  const handleCreatePair = async () => {
    setLoading(true);
    setError(null);
    try {
      let code = "";
      let createdPair: any = null;
      let lastError: any = null;

      const coupleKey = await generateCoupleKey();
      const secret = generateInviteSecret();
      const proof = await joinProof(secret, null);
      const verifier = await joinVerifier(proof);

      for (let attempt = 0; attempt < 3 && !createdPair; attempt++) {
        code = generateSecureInviteCode(6);

        const { data: pairData, error: insertError } = await supabase
          .from("pairs")
          .insert({
            user_a_id: user!.id,
            invite_code: code,
            status: "pending",
            invite_verifier: verifier,
          })
          .select()
          .single();

        if (!insertError && pairData) {
          createdPair = pairData;
          break;
        }
        lastError = insertError;
      }

      if (!createdPair) {
        throw lastError || new Error("Failed to create pair invite code. Please try again.");
      }

      await savePairKey(createdPair.id, coupleKey);
      await savePendingKey(code, coupleKey);

      // Save secret locally with 48h TTL so Alice can regenerate or re-display while pending/unacked
      saveStoredInviteSecret(createdPair.id, encodeCrockfordBase32(secret));

      // Upload v3 transport envelope (HKDF-derived AES-GCM with AAD context)
      try {
        const envelopeV3 = await wrapVaultKeyV3(coupleKey, secret, createdPair.id);
        await fetch("/api/vault/envelope", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pairId: createdPair.id, envelope: envelopeV3, type: "transport" }),
        });
      } catch (envErr) {
        console.warn("[E2EE] Envelope persist warning:", envErr);
      }

      // Generate 12-word recovery phrase for permanent multi-device vault backup
      // The recovery phrase is held in memory for user display and never persisted to local storage
      try {
        const phrase = await generateRecoveryPhrase();
        setRecoveryPhrase(phrase);
        const recoveryEnvelopeStr = await wrapVaultKeyWithPhrase(coupleKey, phrase, createdPair.id);
        await fetch("/api/vault/envelope", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pairId: createdPair.id, envelope: recoveryEnvelopeStr, type: "recovery" }),
        });

        // Pick 2 random distinct word positions between 1 and 12 for the re-entry confirmation gate
        const p1 = Math.floor(Math.random() * 6) + 1; // 1 to 6
        const p2 = Math.floor(Math.random() * 6) + 7; // 7 to 12
        setVerifyPositions([p1, p2]);
        setPhraseVerified(false);
        setVerifyInput1("");
        setVerifyInput2("");
        setVerifyError(null);
      } catch (phraseErr) {
        console.warn("[Onboarding] Recovery phrase setup warning:", phraseErr);
      }

      const formattedInvite = encodeInvite(code, secret);
      setFullInviteString(formattedInvite);

      const origin = typeof window !== "undefined" ? window.location.origin : "https://pairfect.site";
      const fullSecretLink = `${origin}/onboarding?code=${code}#s=${encodeCrockfordBase32(secret)}`;
      setSecretInviteLink(fullSecretLink);

      setInviteCode(code);
      setMode("create");
      setCurrentStep(3);
      await refreshSession();
    } catch (err: any) {
      setError(err?.message || "Failed to create pair invite code.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerateInvite = async () => {
    const pairId = pair?.id;
    if (!pairId) return;
    setRegenerating(true);
    setError(null);
    setCopiedLink(false);
    setCopiedFullInvite(false);
    setCopyNotice(null);
    try {
      const coupleKey = await getPairKey(pairId);
      if (!coupleKey) {
        throw new Error("Local encryption key not found. Please reload.");
      }
      const newSecret = generateInviteSecret();
      const newProof = await joinProof(newSecret, null);
      const newVerifier = await joinVerifier(newProof);
      const newEnvelope = await wrapVaultKeyV3(coupleKey, newSecret, pairId);

      const res = await fetch("/api/auth/regenerate-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pairId,
          verifier: newVerifier,
          envelope: newEnvelope,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to regenerate invite.");
      }

      const newCode = data.code;
      setInviteCode(newCode);

      saveStoredInviteSecret(pairId, encodeCrockfordBase32(newSecret));

      const formattedInvite = encodeInvite(newCode, newSecret);
      setFullInviteString(formattedInvite);

      const origin = typeof window !== "undefined" ? window.location.origin : "https://pairfect.site";
      const fullSecretLink = `${origin}/onboarding?code=${newCode}#s=${encodeCrockfordBase32(newSecret)}`;
      setSecretInviteLink(fullSecretLink);

      setRegenerateSuccess(true);
      setTimeout(() => setRegenerateSuccess(false), 3000);
    } catch (err: any) {
      console.error("[Onboarding] Regenerate error:", err);
      setError(err.message || "Failed to regenerate invite.");
    } finally {
      setRegenerating(false);
    }
  };

  const handleJoinPair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      // Parse the input to extract code and secret if pasted as full string or link
      const parsed = parseInvite(inputCode);
      const cleanedCode = (parsed.code || inputCode).trim().toUpperCase();
      const linkMatchesInput = cleanedCode === inviteLinkCode;
      const effectiveSecret = parsed.secret || (linkMatchesInput ? detectedSecretBytes : null);
      const legacyKey = linkMatchesInput && !effectiveSecret ? detectedFragmentKey : null;

      if (cleanedCode === "PAIRFECT2026") {
        setError("PAIRFECT2026 was the early access beta code. Please enter the invite code or link from your partner's screen.");
        setLoading(false);
        return;
      }

      if (!effectiveSecret && !legacyKey) {
        // If partner provided no secret and no legacy fragment key, prompt them without calling server
        setError("Please ask your partner to send the full invite string or invite link. The invite includes an encryption secret needed to access your couple vault.");
        setLoading(false);
        return;
      }

      let proof: string | null = null;
      if (effectiveSecret) {
        proof = await joinProof(effectiveSecret);
      }

      const res = await fetch("/api/auth/join-pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: cleanedCode, proof }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        if (data.error === "invalid_or_expired_invite") {
          setInvalidInvite(true);
          setError(null);
          clearPendingPartnerInvite();
          setDetectedSecretBytes(null);
          setDetectedFragmentKey(null);
        } else {
          setError(data.error || "Could not join your partner’s space. Try again.");
        }
        return;
      }

      const pairId = data.pairId;
      if (legacyKey) {
        await savePairKey(pairId, legacyKey);
      } else if (data.vaultEnvelope && effectiveSecret) {
        try {
          const envObj = typeof data.vaultEnvelope === "string" ? JSON.parse(data.vaultEnvelope) : data.vaultEnvelope;
          let unwrappedKey: CryptoKey;
          if (envObj.v === 3) {
            unwrappedKey = await unwrapVaultKeyV3(data.vaultEnvelope, effectiveSecret, pairId);
          } else {
            unwrappedKey = await unwrapVaultKeyWithCode(data.vaultEnvelope, cleanedCode, pairId);
          }
          await savePairKey(pairId, unwrappedKey);
          setDetectedSecretBytes(null);

          // Confirm key unwrap to server to purge temporary transport envelope
          try {
            await fetch("/api/vault/envelope/ack-join", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ pairId }),
            });
          } catch (ackErr) {
            console.warn("[Onboarding] Ack join warning:", ackErr);
          }
        } catch (unwrapErr) {
          console.warn("[E2EE] Auto-unwrap error:", unwrapErr);
          setError("That invite does not match the room encryption secret. Please ask your partner to resend the invite.");
          setLoading(false);
          return;
        }
      } else {
        const hasKey = await getPairKey(pairId) || await promotePendingKey(cleanedCode, pairId);
        if (!hasKey) {
          throw new Error("Your account is connected, but this device is still missing the vault key. Try the invite again or restore your shared space.");
        }
      }

      clearPendingPartnerInvite();
      setDetectedSecretBytes(null);
      setDetectedFragmentKey(null);
      window.history.replaceState(window.history.state, "", "/onboarding?welcome=1");
      setWelcome(true);
      if (data.newlyActivated) {
        trackActivationEvent("partner_pair_completed");
      }
      await refreshSession(false);
      setCurrentStep(4);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Could not find a pending pair with that code.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPhraseGate = (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError(null);
    if (!recoveryPhrase) {
      setVerifyError("No recovery phrase found. Please re-create your space.");
      return;
    }
    const words = recoveryPhrase.trim().toLowerCase().split(/\s+/);
    const target1 = words[verifyPositions[0] - 1];
    const target2 = words[verifyPositions[1] - 1];

    const val1 = verifyInput1.trim().toLowerCase();
    const val2 = verifyInput2.trim().toLowerCase();

    if (!val1 || !val2) {
      setVerifyError("Please enter both words to continue.");
      return;
    }

    if (val1 !== target1) {
      setVerifyError(`Word #${verifyPositions[0]} does not match. Please verify the word from your phrase above.`);
      return;
    }
    if (val2 !== target2) {
      setVerifyError(`Word #${verifyPositions[1]} does not match. Please verify the word from your phrase above.`);
      return;
    }

    setPhraseVerified(true);
  };

  const handleRestoreLovespace = async (e: React.FormEvent) => {
    e.preventDefault();
    setRestoreError(null);
    setRestoreSuccess(false);

    const trimmed = restorePhraseInput.trim().toLowerCase();
    const validation = await validateRecoveryPhrase(trimmed);
    if (!validation.valid) {
      setRestoreError(validation.error || "Please enter a valid 12-word recovery phrase.");
      return;
    }

    setRestoreLoading(true);
    try {
      // Find pair for current user
      let targetPairId = pair?.id;
      if (!targetPairId && user) {
        const { data: userPairs } = await supabase
          .from("pairs")
          .select("id, status")
          .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
          .order("created_at", { ascending: false })
          .limit(1);
        if (userPairs && userPairs.length > 0) {
          targetPairId = userPairs[0].id;
        }
      }

      if (!targetPairId) {
        setRestoreError("No existing lovespace found for this account. Please create a space or join first.");
        setRestoreLoading(false);
        return;
      }

      // Fetch recovery envelope from server
      const envRes = await fetch(`/api/vault/envelope?pairId=${encodeURIComponent(targetPairId)}&type=recovery`);
      const envData = await envRes.json();

      if (!envData.success || !envData.envelope) {
        setRestoreError("No recovery backup found on the server. If this space used device-only mode, restore must be done from your partner's active device.");
        setRestoreLoading(false);
        return;
      }

      const recoveredKey = await unwrapVaultKeyWithPhrase(envData.envelope, trimmed, targetPairId);
      await savePairKey(targetPairId, recoveredKey);

      setRestoreSuccess(true);
      await refreshSession(true);
      setTimeout(() => {
        router.push("/dashboard");
      }, 1000);
    } catch (err: any) {
      setRestoreError(err?.message || "Failed to unwrap couple vault key with that recovery phrase. Please check word spelling and order.");
    } finally {
      setRestoreLoading(false);
    }
  };

  const handleShareInviteLink = async () => {
    if (!secretInviteLink) return;
    const shareData = {
      title: "Join me on Pairfect",
      text: `Join my private couple space on Pairfect! Open this link to connect:`,
      url: secretInviteLink,
    };

    if (typeof navigator !== "undefined" && navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err: any) {
        if (err.name !== "AbortError") {
          console.warn("Share sheet aborted, falling back to clipboard:", err);
        } else {
          return;
        }
      }
    }

    await copySecretLink();
  };


  const copySecretLink = async () => {
    if (!secretInviteLink) return;
    setCopyNotice(null);
    try {
      await navigator.clipboard.writeText(secretInviteLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      shareLinkRef.current?.focus();
      shareLinkRef.current?.select();
      setCopyNotice("Copy the selected link and send it to your partner.");
    }
  };

  const copyFullInvite = async () => {
    try {
      await navigator.clipboard.writeText(fullInviteString);
      setCopiedFullInvite(true);
      setTimeout(() => setCopiedFullInvite(false), 2000);
    } catch {
      inviteStringRef.current?.focus();
      inviteStringRef.current?.select();
      setCopyNotice("Copy the selected invite and send it to your partner.");
    }
  };

  const useFreshInvite = () => {
    setInvalidInvite(false);
    setError(null);
    setInviteLinkCode(null);
    setInputCode("");
    setMode("join");
    setCurrentStep(3);
    window.history.replaceState(window.history.state, "", "/onboarding");
  };

  const executeCancelPendingPair = async () => {
    if (pair && pair.status === "pending" && pair.user_a_id === user?.id) {
      setLoading(true);
      try {
        clearStoredInviteSecret(pair.id);
        const { error: delErr } = await supabase.from("pairs").delete().eq("id", pair.id);
        if (delErr) throw delErr;
        await refreshSession(false);
      } catch (e) {
        console.warn("Cancel pending pair error:", e);
        setError("Could not cancel the pending invite right now.");
        setLoading(false);
        return;
      } finally {
        setLoading(false);
      }
    }
    setConfirmCancelOpen(false);
    setRecoveryPhrase("");
    setPhraseVerified(false);
    setWelcome(false);
    setInviteLinkCode(null);
    window.history.replaceState(window.history.state, "", "/onboarding");
    setMode("choice");
    setCurrentStep(2);
  };

  const handleCancelPendingPair = async () => {
    if (pair && pair.status === "pending" && pair.user_a_id === user?.id) {
      setConfirmCancelOpen(true);
      return;
    }
    void executeCancelPendingPair();
  };

  if (!inviteRead || authLoading || (Boolean(user) && pairingStatus === "loading")) {
    return (
      <div className="min-h-dvh grid place-items-center bg-[#FFF9F6] text-sm font-sans text-[#6B4E5D]" role="status">
        {inviteLinkCode ? "Opening your invitation…" : "Preparing your space…"}
      </div>
    );
  }

  if (inviteLinkCode && (!user || (pair?.status === "active" && pair.invite_code !== inviteLinkCode))) {
    const destination = partnerInvitePath(inviteLinkCode);
    return (
      <main id="main-content" tabIndex={-1} className={`${connection.page} min-h-dvh grid place-items-center px-4 py-8`}>
        <section className="w-full max-w-md text-center">
          <div className="mb-7"><PairfectWordmark /></div>
          <div className={connection.card}>
          <CoupleBeansMascot className="mx-auto mb-5 h-20 w-28" />
          <p className={`${connection.eyebrow} mb-3`}>A little space for two</p>
          <h1 className={connection.title}>
            {user ? "You already have a shared space" : "Your partner invited you"}
          </h1>
          {user ? (
            <Link href="/dashboard" className={`${connection.primary} mt-5`}>
              Open your shared space
            </Link>
          ) : (
            <>
              <p className={`${connection.description} my-4`}>
                {detectedSecretBytes || detectedFragmentKey
                  ? "Create an account or sign in. We’ll bring you back to this invitation."
                  : "Open your partner’s full invite link to unlock their space. You can also paste the full invite after signing in."}
              </p>
              <Link href={authPagePath("/signup", destination)} className={`${connection.primary} w-full`}>
                Create an account
              </Link>
              <Link href={authPagePath("/login", destination)} className={`${connection.secondary} mt-3 w-full`}>
                Sign in
              </Link>
            </>
          )}
          </div>
        </section>
      </main>
    );
  }

  const formattedCode = inviteCode ? inviteCode.split("").join(" ") : "· · · · · ·";

  return (
    <div className={`${connection.page} min-h-dvh flex flex-col justify-between py-6 px-4 selection:bg-rose-100 selection:text-rose-900`}>
      {/* Top Navigation & Step Indicator */}
      <header className="w-full max-w-xl mx-auto flex items-center justify-between pb-6">
        <PairfectWordmark />

        {/* Step dots */}
        {inviteLinkCode && currentStep !== 4 ? <span className="text-xs text-[#735761]">Invitation</span> : <div className="flex items-center gap-1.5" aria-label={`Step ${currentStep} of 4`}>
          {[1, 2, 3, 4].map((stepNum) => (
            <span
              key={stepNum}
              className={`h-2 rounded-full transition-all duration-300 ${
                currentStep === stepNum
                  ? "w-6 bg-stone-900"
                  : currentStep > stepNum
                  ? "w-2 bg-stone-400"
                  : "w-2 bg-stone-200"
              }`}
            />
          ))}
        </div>}

        <div className="flex items-center gap-1.5">
          {pair?.status === "pending" && (
            <Link
              href="/profile"
              className="hidden sm:inline-flex min-h-11 items-center text-xs font-medium text-[#735761] hover:text-[#8E2945] px-3 rounded-lg hover:bg-[#F9ECEE] transition-colors"
            >
              Profile
            </Link>
          )}
          <button
            type="button"
            onClick={signOut}
            className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-[#735761] hover:text-[#8E2945] px-3 rounded-lg hover:bg-[#F9ECEE] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      {/* Main Form Container */}
      <main id="main-content" tabIndex={-1} className="w-full max-w-md mx-auto my-auto py-4">
        {error && (
          <div role="alert" className="mb-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium leading-relaxed">
            {error}
          </div>
        )}

        {/* STEP 1: What's your name? */}
        {currentStep === 1 && mode !== "restore" && (
          <div className={connection.card}>
            {/* Washi tape badge */}
            <div className="absolute -top-3.5 left-8 -rotate-1 shadow-xs">
              <span className="bg-rose-500 text-white font-mono uppercase text-[11px] font-black tracking-wider px-3.5 py-1 rounded-sm border border-stone-800">
                HELLO, MY NAME IS
              </span>
            </div>

            <div className="mt-4 mb-6">
              <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-stone-900 tracking-tight">
                What&apos;s your name?
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-stone-600 font-sans leading-relaxed">
                Enter your nickname or first name so your partner knows who you are in your private room.
              </p>
            </div>

            <form onSubmit={handleNameNext} className="space-y-5">
              <div>
                <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-stone-500 mb-2">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={tempDisplayName}
                  onChange={(e) => {
                    setTempDisplayName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. Alex, Maya, Bun"
                  className="w-full px-4 py-3.5 text-base border-2 border-stone-800 rounded-2xl bg-[#FFFBF8] text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-rose-400 shadow-inner"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !tempDisplayName.trim()}
                className="w-full bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-white py-3.5 px-6 rounded-full font-heading font-bold text-sm tracking-wide shadow-[2px_2px_0px_0px_rgba(0,0,0,0.8)] active:translate-x-[1px] active:translate-y-[1px] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                <span>Next</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* STEP 2: Choose Your Path */}
        {currentStep === 2 && (
          <div className={connection.card}>
            <div className="mb-6">
              <p className="text-xs font-sans font-semibold text-[#E8527D] mb-1.5">
                Step 2 of 4
              </p>
              <h2 className="font-heading font-extrabold text-2xl sm:text-3xl text-stone-900 tracking-tight">
                Connect with your partner
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-stone-600 font-sans leading-relaxed">
                Pairfect is built for exactly two people. Choose how you want to begin:
              </p>
            </div>

            <div className="space-y-4">
              <button
                type="button"
                onClick={handleCreatePair}
                disabled={loading}
                className="w-full text-left p-4 sm:p-5 rounded-2xl border-2 border-stone-800 bg-[#FFFDFB] hover:bg-rose-50/40 hover:border-rose-500 group transition-all cursor-pointer shadow-[2px_2px_0px_0px_rgba(28,25,23,0.8)] active:translate-x-[1px] active:translate-y-[1px]"
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-stone-900 font-heading font-bold text-base">
                      <span>Create our space</span>
                    </div>
                    <p className="text-xs text-stone-600 leading-relaxed">
                      Generate a private room code and magic invite link to send to your partner.
                    </p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-stone-400 group-hover:text-rose-500 group-hover:translate-x-0.5 transition-all flex-shrink-0 mt-0.5 ml-2" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode("join");
                  setCurrentStep(3);
                }}
                disabled={loading}
                className="w-full text-left p-4 sm:p-5 rounded-2xl border-2 border-stone-800 bg-[#FFFDFB] hover:bg-stone-50 group transition-all cursor-pointer shadow-[2px_2px_0px_0px_rgba(28,25,23,0.8)] active:translate-x-[1px] active:translate-y-[1px]"
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-stone-900 font-heading font-bold text-base">
                      <span>Join with partner&apos;s code</span>
                      <Heart className="w-4 h-4 text-rose-500 fill-rose-500/20" />
                    </div>
                    <p className="text-xs text-stone-600 leading-relaxed">
                      Your partner already created a room and sent you a 6-character code.
                    </p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-stone-400 group-hover:text-stone-800 group-hover:translate-x-0.5 transition-all flex-shrink-0 mt-0.5 ml-2" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode("restore");
                  setCurrentStep(3);
                  setError(null);
                  setRestoreError(null);
                }}
                disabled={loading}
                className="w-full text-left p-4 sm:p-5 rounded-2xl border-2 border-stone-800 bg-[#FFFDFB] hover:bg-stone-50 group transition-all cursor-pointer shadow-[2px_2px_0px_0px_rgba(28,25,23,0.8)] active:translate-x-[1px] active:translate-y-[1px]"
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-stone-900 font-heading font-bold text-base">
                      <span>Restore with recovery phrase</span>
                      <Key className="w-4 h-4 text-amber-600" />
                    </div>
                    <p className="text-xs text-stone-600 leading-relaxed">
                      Have a 12-word recovery phrase? Enter it to unlock your encrypted lovespace on this device.
                    </p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-stone-400 group-hover:text-stone-800 group-hover:translate-x-0.5 transition-all flex-shrink-0 mt-0.5 ml-2" />
                </div>
              </button>
            </div>

            <div className="mt-6 pt-4 border-t border-stone-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="text-xs font-mono text-stone-500 hover:text-stone-900 inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <span className="text-[11px] font-mono text-stone-400">Client-Side Encrypted Couple Vault</span>
            </div>
          </div>
        )}

        {/* STEP 3A: Save Recovery Phrase Gate (if not yet confirmed) */}
        {currentStep === 3 && mode === "create" && !phraseVerified && recoveryPhrase && (
          <div className="bg-white border-2 border-stone-800 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(28,25,23,0.9)] relative text-center">
            <p className="mb-3 inline-flex items-center gap-1.5 text-xs font-sans font-semibold text-amber-800">
              <Key className="w-3.5 h-3.5 text-amber-600" />
              <span>Step 1 of 2 · Save your recovery phrase</span>
            </p>

            <h2 className="font-heading font-extrabold text-2xl sm:text-3xl text-stone-900 tracking-tight">
              Keep your couple vault safe
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-stone-600 font-sans leading-relaxed">
              These 12 words are the only way to recover your encrypted space and memories if you switch devices. Pairfect cannot recover them for you.
            </p>

            {/* 12-Word Recovery Phrase Grid */}
            <div className="text-left bg-[#FFFBF8] border border-stone-200 rounded-2xl p-4 my-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-700">
                  Your 12-Word Recovery Phrase
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(recoveryPhrase).catch(() => {});
                    setCopiedPhrase(true);
                    setTimeout(() => setCopiedPhrase(false), 2000);
                  }}
                  className="text-[11px] font-mono text-stone-600 hover:text-stone-900 inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedPhrase ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700 font-bold">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy words</span>
                    </>
                  )}
                </button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 pt-1">
                {recoveryPhrase.split(" ").map((w, idx) => (
                  <div
                    key={idx}
                    className="px-1.5 sm:px-2 py-1.5 rounded-lg bg-white border border-stone-200 font-mono text-[11px] sm:text-xs text-stone-800 flex items-center gap-1 min-w-0 overflow-hidden"
                  >
                    <span className="text-stone-400 select-none text-[10px] shrink-0">{idx + 1}.</span>
                    <span className="font-semibold truncate">{w}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Confirmation Gate Form */}
            <form onSubmit={handleVerifyPhraseGate} className="space-y-4 text-left">
              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-3">
                <div className="text-xs font-mono font-bold text-stone-700 uppercase tracking-wider">
                  Verification Gate: Confirm You Saved It
                </div>
                <p className="text-xs text-stone-600 leading-relaxed font-sans">
                  To ensure you never lose access to your vault, enter the words for positions #{verifyPositions[0]} and #{verifyPositions[1]} from above:
                </p>

                {verifyError && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                    {verifyError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-stone-500 mb-1">
                      Word #{verifyPositions[0]}
                    </label>
                    <input
                      type="text"
                      required
                      value={verifyInput1}
                      onChange={(e) => {
                        setVerifyInput1(e.target.value);
                        if (verifyError) setVerifyError(null);
                      }}
                      placeholder={`Word #${verifyPositions[0]}`}
                      className="w-full px-3 py-2 text-base sm:text-sm border-2 border-stone-800 rounded-xl bg-white text-stone-900 font-mono focus:outline-none focus:ring-2 focus:ring-rose-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-stone-500 mb-1">
                      Word #{verifyPositions[1]}
                    </label>
                    <input
                      type="text"
                      required
                      value={verifyInput2}
                      onChange={(e) => {
                        setVerifyInput2(e.target.value);
                        if (verifyError) setVerifyError(null);
                      }}
                      placeholder={`Word #${verifyPositions[1]}`}
                      className="w-full px-3 py-2 text-base sm:text-sm border-2 border-stone-800 rounded-xl bg-white text-stone-900 font-mono focus:outline-none focus:ring-2 focus:ring-rose-400"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-stone-900 hover:bg-stone-800 text-white py-3.5 px-6 rounded-full font-heading font-bold text-sm tracking-wide shadow-[2px_2px_0px_0px_rgba(0,0,0,0.8)] active:translate-x-[1px] active:translate-y-[1px] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Verify and view invite code</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-4 pt-3 border-t border-stone-200 flex items-center justify-between">
              <button
                type="button"
                onClick={handleCancelPendingPair}
                className="text-xs font-mono text-stone-500 hover:text-stone-900 inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
              <span className="text-[11px] font-mono text-stone-400">Zero Cloud Persistence</span>
            </div>
          </div>
        )}

        {/* The host waits here while their partner accepts the invitation. */}
        {currentStep === 3 && mode === "create" && (phraseVerified || !recoveryPhrase) && (
          <PartnerInviteShare
            link={secretInviteLink}
            code={formattedCode}
            invite={fullInviteString}
            copied={copiedLink}
            copiedInvite={copiedFullInvite}
            notice={copyNotice}
            regenerating={regenerating}
            regenerated={regenerateSuccess}
            loading={loading}
            linkRef={shareLinkRef}
            inviteRef={inviteStringRef}
            onShare={handleShareInviteLink}
            onCopy={copySecretLink}
            onCopyInvite={copyFullInvite}
            onRegenerate={handleRegenerateInvite}
            onCancel={handleCancelPendingPair}
          />
        )}

        {/* STEP 3B: Join with Code */}
        {currentStep === 3 && mode === "join" && invalidInvite && (
          <section className={connection.card} aria-labelledby="unavailable-invite-title">
            <p className={`${connection.eyebrow} mb-3`}>Let’s get you a fresh invitation</p>
            <h1 id="unavailable-invite-title" ref={invalidTitleRef} tabIndex={-1} className={connection.title}>This invitation is no longer available</h1>
            <p className={`${connection.description} mt-4`}>This invitation is invalid or has expired. Ask your partner for a fresh link.</p>
            <p className={`${connection.description} mt-3`}>They can choose “Replace invitation link” on their invite screen, then send you the new link.</p>
            <button type="button" onClick={useFreshInvite} className={`${connection.primary} mt-6 w-full`}>Paste a new invitation</button>
            <Link href="/onboarding?mode=restore" className="mt-3 inline-flex min-h-11 items-center rounded-lg text-sm text-[#735761] underline underline-offset-4">Restore a shared space</Link>
          </section>
        )}
        {currentStep === 3 && mode === "join" && !invalidInvite && (
          <div className={connection.card}>
            <div className="mb-6">
              <p className={`${connection.eyebrow} mb-3`}>Your invitation</p>
              <h1 className={connection.title}>
                {inviteLinkCode ? "Join your partner’s space" : "Enter your partner’s invite"}
              </h1>
              <p className={`${connection.description} mt-3`}>
                {detectedSecretBytes || detectedFragmentKey
                  ? "Accept this invitation to connect your accounts and open a space for the two of you."
                  : "Paste the full invite or reopen your partner’s original link in this tab."}
              </p>
            </div>

            <form onSubmit={handleJoinPair} className="space-y-5">
              {!(inviteLinkCode && (detectedSecretBytes || detectedFragmentKey)) && (
              <div>
                <label htmlFor="partner-invite-input" className="sr-only">Full partner invite</label>
                <input
                  id="partner-invite-input"
                  type="text"
                  required
                  maxLength={160}
                  autoFocus
                  placeholder="e.g. K7M2QX-8F3JD... or paste link"
                  value={inputCode}
                  onChange={(e) => {
                    setInputCode(e.target.value);
                    if (error) setError(null);
                  }}
                  className={connection.field}
                />
              </div>
              )}

              <button
                type="submit"
                disabled={loading || inputCode.trim().length < 6}
                className={`${connection.primary} w-full`}
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                <span>Accept invitation</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {inviteLinkCode ? (
                <button type="button" onClick={() => window.location.assign("/onboarding?mode=restore")} className="inline-flex min-h-11 items-center text-xs text-stone-600 underline underline-offset-4 cursor-pointer">
                  Restore a shared space
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => { setMode("choice"); setCurrentStep(2); }}
                  className="min-h-11 text-sm text-stone-600 underline underline-offset-4 cursor-pointer"
                >
                  Back
                </button>
              )}
            </form>
          </div>
        )}

        {/* STEP 3C: Restore with Recovery Phrase */}
        {currentStep === 3 && mode === "restore" && (
          <div className={connection.card}>
            <div className="mb-6">
              <p className="text-xs font-sans font-semibold text-amber-800 mb-1.5">
                Step 3 of 4 · Restore space
              </p>
              <h2 className="font-heading font-extrabold text-2xl sm:text-3xl text-stone-900 tracking-tight">
                Restore your couple vault
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-stone-600 font-sans leading-relaxed">
                Enter your 12-word recovery phrase to unwrap and restore your encrypted couple space on this device.
              </p>
            </div>

            <form onSubmit={handleRestoreLovespace} className="space-y-5">
              <div>
                <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-stone-500 mb-2">
                  12-Word Recovery Phrase
                </label>
                <textarea
                  required
                  rows={3}
                  autoFocus
                  placeholder="e.g. apple banana cherry daisy elderberry fig grape hazelnut iris jasmine kiwi lemon"
                  value={restorePhraseInput}
                  onChange={(e) => {
                    setRestorePhraseInput(e.target.value);
                    if (restoreError) setRestoreError(null);
                  }}
                  className="w-full font-mono text-base sm:text-sm p-3.5 border-2 border-stone-800 rounded-2xl bg-[#FFFDFB] text-stone-900 placeholder:text-stone-300 focus:outline-none focus:ring-2 focus:ring-rose-400 shadow-inner resize-none leading-relaxed"
                />
              </div>

              {restoreError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium leading-relaxed">
                  {restoreError}
                </div>
              )}

              {restoreSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>Vault unlocked successfully! Redirecting to your dashboard...</span>
                </div>
              )}

              <button
                type="submit"
                disabled={restoreLoading || !restorePhraseInput.trim()}
                className="w-full bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-white py-3.5 px-6 rounded-full font-heading font-bold text-sm tracking-wide shadow-[2px_2px_0px_0px_rgba(0,0,0,0.8)] active:translate-x-[1px] active:translate-y-[1px] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {restoreLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Key className="w-4 h-4" />}
                <span>Unlock Lovespace</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="pt-3 border-t border-stone-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setMode("choice");
                    setCurrentStep(2);
                  }}
                  className="text-xs font-mono text-stone-500 hover:text-stone-900 inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>

                <span className="text-[11px] font-mono text-stone-400">Client-Side Encrypted Couple Vault</span>
              </div>
            </form>
          </div>
        )}

        {currentStep === 4 && pair?.status === "active" && (
          <div className={`${connection.card} text-center`}>
            <CoupleBeansMascot className="w-32 h-24 mx-auto" />
            <h1 className={`${connection.title} mt-3`}>
              Your space is ready
            </h1>
            <p className="mt-2 mb-5 text-sm text-stone-600">
              Take a photo strip together.
            </p>
            <div className="space-y-2.5 text-left">
              {[
                { href: "/photo-booth?mode=solo", label: "Use one camera", description: "You’re together in person", Icon: Camera },
                { href: "/photo-booth?mode=duo", label: "Use two devices", description: "Share a booth link with your partner", Icon: Smartphone },
              ].map(({ href, label, description, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex min-h-16 items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50/60 px-3 py-2.5 text-stone-900 hover:border-rose-400 hover:bg-rose-100/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-rose-700">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-bold">{label}</span>
                    <span className="block text-xs text-stone-600">{description}</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-stone-600" aria-hidden="true" />
                </Link>
              ))}
            </div>
            <Link href="/dashboard" className="mt-2 inline-flex min-h-11 items-center justify-center text-sm text-stone-700 hover:underline">
              Open your shared space
            </Link>
          </div>
        )}
      </main>

      <ConfirmDialog
        open={confirmCancelOpen}
        title="Cancel this invite?"
        description="The invite link you created will stop working immediately. You can create a fresh one anytime."
        confirmLabel="Cancel invite"
        cancelLabel="Keep invite"
        destructive
        busy={loading}
        onConfirm={executeCancelPendingPair}
        onCancel={() => setConfirmCancelOpen(false)}
      />

      {/* Footer */}
      <footer className="w-full max-w-xl mx-auto text-center pt-4 text-[11px] font-mono text-stone-400">
        Pairfect &middot; A little space for two
      </footer>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AudioLines, Send, SquarePen, X } from "lucide-react";
import { useCouple } from "@/components/CoupleContext";
import { LayeredAvatar } from "@/components/LayeredAvatar";
import { mapExpressionToWardrobeId } from "@/lib/wardrobe";
import type { MascotExpression } from "@/types";

interface PetMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: { 0: { 0: { transcript: string } } } }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function PartnerAiPet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { profile, partnerWardrobe } = useCouple();

  // Opposite-partner rule: cowo logs in -> pet is cewe (her); cewe logs in -> pet is cowo (him)
  const petRole = profile.partnerRole;
  const petName = profile.partnerName;

  const [chatOpen, setChatOpen] = useState(false);
  const [expression, setExpression] = useState<MascotExpression>("01-happy");
  const [bubble, setBubble] = useState<string | null>(null);
  const [hopKey, setHopKey] = useState(0);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState<PetMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: `Hai ${profile.name}! Aku ${petName} mini di sini. Klik ✏️ buat chat atau 🎙️ buat ngobrol ya~`,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const constraintsRef = useRef<HTMLDivElement | null>(null);
  const didDragRef = useRef(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    if (chatOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, chatOpen]);

  function popBubble(text: string, durationMs = 2600) {
    setBubble(text);
    window.setTimeout(() => {
      setBubble((curr) => (curr === text ? null : curr));
    }, durationMs);
  }

  function handlePetTap() {
    // Ignore tap if user just finished dragging the pet
    if (didDragRef.current) return;
    // Clicking the pet opens/toggles chat without randomly altering its expression;
    // expression only follows real AI responses & voice/thinking states.
    setHopKey((k) => k + 1);
    setChatOpen((v) => !v);
  }

  async function sendToPet(text: string, speakReply = false) {
    const cleaned = text.trim();
    if (!cleaned || sending) return;

    const userMsg: PetMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: cleaned,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setSending(true);
    setExpression("08-surprised");

    try {
      const res = await fetch("/api/pet/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: cleaned,
          history: nextHistory.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        expression?: MascotExpression;
      };

      const replyText = data.reply || "Hehe aku dengerin kamu kok! 💗";
      const nextExp = data.expression || "02-love";
      setExpression(nextExp);
      setHopKey((k) => k + 1);

      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", content: replyText },
      ]);

      if (!chatOpen) {
        popBubble(replyText, 4000);
      }

      if (speakReply && typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(replyText);
          utter.lang = "id-ID";
          utter.rate = 1.04;
          window.speechSynthesis.speak(utter);
        } catch {
          // ignore speech synthesis errors
        }
      }
    } catch {
      setExpression("06-sad");
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content: "Koneksinya lagi putus sebentar, coba lagi ya 🥺",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleVoiceToggle() {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const SpeechRec =
      typeof window !== "undefined"
        ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
            (window as unknown as Record<string, unknown>)
              .webkitSpeechRecognition)
        : null;

    if (!SpeechRec) {
      setChatOpen(true);
      popBubble("Browser ini belum dukung mic, ketik aja ya!");
      return;
    }

    try {
      const rec = new (SpeechRec as new () => BrowserSpeechRecognition)();
      rec.lang = "id-ID";
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setChatOpen(true);
          sendToPet(transcript, true);
        }
      };
      rec.onerror = () => {
        setListening(false);
        popBubble("Suara belum kedengeran, coba lagi ya!");
      };
      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      setListening(true);
      setExpression("08-surprised");
      popBubble("Aku dengerin... ngomong aja 🎙️", 5000);
      rec.start();
    } catch {
      setListening(false);
      setChatOpen(true);
    }
  }

  if (!visible) return null;

  return (
    <>
      {/* Viewport drag boundary */}
      <div
        ref={constraintsRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-3 z-40 sm:inset-5"
      />

      <motion.div
        drag
        dragConstraints={constraintsRef}
        dragElastic={0.08}
        dragMomentum={false}
        onDragStart={() => {
          didDragRef.current = true;
        }}
        onDragEnd={() => {
          window.setTimeout(() => {
            didDragRef.current = false;
          }, 120);
        }}
        initial={{ opacity: 0, y: 20, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.9 }}
        className="fixed bottom-22 right-4 z-40 flex touch-none flex-col items-end md:bottom-6 md:right-6"
      >
      {/* Compact Clay-Style AI Chat Popup */}
      <AnimatePresence>
        {chatOpen && (
          <motion.div
            onPointerDown={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="clay-tray mb-3 w-[88vw] max-w-[330px] shadow-[0_18px_48px_rgba(17,17,17,0.14)]"
          >
            <div className="clay-surface overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#ece9e2] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  {partnerWardrobe?.avatarMode === "wardrobe" ? (
                    <LayeredAvatar
                      equipped={partnerWardrobe.equipped}
                      role={petRole}
                      overrideExpressionId={mapExpressionToWardrobeId(
                        expression,
                        petRole
                      )}
                      size="xs"
                      className="!w-7"
                    />
                  ) : (
                    <img
                      src={`/mascot/${petRole}/${expression}.png?v=2`}
                      alt={petName}
                      className="pixelated h-7 w-auto"
                    />
                  )}
                  <div>
                    <p className="font-display text-xs font-bold text-[#111111]">
                      {petName} Mini AI
                    </p>
                    <p className="text-[10px] font-medium text-[#6e6a64]">
                      {sending
                        ? "lagi mengetik..."
                        : listening
                          ? "lagi mendengarkan..."
                          : "Selalu nemenin kamu"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  className="rounded-lg p-1 text-[#6e6a64] hover:bg-[#f5f3ee] hover:text-[#111111]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Messages */}
              <div
                ref={scrollRef}
                className="max-h-60 space-y-2.5 overflow-y-auto bg-[#faf9f6] p-3.5"
              >
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${
                      m.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                        m.role === "user"
                          ? "bg-[#111111] text-white"
                          : "border border-[#ece9e2] bg-white text-[#111111]"
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                ))}
              </div>

              {/* Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendToPet(input);
                }}
                className="flex items-center gap-2 border-t border-[#ece9e2] bg-white p-2.5"
              >
                <input
                  type="text"
                  placeholder={`Ngobrol sama ${petName} mini...`}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  className="flex-1 rounded-xl bg-[#f5f3ee] px-3 py-2 text-xs text-[#111111] placeholder:text-[#8a867f] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="clay-btn-primary inline-flex h-8 w-8 items-center justify-center disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Pet + 2-Button Pill Dock (matching user reference screenshot) */}
      <div className="relative flex flex-col items-center">
        {/* Speech Bubble */}
        <AnimatePresence>
          {bubble && !chatOpen && (
            <motion.div
              key={bubble}
              initial={{ opacity: 0, y: 6, scale: 0.9 }}
              animate={{ opacity: 1, y: -4, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.92 }}
              className="pointer-events-none absolute -top-11 right-0 max-w-[210px] rounded-2xl border border-[#e8e5df] bg-white px-3 py-1.5 text-center text-[11px] font-semibold text-[#111111] shadow-md"
            >
              {bubble}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Animated Partner Mascot (grounded breathing when idle, hops on reply/tap) */}
        <motion.button
          type="button"
          onClick={handlePetTap}
          aria-label={`Pet AI ${petName} (geser untuk memindahkan)`}
          animate={
            listening
              ? { scaleY: [1, 1.06, 0.98, 1], scaleX: [1, 0.96, 1.02, 1], y: 0 }
              : hopKey > 0
                ? { y: [0, -12, 0, -4, 0], rotate: [0, -4, 4, 0] }
                : { scaleY: [1, 1.03, 1], scaleX: [1, 0.985, 1], y: 0 }
          }
          transition={
            listening
              ? { duration: 0.9, repeat: Infinity, ease: "easeInOut" }
              : hopKey > 0
                ? { duration: 0.5 }
                : { duration: 2.9, repeat: Infinity, ease: "easeInOut" }
          }
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.95 }}
          className="origin-bottom cursor-grab focus:outline-none active:cursor-grabbing"
        >
          {partnerWardrobe?.avatarMode === "wardrobe" ? (
            <LayeredAvatar
              equipped={partnerWardrobe.equipped}
              role={petRole}
              overrideExpressionId={mapExpressionToWardrobeId(
                expression,
                petRole
              )}
              size="sm"
              className="drop-shadow-[0_10px_18px_rgba(17,17,17,0.18)]"
            />
          ) : (
            <img
              src={`/mascot/${petRole}/${expression}.png?v=2`}
              alt={petName}
              draggable={false}
              className="pixelated h-24 w-auto drop-shadow-[0_10px_18px_rgba(17,17,17,0.18)] sm:h-28"
            />
          )}
        </motion.button>

        {/* Sleek Capsule Dock: [ ✏️ Chat | 🎙️ Voice | × Sembunyikan ] */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="mt-2 flex items-center rounded-full border border-[#2a2a2a] bg-[#161616] px-2 py-1.5 shadow-[0_10px_24px_rgba(17,17,17,0.24)]"
        >
          <button
            type="button"
            onClick={() => setChatOpen((v) => !v)}
            title={`Chat dengan ${petName} AI`}
            className={`inline-flex h-8 w-9 items-center justify-center rounded-full transition-colors ${
              chatOpen
                ? "bg-[#f3c6d3] text-[#111111]"
                : "text-white/85 hover:bg-white/10 hover:text-white"
            }`}
          >
            <SquarePen className="h-4 w-4" />
          </button>

          <span className="mx-1 h-4 w-px bg-white/15" />

          <button
            type="button"
            onClick={handleVoiceToggle}
            title={`Ngobrol suara dengan ${petName} AI`}
            className={`inline-flex h-8 w-9 items-center justify-center rounded-full transition-colors ${
              listening
                ? "bg-[#f3c6d3] text-[#111111]"
                : "text-white/85 hover:bg-white/10 hover:text-white"
            }`}
          >
            <AudioLines className="h-4 w-4" />
          </button>

          <span className="mx-1 h-4 w-px bg-white/15" />

          <button
            type="button"
            onClick={() => {
              setChatOpen(false);
              onClose();
            }}
            title="Sembunyikan Pet"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </motion.div>
    </>
  );
}

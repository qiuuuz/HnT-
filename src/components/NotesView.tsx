"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Pencil, Pin, Plus, Trash2, X } from "lucide-react";
import { useCouple } from "@/components/CoupleContext";
import { InteractiveMascot } from "@/components/InteractiveMascot";
import { LayeredAvatar } from "@/components/LayeredAvatar";
import { mapExpressionToWardrobeId } from "@/lib/wardrobe";
import {
  ALL_MASCOT_EXPRESSIONS,
  type MascotExpression,
  type NoteColorVariant,
  type NoteItem,
} from "@/types";

const COLOR_STYLES: Record<
  NoteColorVariant,
  { card: string; label: string; dot: string }
> = {
  cream: {
    card: "bg-white border-[#e8e5df]",
    label: "Putih",
    dot: "bg-[#ffffff]",
  },
  lily: {
    card: "bg-[#fdf3f6] border-[#f2dce3]",
    label: "Soft Lily",
    dot: "bg-[#f3c6d3]",
  },
  sage: {
    card: "bg-[#eef4ef] border-[#dce7de]",
    label: "Daun Lily",
    dot: "bg-[#c8dccb]",
  },
  blush: {
    card: "bg-[#f6f4ef] border-[#e7e4dc]",
    label: "Warm Stone",
    dot: "bg-[#e6e2d8]",
  },
};

const MOOD_OPTIONS = ALL_MASCOT_EXPRESSIONS;

export function NotesView() {
  const { profile, myWardrobe, partnerWardrobe, onNotesChanged } = useCouple();
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "mine" | "partner" | "pinned">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [color, setColor] = useState<NoteColorVariant>("lily");
  const [mood, setMood] = useState<MascotExpression>("02-love");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchNotes = useCallback(async () => {
    try {
      const res = await fetch("/api/notes", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { notes: NoteItem[] };
      setNotes(data.notes || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotes();
    return onNotesChanged(fetchNotes);
  }, [fetchNotes, onNotesChanged]);

  function openNewModal() {
    setEditingNote(null);
    setTitle("");
    setContent("");
    setColor("lily");
    setMood("02-love");
    setError(null);
    setModalOpen(true);
  }

  function openEditModal(note: NoteItem) {
    setEditingNote(note);
    setTitle(note.title);
    setContent(note.content);
    setColor(note.color_variant);
    setMood(note.mood || "01-happy");
    setError(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() || saving) return;
    setSaving(true);
    setError(null);

    try {
      const url = editingNote ? `/api/notes/${editingNote.id}` : "/api/notes";
      const method = editingNote ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          color_variant: color,
          mood,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan catatan.");
        setSaving(false);
        return;
      }
      setModalOpen(false);
      await fetchNotes();
    } catch {
      setError("Koneksi bermasalah, coba lagi ya.");
    } finally {
      setSaving(false);
    }
  }

  async function togglePin(note: NoteItem) {
    await fetch(`/api/notes/${note.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_pinned: !note.is_pinned }),
    });
    await fetchNotes();
  }

  async function handleDelete(note: NoteItem) {
    await fetch(`/api/notes/${note.id}`, { method: "DELETE" });
    await fetchNotes();
  }

  const isSolo = profile.isPaired === false;

  const filteredNotes = notes.filter((n) => {
    if (isSolo && n.author_key !== profile.partnerKey) return false;
    if (filter === "mine") return n.author_key === profile.partnerKey;
    if (filter === "partner") return n.author_key !== profile.partnerKey;
    if (filter === "pinned") return n.is_pinned;
    return true;
  });

  const filterTabs = isSolo
    ? [
        { id: "all", label: "Semua" },
        { id: "pinned", label: "Disematkan" },
      ]
    : [
        { id: "all", label: "Semua" },
        { id: "pinned", label: "Disematkan" },
        { id: "mine", label: `Dari ${profile.name}` },
        { id: "partner", label: `Dari ${profile.partnerName}` },
      ];

  return (
    <div className="space-y-9 pb-16">
      {/* Airy Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="pill-well-lily inline-block px-3.5 py-1 text-[11px] font-semibold text-[#9c4c61]">
            {isSolo ? "Jurnal Pribadi" : "Realtime Berdua"}
          </span>
          <h1 className="font-display mt-3 text-3xl font-bold text-[#181617] sm:text-4xl">
            {isSolo ? "Catatan Pribadi" : "Catatan Berdua"}
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[#5f5b58]">
            {isSolo
              ? "Tulis cerita harian, ide, dan mood pribadimu. Otomatis berubah jadi Catatan Berdua saat terhubung dengan pasangan."
              : `Surat kecil, daftar kencan, dan pengingat manis yang langsung muncul di layar ${profile.partnerName}.`}
          </p>
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="pill-lily inline-flex items-center gap-2 px-6 py-3 text-sm"
        >
          <Plus className="h-4 w-4" />
          Tulis Catatan
        </button>
      </div>

      {/* Silky Shared-Track Sliding Filter Tabs */}
      <div className="pill-well inline-flex flex-wrap items-center gap-1 rounded-full p-1.5">
        {filterTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as typeof filter)}
              className="relative rounded-full px-5 py-2 text-xs font-semibold transition-colors duration-200"
            >
              {active && (
                <motion.span
                  layoutId="notes-filter-pill"
                  transition={{
                    type: "spring",
                    stiffness: 350,
                    damping: 31,
                    mass: 0.72,
                  }}
                  className="pill-lily-indicator absolute inset-0 z-0"
                />
              )}
              <span
                className={`relative z-10 transition-colors duration-200 ${
                  active
                    ? "text-[#24141b]"
                    : "text-[#5f5b58] hover:text-[#181617]"
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Notes Grid */}
      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-[28px] bg-white/80 shadow-xs"
            />
          ))}
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="clay-surface flex flex-col items-center px-6 py-16 text-center">
          <InteractiveMascot
            mode={profile.role}
            expression={isSolo ? "01-happy" : "03-kangen"}
            size="md"
            initialBubble={
              isSolo
                ? "Yuk tulis catatan pertamamu!"
                : `Tulis sesuatu buat ${profile.partnerName} yuk!`
            }
          />
          <p className="font-display mt-4 text-lg font-bold text-[#181617]">
            Belum ada catatan di sini
          </p>
          <p className="mt-1 text-xs text-[#6e6a64]">
            {isSolo
              ? 'Klik tombol "Tulis Catatan" untuk mulai menulis jurnal harianmu.'
              : 'Klik tombol "Tulis Catatan" untuk meninggalkan pesan manis.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredNotes.map((note) => {
            const isMine = note.author_key === profile.partnerKey;
            const authorName = isMine ? profile.name : profile.partnerName;
            const authorRole = isMine ? profile.role : profile.partnerRole;
            const authorWardrobe = isMine ? myWardrobe : partnerWardrobe;
            const style = COLOR_STYLES[note.color_variant] || COLOR_STYLES.cream;

            return (
              <motion.article
                key={note.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex flex-col justify-between rounded-[20px] border p-5 shadow-[0_8px_24px_rgba(17,17,17,0.04)] ${style.card}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {authorWardrobe?.avatarMode === "wardrobe" ? (
                        <LayeredAvatar
                          equipped={authorWardrobe.equipped}
                          role={authorRole}
                          overrideExpressionId={mapExpressionToWardrobeId(
                            note.mood || "01-happy",
                            authorRole
                          )}
                          size="xs"
                          className="!w-9"
                        />
                      ) : (
                        <img
                          src={`/mascot/${authorRole}/${note.mood || "01-happy"}.png?v=2`}
                          alt={authorName}
                          className="pixelated h-9 w-auto"
                        />
                      )}
                      <div>
                        <p className="text-xs font-bold text-[#111111]">
                          {authorName}
                        </p>
                        <p className="text-[11px] text-[#7a7670]">
                          {new Intl.DateTimeFormat("id-ID", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          }).format(new Date(note.created_at))}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => togglePin(note)}
                      title={note.is_pinned ? "Lepas sematan" : "Sematkan catatan"}
                      className={`rounded-lg p-1.5 transition-colors ${
                        note.is_pinned
                          ? "bg-[#111111] text-white"
                          : "text-[#8a867f] hover:bg-black/5 hover:text-[#111111]"
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {note.title && (
                    <h3 className="font-display mt-3.5 text-base font-bold text-[#111111]">
                      {note.title}
                    </h3>
                  )}

                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#3c3a37]">
                    {note.content}
                  </p>
                </div>

                {isMine && (
                  <div className="mt-4 flex items-center justify-end gap-1.5 border-t border-black/5 pt-3">
                    <button
                      type="button"
                      onClick={() => openEditModal(note)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#5c5954] hover:bg-black/5 hover:text-[#111111]"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(note)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#a1465c] hover:bg-[#f3c6d3]/40"
                    >
                      <Trash2 className="h-3 w-3" />
                      Hapus
                    </button>
                  </div>
                )}
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Compose / Edit Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-3 backdrop-blur-[2px] sm:items-center"
          >
            <motion.form
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              onSubmit={handleSave}
              className="clay-tray w-full max-w-md"
            >
              <div className="clay-surface p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-[#111111]">
                    {editingNote ? "Edit Catatan" : "Tulis Catatan Baru"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-lg p-1 text-[#6e6a64] hover:bg-[#f5f3ee]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-4 space-y-3.5">
                  <input
                    type="text"
                    placeholder="Judul singkat (opsional)"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={120}
                    className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-4 py-2.5 text-sm text-[#111111] placeholder:text-[#9c9891] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />

                  <textarea
                    required
                    rows={4}
                    placeholder={`Tulis sesuatu buat ${profile.partnerName}...`}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    maxLength={3000}
                    className="w-full resize-none rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-4 py-3 text-sm text-[#111111] placeholder:text-[#9c9891] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />

                  <div>
                    <p className="mb-1.5 text-xs font-semibold text-[#5c5954]">
                      Warna Kartu
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(Object.keys(COLOR_STYLES) as NoteColorVariant[]).map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setColor(key)}
                          className={`flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold ${
                            color === key
                              ? "border-[#111111] bg-[#111111] text-white"
                              : "border-[#e8e5df] bg-[#faf9f6] text-[#5c5954]"
                          }`}
                        >
                          <span
                            className={`h-2.5 w-2.5 rounded-full border border-black/15 ${COLOR_STYLES[key].dot}`}
                          />
                          {COLOR_STYLES[key].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-xs font-semibold text-[#5c5954]">
                      Ekspresi Maskot
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {MOOD_OPTIONS.map((m) => (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => setMood(m.value)}
                          className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold transition-colors ${
                            mood === m.value
                              ? "border-[#e5bec8] bg-[#fdf2f5] text-[#111111]"
                              : "border-[#e8e5df] bg-white text-[#5c5954]"
                          }`}
                        >
                          <img
                            src={`/mascot/${profile.role}/${m.value}.png`}
                            alt={m.label}
                            className="pixelated h-5 w-auto"
                          />
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {error && (
                    <p className="text-xs font-semibold text-[#a1465c]">{error}</p>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="clay-btn-stone px-4 py-2 text-xs"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={saving || !content.trim()}
                      className="clay-btn-primary px-5 py-2 text-xs disabled:opacity-50"
                    >
                      {saving ? "Menyimpan..." : "Simpan Catatan"}
                    </button>
                  </div>
                </div>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

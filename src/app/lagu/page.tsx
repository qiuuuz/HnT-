"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Disc3,
  ExternalLink,
  Heart,
  Music2,
  Plus,
  Search,
  Send,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import type { SongCardTheme, SongMessageItem } from "@/lib/song-store";

const CARD_THEMES: Record<
  SongCardTheme,
  { card: string; badge: string; label: string; dot: string }
> = {
  lily: {
    card: "bg-[#fdf3f6] border-[#f2dce3]",
    badge: "bg-white/90 text-[#9c4c61]",
    label: "Soft Lily",
    dot: "bg-[#f3c6d3]",
  },
  cream: {
    card: "bg-white border-[#e8e5df]",
    badge: "bg-[#f5f3ee] text-[#4a4742]",
    label: "Putih Hangat",
    dot: "bg-[#edeae2]",
  },
  sage: {
    card: "bg-[#eef4ef] border-[#dce7de]",
    badge: "bg-white/90 text-[#2f573a]",
    label: "Daun Lily",
    dot: "bg-[#c8dccb]",
  },
  sky: {
    card: "bg-[#f2f6fa] border-[#dce6f0]",
    badge: "bg-white/90 text-[#355470]",
    label: "Biru Lembut",
    dot: "bg-[#c8dcf0]",
  },
};

const QUICK_SONGS = [
  { title: "Sempurna", artist: "Andra & The Backbone" },
  { title: "Blue", artist: "Yung Kai" },
  { title: "Komang", artist: "Raim Laode" },
  { title: "Nanti Kita Seperti Ini", artist: "Batas Senja" },
  { title: "About You", artist: "The 1975" },
  { title: "Evaluasi", artist: "Hindia" },
];

function formatRelative(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "baru saja";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} mnt lalu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} jam lalu`;
  return `${Math.floor(hrs / 24)} hari lalu`;
}

export default function PublicSongSpacePage() {
  const [songs, setSongs] = useState<SongMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [likedIds, setLikedIds] = useState<Set<string>>(() => new Set());
  const [hasSession, setHasSession] = useState(false);

  // Form states
  const [recipient, setRecipient] = useState("");
  const [sender, setSender] = useState("");
  const [message, setMessage] = useState("");
  const [songTitle, setSongTitle] = useState("");
  const [songArtist, setSongArtist] = useState("");
  const [songUrl, setSongUrl] = useState("");
  const [theme, setTheme] = useState<SongCardTheme>("lily");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSongs = useCallback(async (searchText: string) => {
    try {
      const url = searchText.trim()
        ? `/api/songs?q=${encodeURIComponent(searchText.trim())}`
        : "/api/songs";
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { songs: SongMessageItem[] };
      setSongs(data.songs || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/device", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { hasActiveSession?: boolean }) =>
        setHasSession(Boolean(d.hasActiveSession))
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      fetchSongs(query);
    }, 220);
    return () => window.clearTimeout(t);
  }, [fetchSongs, query]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/songs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient_name: recipient,
          sender_name: sender,
          message,
          song_title: songTitle,
          song_artist: songArtist,
          song_url: songUrl,
          card_theme: theme,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        song?: SongMessageItem;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "Gagal mengirim lagu.");
        return;
      }
      setRecipient("");
      setSender("");
      setMessage("");
      setSongTitle("");
      setSongArtist("");
      setSongUrl("");
      setModalOpen(false);
      setQuery("");
      await fetchSongs("");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLike(id: string) {
    if (likedIds.has(id)) return;
    setLikedIds((prev) => new Set(prev).add(id));
    setSongs((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, likes_count: s.likes_count + 1 } : s
      )
    );
    await fetch("/api/songs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
  }

  return (
    <div className="min-h-dvh bg-[#FAF9F6] pb-20 text-[#111111]">
      {/* Floating Clay Top Navbar */}
      <div className="sticky top-0 z-30 px-3 pt-3 sm:px-6 sm:pt-4">
        <header className="mx-auto flex max-w-6xl items-center justify-between rounded-2xl border border-[#eae7e1] bg-white/95 px-4 py-2.5 shadow-[0_8px_24px_rgba(17,17,17,0.05)] backdrop-blur-md">
          <Link href={hasSession ? "/" : "/login"}>
            <BrandLogo compact title="Kirim Lagu" subtitle="Ruang Publik HnT" />
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href={hasSession ? "/" : "/login"}
              className="clay-btn-stone inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {hasSession ? "Ruang Saya" : "Homepage"}
            </Link>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setModalOpen(true);
              }}
              className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Kirim Lagu
            </button>
          </div>
        </header>
      </div>

      {/* Zero-Tutorial Hero + Instant Name Search */}
      <main className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#fdf2f5] px-3 py-1 text-xs font-semibold text-[#9c4c61]">
            <Music2 className="h-3.5 w-3.5" />
            Ruang Publik · Terbuka untuk Semua
          </span>

          <h1 className="font-display mt-3 text-3xl font-bold leading-[1.06] text-[#111111] sm:text-5xl">
            Kirim lagu & pesan
            <br />
            untuk seseorang.
          </h1>
          <p className="mt-3 text-sm text-[#5c5954]">
            Tulis pesan singkat disertai lagu untuk orang spesial — atau cari namamu di bawah, siapa tahu ada pesan untukmu.
          </p>

          {/* Instant Search Bar + CTA */}
          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a867f]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari namamu, judul lagu, atau artis..."
                className="w-full rounded-2xl border border-[#e5e2dc] bg-white py-3.5 pl-11 pr-4 text-sm text-[#111111] shadow-xs placeholder:text-[#8a867f] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setModalOpen(true);
              }}
              className="clay-btn-primary inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm"
            >
              <Send className="h-4 w-4" />
              Tulis & Kirim Lagu
            </button>
          </div>
        </div>

        {/* Public Song Cards Grid */}
        <section className="mt-10">
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-52 animate-pulse rounded-[22px] border border-[#ece9e2] bg-white"
                />
              ))}
            </div>
          ) : songs.length === 0 ? (
            <div className="clay-tray mx-auto max-w-md">
              <div className="clay-surface p-10 text-center">
                <Music2 className="mx-auto h-8 w-8 text-[#9c4c61]" />
                <p className="font-display mt-3 text-base font-bold text-[#111111]">
                  Belum ada pesan untuk &ldquo;{query}&rdquo;
                </p>
                <p className="mt-1 text-xs text-[#6e6a64]">
                  Jadilah yang pertama mengirim lagu untuk seseorang hari ini!
                </p>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="clay-btn-primary mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Kirim Lagu Sekarang
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {songs.map((item) => {
                const style = CARD_THEMES[item.card_theme] || CARD_THEMES.lily;
                const liked = likedIds.has(item.id);
                return (
                  <motion.article
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex flex-col justify-between rounded-[22px] border p-5 shadow-[0_8px_24px_rgba(17,17,17,0.04)] ${style.card}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold ${style.badge}`}
                        >
                          Untuk: {item.recipient_name}
                        </span>
                        <span className="text-[11px] text-[#7a7670]">
                          {formatRelative(item.created_at)}
                        </span>
                      </div>

                      <p className="mt-4 text-sm leading-relaxed text-[#1f1e1c]">
                        &ldquo;{item.message}&rdquo;
                      </p>
                    </div>

                    <div className="mt-5 space-y-3">
                      {/* Embedded Song Strip */}
                      <a
                        href={item.song_url || "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex items-center justify-between gap-3 rounded-2xl border border-[#ece9e2] bg-white/95 p-3 transition-colors hover:border-[#111111]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-[#f3c6d3]">
                            <Disc3 className="h-4.5 w-4.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#111111]">
                              {item.song_title}
                            </p>
                            <p className="truncate text-[11px] text-[#6e6a64]">
                              {item.song_artist}
                            </p>
                          </div>
                        </div>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#8a867f] group-hover:text-[#111111]" />
                      </a>

                      <div className="flex items-center justify-between text-xs text-[#6e6a64]">
                        <span>Dari: {item.sender_name}</span>
                        <button
                          type="button"
                          onClick={() => handleLike(item.id)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition-colors ${
                            liked
                              ? "bg-[#111111] text-white"
                              : "bg-white/80 text-[#5c5954] hover:text-[#111111]"
                          }`}
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${
                              liked ? "fill-[#f3c6d3] text-[#f3c6d3]" : ""
                            }`}
                          />
                          {item.likes_count}
                        </button>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Send Song Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="clay-tray max-h-[90dvh] w-full max-w-lg overflow-y-auto"
            >
              <form
                onSubmit={handleSubmit}
                className="clay-surface space-y-4 p-6"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#111111]">
                      Kirim Lagu & Pesan
                    </h2>
                    <p className="text-xs text-[#6e6a64]">
                      Akan tampil di dinding publik agar bisa dicari penerima.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#f5f3ee] text-[#5c5954] hover:text-[#111111]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#3f3d39]">
                      Untuk siapa?
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      placeholder="Contoh: Tania"
                      value={recipient}
                      onChange={(e) => setRecipient(e.target.value)}
                      className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#3f3d39]">
                      Dari (opsional)
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      placeholder="Kosongkan = Anonim"
                      value={sender}
                      onChange={(e) => setSender(e.target.value)}
                      className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3f3d39]">
                    Pesan singkat
                  </label>
                  <textarea
                    required
                    rows={3}
                    maxLength={400}
                    placeholder="Tulis pesan yang ingin kamu sampaikan..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full resize-none rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>

                {/* Quick Popular Songs Picker */}
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-[#3f3d39]">
                    Pilih cepat lagu populer (atau ketik bebas di bawah):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_SONGS.map((s) => (
                      <button
                        key={s.title}
                        type="button"
                        onClick={() => {
                          setSongTitle(s.title);
                          setSongArtist(s.artist);
                        }}
                        className="rounded-lg bg-[#f5f3ee] px-2.5 py-1 text-[11px] font-semibold text-[#4a4742] transition-colors hover:bg-[#f3c6d3] hover:text-[#111111]"
                      >
                        {s.title} · {s.artist}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#3f3d39]">
                      Judul Lagu
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={140}
                      placeholder="Contoh: Sempurna"
                      value={songTitle}
                      onChange={(e) => setSongTitle(e.target.value)}
                      className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#3f3d39]">
                      Artis / Penyanyi
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      placeholder="Contoh: Andra & The Backbone"
                      value={songArtist}
                      onChange={(e) => setSongArtist(e.target.value)}
                      className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3f3d39]">
                    Link Spotify / YouTube (opsional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://open.spotify.com/track/..."
                    value={songUrl}
                    onChange={(e) => setSongUrl(e.target.value)}
                    className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#3f3d39]">
                    Warna Kartu
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(CARD_THEMES) as SongCardTheme[]).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setTheme(k)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                          theme === k
                            ? "border-[#111111] bg-[#f5f3ee] text-[#111111]"
                            : "border-[#e8e5df] bg-white text-[#5c5954]"
                        }`}
                      >
                        <span
                          className={`h-3 w-3 rounded-full border border-black/10 ${CARD_THEMES[k].dot}`}
                        />
                        {CARD_THEMES[k].label}
                      </button>
                    ))}
                  </div>
                </div>

                {error && (
                  <p className="rounded-xl bg-[#fdf2f5] px-3 py-2 text-xs font-semibold text-[#a1465c]">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="clay-btn-primary inline-flex w-full items-center justify-center gap-2 py-3 text-sm disabled:opacity-45"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? "Mengirim..." : "Kirim ke Dinding Lagu"}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

import crypto from "crypto";
import type { RowDataPacket } from "mysql2/promise";
import { getMysqlPool } from "@/lib/mysql";

export type SongCardTheme = "lily" | "cream" | "sage" | "sky";

export interface SongMessageItem {
  id: string;
  recipient_name: string;
  sender_name: string;
  message: string;
  song_title: string;
  song_artist: string;
  song_url: string | null;
  card_theme: SongCardTheme;
  likes_count: number;
  created_at: string;
}

const globalForSongs = globalThis as unknown as {
  __hntSongMessages?: SongMessageItem[];
};

function getLocalSongs(): SongMessageItem[] {
  if (!globalForSongs.__hntSongMessages) {
    const now = Date.now();
    globalForSongs.__hntSongMessages = [
      {
        id: "seed-song-1",
        recipient_name: "Tania",
        sender_name: "Fikry",
        message: "Setiap kali dengar lagu ini, langsung keinget senyum kamu hari itu.",
        song_title: "Sempurna",
        song_artist: "Andra & The Backbone",
        song_url: "https://open.spotify.com/search/Sempurna%20Andra%20The%20Backbone",
        card_theme: "lily",
        likes_count: 14,
        created_at: new Date(now - 1000 * 60 * 40).toISOString(),
      },
      {
        id: "seed-song-2",
        recipient_name: "Kamu yang lagi capek",
        sender_name: "Anonim",
        message: "Jangan lupa istirahat ya hari ini. Kamu sudah berusaha keras banget.",
        song_title: "Evaluasi",
        song_artist: "Hindia",
        song_url: "https://open.spotify.com/search/Evaluasi%20Hindia",
        card_theme: "sage",
        likes_count: 9,
        created_at: new Date(now - 1000 * 60 * 120).toISOString(),
      },
      {
        id: "seed-song-3",
        recipient_name: "Raka",
        sender_name: "Seseorang",
        message: "Kalau nanti kita ketemu lagi, semoga masih sempat cerita panjang kayak dulu.",
        song_title: "Nanti Kita Seperti Ini",
        song_artist: "Batas Senja",
        song_url: "https://open.spotify.com/search/Nanti%20Kita%20Seperti%20Ini%20Batas%20Senja",
        card_theme: "cream",
        likes_count: 6,
        created_at: new Date(now - 1000 * 60 * 240).toISOString(),
      },
      {
        id: "seed-song-4",
        recipient_name: "Nadia",
        sender_name: "Anonim",
        message: "Makasih udah selalu jadi tempat pulang paling tenang.",
        song_title: "Blue",
        song_artist: "Yung Kai",
        song_url: "https://open.spotify.com/search/Blue%20Yung%20Kai",
        card_theme: "sky",
        likes_count: 11,
        created_at: new Date(now - 1000 * 60 * 360).toISOString(),
      },
    ];
  }
  return globalForSongs.__hntSongMessages;
}

export async function listSongMessages(search?: string): Promise<SongMessageItem[]> {
  const q = (search || "").trim().toLowerCase();
  const pool = getMysqlPool();

  if (pool) {
    try {
      const sql = q
        ? "SELECT * FROM song_messages WHERE LOWER(recipient_name) LIKE ? OR LOWER(song_title) LIKE ? OR LOWER(song_artist) LIKE ? ORDER BY created_at DESC LIMIT 60"
        : "SELECT * FROM song_messages ORDER BY created_at DESC LIMIT 60";
      const params = q ? [`%${q}%`, `%${q}%`, `%${q}%`] : [];
      const [rows] = await pool.query<RowDataPacket[]>(sql, params);

      // If table is empty on first run, seed starter examples so the wall looks alive right away!
      if (rows.length === 0 && !q) {
        const seeds = getLocalSongs();
        for (const s of seeds) {
          await pool.query(
            "INSERT IGNORE INTO song_messages (id, recipient_name, sender_name, message, song_title, song_artist, song_url, card_theme, likes_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
              s.id,
              s.recipient_name,
              s.sender_name,
              s.message,
              s.song_title,
              s.song_artist,
              s.song_url,
              s.card_theme,
              s.likes_count,
            ]
          );
        }
        return seeds;
      }

      return rows.map((r) => ({
        id: String(r.id),
        recipient_name: String(r.recipient_name),
        sender_name: String(r.sender_name || "Anonim"),
        message: String(r.message),
        song_title: String(r.song_title),
        song_artist: String(r.song_artist),
        song_url: r.song_url ? String(r.song_url) : null,
        card_theme: (r.card_theme || "lily") as SongCardTheme,
        likes_count: Number(r.likes_count || 0),
        created_at: new Date(r.created_at).toISOString(),
      }));
    } catch {
      // fallback to local memory if MySQL isn't reachable
    }
  }

  const all = getLocalSongs();
  if (!q) return all;
  return all.filter(
    (s) =>
      s.recipient_name.toLowerCase().includes(q) ||
      s.song_title.toLowerCase().includes(q) ||
      s.song_artist.toLowerCase().includes(q)
  );
}

export async function createSongMessage(input: {
  recipient_name: string;
  sender_name?: string;
  message: string;
  song_title: string;
  song_artist: string;
  song_url?: string | null;
  card_theme?: SongCardTheme;
}): Promise<SongMessageItem> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const recipient = input.recipient_name.trim().slice(0, 80);
  const sender = (input.sender_name || "").trim().slice(0, 80) || "Anonim";
  const message = input.message.trim().slice(0, 400);
  const title = input.song_title.trim().slice(0, 140);
  const artist = input.song_artist.trim().slice(0, 120);
  const theme: SongCardTheme =
    input.card_theme && ["lily", "cream", "sage", "sky"].includes(input.card_theme)
      ? input.card_theme
      : "lily";

  const cleanUrl =
    input.song_url && /^https?:\/\//i.test(input.song_url.trim())
      ? input.song_url.trim().slice(0, 255)
      : `https://open.spotify.com/search/${encodeURIComponent(`${title} ${artist}`)}`;

  const record: SongMessageItem = {
    id,
    recipient_name: recipient,
    sender_name: sender,
    message,
    song_title: title,
    song_artist: artist,
    song_url: cleanUrl,
    card_theme: theme,
    likes_count: 0,
    created_at: now,
  };

  const pool = getMysqlPool();
  if (pool) {
    try {
      await pool.query(
        "INSERT INTO song_messages (id, recipient_name, sender_name, message, song_title, song_artist, song_url, card_theme, likes_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)",
        [
          record.id,
          record.recipient_name,
          record.sender_name,
          record.message,
          record.song_title,
          record.song_artist,
          record.song_url,
          record.card_theme,
        ]
      );
      return record;
    } catch {
      // fallback below
    }
  }

  getLocalSongs().unshift(record);
  return record;
}

export async function likeSongMessage(id: string): Promise<number> {
  const pool = getMysqlPool();
  if (pool) {
    try {
      await pool.query(
        "UPDATE song_messages SET likes_count = likes_count + 1 WHERE id = ?",
        [id]
      );
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT likes_count FROM song_messages WHERE id = ? LIMIT 1",
        [id]
      );
      return Number(rows[0]?.likes_count || 1);
    } catch {
      // fallback below
    }
  }

  const target = getLocalSongs().find((s) => s.id === id);
  if (target) {
    target.likes_count += 1;
    return target.likes_count;
  }
  return 0;
}

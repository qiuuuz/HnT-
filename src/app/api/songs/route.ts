import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth";
import {
  createSongMessage,
  likeSongMessage,
  listSongMessages,
  type SongCardTheme,
} from "@/lib/song-store";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") || "";
    const songs = await listSongMessages(q);
    return NextResponse.json({ songs });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat daftar lagu." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      recipient_name?: string;
      sender_name?: string;
      message?: string;
      song_title?: string;
      song_artist?: string;
      song_url?: string;
      card_theme?: SongCardTheme;
    };

    if (
      !body.recipient_name?.trim() ||
      !body.message?.trim() ||
      !body.song_title?.trim() ||
      !body.song_artist?.trim()
    ) {
      return NextResponse.json(
        { error: "Isi nama penerima, pesan, judul lagu, dan nama artis dulu ya." },
        { status: 400 }
      );
    }

    const song = await createSongMessage({
      recipient_name: body.recipient_name,
      sender_name: body.sender_name,
      message: body.message,
      song_title: body.song_title,
      song_artist: body.song_artist,
      song_url: body.song_url,
      card_theme: body.card_theme,
    });

    return NextResponse.json({ ok: true, song }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Gagal mengirim pesan lagu." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as { id?: string };
    if (!body.id) {
      return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
    }
    const likes_count = await likeSongMessage(body.id);
    return NextResponse.json({ ok: true, likes_count });
  } catch {
    return NextResponse.json({ error: "Gagal menyukai pesan." }, { status: 400 });
  }
}

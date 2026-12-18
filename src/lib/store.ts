import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import type { RowDataPacket } from "mysql2/promise";
import { getMysqlPool } from "@/lib/mysql";
import { getSupabaseAdmin } from "@/lib/supabase";
import { evaluateMutualDelete, type MutualDeleteAction } from "@/lib/mutual-delete";
import type {
  FolderItem,
  MascotExpression,
  NoteColorVariant,
  NoteItem,
  PartnerKey,
  PhotoItem,
  PingItem,
  PushSubscriptionRecord,
} from "@/types";

interface LoginAttemptRecord {
  ip_hash: string;
  failed_count: number;
  locked_until: string | null;
}

interface DemoState {
  notes: NoteItem[];
  folders: FolderItem[];
  photos: PhotoItem[];
  pings: PingItem[];
  loginAttempts: Map<string, LoginAttemptRecord>;
  pushSubscriptions: PushSubscriptionRecord[];
}

const globalForDemo = globalThis as unknown as { __hntDemoState?: DemoState };

function getDemoState(): DemoState {
  if (!globalForDemo.__hntDemoState) {
    const now = new Date();
    const hourAgo = new Date(now.getTime() - 1000 * 60 * 60).toISOString();
    const dayAgo = new Date(now.getTime() - 1000 * 60 * 60 * 24).toISOString();
    const folderId1 = "demo-folder-kencan";
    const folderId2 = "demo-folder-liburan";

    globalForDemo.__hntDemoState = {
      notes: [
        {
          id: "demo-note-1",
          author_key: "partner_a",
          title: "Selamat datang di ruang kita",
          content:
            "Sekarang kita punya rumah kecil sendiri buat nyimpan kenangan, catatan manis, dan foto-foto favorit kita berdua. Jangan lupa klik maskotnya ya!",
          mood: "02-love",
          color_variant: "lily",
          is_pinned: true,
          created_at: dayAgo,
          updated_at: dayAgo,
        },
        {
          id: "demo-note-2",
          author_key: "partner_b",
          title: "List kencan berikutnya",
          content:
            "1. Foto bareng di taman bunga\n2. Beli matcha & kue stroberi\n3. Nonton film sambil ngemil bareng",
          mood: "09-excited",
          color_variant: "cream",
          is_pinned: false,
          created_at: hourAgo,
          updated_at: hourAgo,
        },
      ],
      folders: [
        {
          id: folderId1,
          name: "Kencan Lucu",
          created_by: "partner_a",
          delete_requested_by: null,
          delete_requested_at: null,
          created_at: dayAgo,
        },
        {
          id: folderId2,
          name: "Jalan-Jalan",
          created_by: "partner_b",
          delete_requested_by: null,
          delete_requested_at: null,
          created_at: hourAgo,
        },
      ],
      photos: [
        {
          id: "demo-photo-1",
          folder_id: folderId1,
          storage_path: "demo/couple",
          url: "/mascot/couple.png",
          caption: "Potret karakter imut kita berdua!",
          taken_at: now.toISOString().slice(0, 10),
          uploaded_by: "partner_a",
          delete_requested_by: null,
          delete_requested_at: null,
          created_at: dayAgo,
        },
      ],
      pings: [
        {
          id: "demo-ping-1",
          sender_key: "partner_b",
          emoji: "🥺",
          label: "Kangen",
          expression: "03-kangen",
          created_at: hourAgo,
        },
      ],
      loginAttempts: new Map(),
      pushSubscriptions: [],
    };
  }
  return globalForDemo.__hntDemoState;
}

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

export async function checkLoginLockout(
  ipHash: string
): Promise<{ locked: boolean; retryAfterSeconds: number }> {
  const admin = getSupabaseAdmin();
  const now = Date.now();

  if (!admin) {
    const rec = getDemoState().loginAttempts.get(ipHash);
    if (rec?.locked_until) {
      const until = new Date(rec.locked_until).getTime();
      if (until > now) {
        return { locked: true, retryAfterSeconds: Math.ceil((until - now) / 1000) };
      }
    }
    return { locked: false, retryAfterSeconds: 0 };
  }

  const { data } = await admin
    .from("login_attempts")
    .select("failed_count, locked_until")
    .eq("ip_hash", ipHash)
    .maybeSingle();

  if (data?.locked_until) {
    const until = new Date(data.locked_until).getTime();
    if (until > now) {
      return { locked: true, retryAfterSeconds: Math.ceil((until - now) / 1000) };
    }
  }
  return { locked: false, retryAfterSeconds: 0 };
}

export async function recordLoginFailure(
  ipHash: string
): Promise<{ locked: boolean; remainingAttempts: number }> {
  const admin = getSupabaseAdmin();
  const nowIso = new Date().toISOString();

  if (!admin) {
    const map = getDemoState().loginAttempts;
    const prev = map.get(ipHash);
    const nextCount = (prev?.failed_count || 0) + 1;
    const locked = nextCount >= MAX_LOGIN_ATTEMPTS;
    map.set(ipHash, {
      ip_hash: ipHash,
      failed_count: nextCount,
      locked_until: locked ? new Date(Date.now() + LOCKOUT_MS).toISOString() : null,
    });
    return {
      locked,
      remainingAttempts: Math.max(0, MAX_LOGIN_ATTEMPTS - nextCount),
    };
  }

  const { data: prev } = await admin
    .from("login_attempts")
    .select("failed_count")
    .eq("ip_hash", ipHash)
    .maybeSingle();

  const nextCount = (prev?.failed_count || 0) + 1;
  const locked = nextCount >= MAX_LOGIN_ATTEMPTS;
  const lockedUntil = locked ? new Date(Date.now() + LOCKOUT_MS).toISOString() : null;

  await admin.from("login_attempts").upsert({
    ip_hash: ipHash,
    failed_count: nextCount,
    locked_until: lockedUntil,
    updated_at: nowIso,
  });

  return {
    locked,
    remainingAttempts: Math.max(0, MAX_LOGIN_ATTEMPTS - nextCount),
  };
}

export async function clearLoginAttempts(ipHash: string): Promise<void> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    getDemoState().loginAttempts.delete(ipHash);
    return;
  }
  await admin.from("login_attempts").delete().eq("ip_hash", ipHash);
}

// ============================================================
// NOTES
// ============================================================
export async function listNotes(): Promise<NoteItem[]> {
  const pool = getMysqlPool();
  if (pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT id, author_key, title, content, mood, color_variant, is_pinned, created_at, updated_at FROM notes ORDER BY is_pinned DESC, created_at DESC"
    );
    return rows.map((r) => ({
      id: String(r.id),
      author_key: r.author_key as PartnerKey,
      title: String(r.title || ""),
      content: String(r.content || ""),
      mood: (r.mood || "01-happy") as MascotExpression,
      color_variant: (r.color_variant || "cream") as NoteColorVariant,
      is_pinned: Boolean(r.is_pinned),
      created_at: new Date(r.created_at).toISOString(),
      updated_at: new Date(r.updated_at).toISOString(),
    }));
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return [...getDemoState().notes].sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }

  const { data, error } = await admin
    .from("notes")
    .select("*")
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data || []) as NoteItem[];
}

export async function createNote(input: {
  author_key: PartnerKey;
  title: string;
  content: string;
  mood: MascotExpression;
  color_variant: NoteColorVariant;
}): Promise<NoteItem> {
  const pool = getMysqlPool();
  const now = new Date().toISOString();
  if (pool) {
    const id = crypto.randomUUID();
    await pool.query(
      "INSERT INTO notes (id, author_key, title, content, mood, color_variant, is_pinned) VALUES (?, ?, ?, ?, ?, ?, 0)",
      [id, input.author_key, input.title, input.content, input.mood, input.color_variant]
    );
    return {
      id,
      author_key: input.author_key,
      title: input.title,
      content: input.content,
      mood: input.mood,
      color_variant: input.color_variant,
      is_pinned: false,
      created_at: now,
      updated_at: now,
    };
  }

  const admin = getSupabaseAdmin();

  if (!admin) {
    const item: NoteItem = {
      id: crypto.randomUUID(),
      author_key: input.author_key,
      title: input.title,
      content: input.content,
      mood: input.mood,
      color_variant: input.color_variant,
      is_pinned: false,
      created_at: now,
      updated_at: now,
    };
    getDemoState().notes.unshift(item);
    return item;
  }

  const { data, error } = await admin
    .from("notes")
    .insert({
      author_key: input.author_key,
      title: input.title,
      content: input.content,
      mood: input.mood,
      color_variant: input.color_variant,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as NoteItem;
}

export async function updateNote(
  id: string,
  actor: PartnerKey,
  patch: {
    title?: string;
    content?: string;
    mood?: MascotExpression;
    color_variant?: NoteColorVariant;
    is_pinned?: boolean;
  }
): Promise<NoteItem> {
  const admin = getSupabaseAdmin();
  const isContentEdit =
    patch.title !== undefined ||
    patch.content !== undefined ||
    patch.mood !== undefined ||
    patch.color_variant !== undefined;

  const pool = getMysqlPool();
  if (pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT * FROM notes WHERE id = ? LIMIT 1",
      [id]
    );
    if (rows.length === 0) throw new Error("Catatan tidak ditemukan.");
    const curr = rows[0];
    if (isContentEdit && curr.author_key !== actor) {
      throw new Error("Kamu hanya bisa mengedit catatanmu sendiri.");
    }
    const nextTitle = patch.title !== undefined ? patch.title : String(curr.title || "");
    const nextContent = patch.content !== undefined ? patch.content : String(curr.content || "");
    const nextMood = patch.mood !== undefined ? patch.mood : (curr.mood as MascotExpression);
    const nextColor =
      patch.color_variant !== undefined
        ? patch.color_variant
        : (curr.color_variant as NoteColorVariant);
    const nextPinned =
      patch.is_pinned !== undefined ? patch.is_pinned : Boolean(curr.is_pinned);

    await pool.query(
      "UPDATE notes SET title = ?, content = ?, mood = ?, color_variant = ?, is_pinned = ? WHERE id = ?",
      [nextTitle, nextContent, nextMood, nextColor, nextPinned ? 1 : 0, id]
    );
    return {
      id,
      author_key: curr.author_key as PartnerKey,
      title: nextTitle,
      content: nextContent,
      mood: nextMood,
      color_variant: nextColor,
      is_pinned: nextPinned,
      created_at: new Date(curr.created_at).toISOString(),
      updated_at: new Date().toISOString(),
    };
  }

  if (!admin) {
    const notes = getDemoState().notes;
    const idx = notes.findIndex((n) => n.id === id);
    if (idx === -1) throw new Error("Catatan tidak ditemukan.");
    if (isContentEdit && notes[idx].author_key !== actor) {
      throw new Error("Kamu hanya bisa mengedit catatanmu sendiri.");
    }
    notes[idx] = {
      ...notes[idx],
      ...patch,
      updated_at: new Date().toISOString(),
    };
    return notes[idx];
  }

  const { data: existing, error: fetchErr } = await admin
    .from("notes")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr || !existing) throw new Error("Catatan tidak ditemukan.");
  if (isContentEdit && existing.author_key !== actor) {
    throw new Error("Kamu hanya bisa mengedit catatanmu sendiri.");
  }

  const { data, error } = await admin
    .from("notes")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as NoteItem;
}

export async function deleteNote(id: string, actor: PartnerKey): Promise<void> {
  const pool = getMysqlPool();
  if (pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT author_key FROM notes WHERE id = ? LIMIT 1",
      [id]
    );
    if (rows.length === 0) throw new Error("Catatan tidak ditemukan.");
    if (rows[0].author_key !== actor) {
      throw new Error("Kamu hanya bisa menghapus catatanmu sendiri.");
    }
    await pool.query("DELETE FROM notes WHERE id = ?", [id]);
    return;
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    const state = getDemoState();
    const target = state.notes.find((n) => n.id === id);
    if (!target) throw new Error("Catatan tidak ditemukan.");
    if (target.author_key !== actor) {
      throw new Error("Kamu hanya bisa menghapus catatanmu sendiri.");
    }
    state.notes = state.notes.filter((n) => n.id !== id);
    return;
  }

  const { data: existing } = await admin
    .from("notes")
    .select("author_key")
    .eq("id", id)
    .maybeSingle();

  if (!existing) throw new Error("Catatan tidak ditemukan.");
  if (existing.author_key !== actor) {
    throw new Error("Kamu hanya bisa menghapus catatanmu sendiri.");
  }

  const { error } = await admin.from("notes").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ============================================================
// GALLERY: FOLDERS & PHOTOS (WITH MUTUAL APPROVAL DELETE)
// ============================================================
export async function listGallery(): Promise<{
  folders: FolderItem[];
  photos: PhotoItem[];
}> {
  const pool = getMysqlPool();
  if (pool) {
    const [folderRows] = await pool.query<RowDataPacket[]>(
      "SELECT * FROM folders ORDER BY created_at ASC"
    );
    const [photoRows] = await pool.query<RowDataPacket[]>(
      "SELECT * FROM photos ORDER BY created_at DESC"
    );
    const folders: FolderItem[] = folderRows.map((f) => ({
      id: String(f.id),
      name: String(f.name),
      created_by: f.created_by as PartnerKey,
      delete_requested_by: (f.delete_requested_by || null) as PartnerKey | null,
      delete_requested_at: f.delete_requested_at
        ? new Date(f.delete_requested_at).toISOString()
        : null,
      created_at: new Date(f.created_at).toISOString(),
    }));
    const photos: PhotoItem[] = photoRows.map((p) => ({
      id: String(p.id),
      folder_id: p.folder_id ? String(p.folder_id) : null,
      storage_path: String(p.storage_path),
      url: String(p.storage_path).startsWith("/")
        ? String(p.storage_path)
        : `/${String(p.storage_path)}`,
      caption: String(p.caption || ""),
      taken_at: p.taken_at ? new Date(p.taken_at).toISOString().slice(0, 10) : null,
      uploaded_by: p.uploaded_by as PartnerKey,
      delete_requested_by: (p.delete_requested_by || null) as PartnerKey | null,
      delete_requested_at: p.delete_requested_at
        ? new Date(p.delete_requested_at).toISOString()
        : null,
      created_at: new Date(p.created_at).toISOString(),
    }));
    return { folders, photos };
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    const state = getDemoState();
    const folders = state.folders.map((f) => ({
      ...f,
      photo_count: state.photos.filter((p) => p.folder_id === f.id).length,
    }));
    return { folders, photos: [...state.photos] };
  }

  const [foldersRes, photosRes] = await Promise.all([
    admin.from("folders").select("*").order("created_at", { ascending: true }),
    admin.from("photos").select("*").order("created_at", { ascending: false }),
  ]);

  if (foldersRes.error) throw new Error(foldersRes.error.message);
  if (photosRes.error) throw new Error(photosRes.error.message);

  const rawFolders = (foldersRes.data || []) as FolderItem[];
  const rawPhotos = (photosRes.data || []) as Omit<PhotoItem, "url">[];

  const photos: PhotoItem[] = await Promise.all(
    rawPhotos.map(async (p) => {
      const { data: signed } = await admin.storage
        .from("gallery")
        .createSignedUrl(p.storage_path, 3600);
      return {
        ...p,
        url: signed?.signedUrl || "",
      };
    })
  );

  const folders = rawFolders.map((f) => ({
    ...f,
    photo_count: photos.filter((p) => p.folder_id === f.id).length,
  }));

  return { folders, photos };
}

export async function createFolder(
  name: string,
  createdBy: PartnerKey
): Promise<FolderItem> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Nama folder tidak boleh kosong.");

  const pool = getMysqlPool();
  if (pool) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await pool.query(
      "INSERT INTO folders (id, name, created_by) VALUES (?, ?, ?)",
      [id, trimmed, createdBy]
    );
    return {
      id,
      name: trimmed,
      created_by: createdBy,
      delete_requested_by: null,
      delete_requested_at: null,
      created_at: now,
      photo_count: 0,
    };
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    const item: FolderItem = {
      id: crypto.randomUUID(),
      name: trimmed,
      created_by: createdBy,
      delete_requested_by: null,
      delete_requested_at: null,
      created_at: new Date().toISOString(),
      photo_count: 0,
    };
    getDemoState().folders.push(item);
    return item;
  }

  const { data, error } = await admin
    .from("folders")
    .insert({ name: trimmed, created_by: createdBy })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return { ...(data as FolderItem), photo_count: 0 };
}

export async function handleFolderDeleteAction(
  folderId: string,
  actor: PartnerKey,
  action: MutualDeleteAction,
  options?: { isSolo?: boolean }
): Promise<{ deleted: boolean; folderName: string }> {
  const effectiveAction: MutualDeleteAction =
    options?.isSolo && action === "request" ? "approve" : action;
  const pool = getMysqlPool();
  if (pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT * FROM folders WHERE id = ? LIMIT 1",
      [folderId]
    );
    if (rows.length === 0) throw new Error("Folder tidak ditemukan.");
    const f = rows[0];
    const folder: FolderItem = {
      id: String(f.id),
      name: String(f.name),
      created_by: f.created_by as PartnerKey,
      delete_requested_by: (f.delete_requested_by || null) as PartnerKey | null,
      delete_requested_at: f.delete_requested_at
        ? new Date(f.delete_requested_at).toISOString()
        : null,
      created_at: new Date(f.created_at).toISOString(),
    };
    if (!options?.isSolo) {
      const check = evaluateMutualDelete(folder, actor, effectiveAction);
      if (!check.allowed) throw new Error(check.reason);
    }

    if (effectiveAction === "request") {
      await pool.query(
        "UPDATE folders SET delete_requested_by = ?, delete_requested_at = NOW() WHERE id = ?",
        [actor, folderId]
      );
      return { deleted: false, folderName: folder.name };
    }
    if (effectiveAction === "cancel" || effectiveAction === "reject") {
      await pool.query(
        "UPDATE folders SET delete_requested_by = NULL, delete_requested_at = NULL WHERE id = ?",
        [folderId]
      );
      return { deleted: false, folderName: folder.name };
    }
    await pool.query("DELETE FROM folders WHERE id = ?", [folderId]);
    return { deleted: true, folderName: folder.name };
  }

  const admin = getSupabaseAdmin();

  if (!admin) {
    const state = getDemoState();
    const folder = state.folders.find((f) => f.id === folderId);
    if (!folder) throw new Error("Folder tidak ditemukan.");

    if (!options?.isSolo) {
      const check = evaluateMutualDelete(folder, actor, effectiveAction);
      if (!check.allowed) throw new Error(check.reason);
    }

    if (effectiveAction === "request") {
      folder.delete_requested_by = actor;
      folder.delete_requested_at = new Date().toISOString();
      return { deleted: false, folderName: folder.name };
    }
    if (effectiveAction === "cancel" || effectiveAction === "reject") {
      folder.delete_requested_by = null;
      folder.delete_requested_at = null;
      return { deleted: false, folderName: folder.name };
    }
    // approve / solo delete
    state.photos = state.photos.filter((p) => p.folder_id !== folderId);
    state.folders = state.folders.filter((f) => f.id !== folderId);
    return { deleted: true, folderName: folder.name };
  }

  const { data: folder } = await admin
    .from("folders")
    .select("*")
    .eq("id", folderId)
    .maybeSingle();

  if (!folder) throw new Error("Folder tidak ditemukan.");

  if (!options?.isSolo) {
    const check = evaluateMutualDelete(folder as FolderItem, actor, effectiveAction);
    if (!check.allowed) throw new Error(check.reason);
  }

  if (effectiveAction === "request") {
    const { error } = await admin
      .from("folders")
      .update({
        delete_requested_by: actor,
        delete_requested_at: new Date().toISOString(),
      })
      .eq("id", folderId);
    if (error) throw new Error(error.message);
    return { deleted: false, folderName: folder.name };
  }

  if (effectiveAction === "cancel" || effectiveAction === "reject") {
    const { error } = await admin
      .from("folders")
      .update({ delete_requested_by: null, delete_requested_at: null })
      .eq("id", folderId);
    if (error) throw new Error(error.message);
    return { deleted: false, folderName: folder.name };
  }

  // approve: remove all storage files inside folder first, then delete folder row (cascades photos)
  const { data: folderPhotos } = await admin
    .from("photos")
    .select("storage_path")
    .eq("folder_id", folderId);

  const paths = (folderPhotos || []).map((p) => p.storage_path).filter(Boolean);
  if (paths.length > 0) {
    await admin.storage.from("gallery").remove(paths);
  }

  const { error } = await admin.from("folders").delete().eq("id", folderId);
  if (error) throw new Error(error.message);
  return { deleted: true, folderName: folder.name };
}

export async function uploadPhoto(input: {
  buffer: Buffer;
  contentType: string;
  ext: string;
  folderId: string | null;
  caption: string;
  takenAt: string | null;
  uploadedBy: PartnerKey;
}): Promise<PhotoItem> {
  const pool = getMysqlPool();
  const now = new Date().toISOString();
  if (pool) {
    const id = crypto.randomUUID();
    const filename = `${Date.now()}-${id}.${input.ext}`;
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });
    await fs.writeFile(path.join(uploadsDir, filename), input.buffer);
    const storagePath = `/uploads/${filename}`;

    await pool.query(
      "INSERT INTO photos (id, folder_id, storage_path, caption, taken_at, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)",
      [
        id,
        input.folderId || null,
        storagePath,
        input.caption.trim(),
        input.takenAt || now.slice(0, 10),
        input.uploadedBy,
      ]
    );
    return {
      id,
      folder_id: input.folderId || null,
      storage_path: storagePath,
      url: storagePath,
      caption: input.caption.trim(),
      taken_at: input.takenAt || now.slice(0, 10),
      uploaded_by: input.uploadedBy,
      delete_requested_by: null,
      delete_requested_at: null,
      created_at: now,
    };
  }

  const admin = getSupabaseAdmin();

  if (!admin) {
    const dataUrl = `data:${input.contentType};base64,${input.buffer.toString("base64")}`;
    const item: PhotoItem = {
      id: crypto.randomUUID(),
      folder_id: input.folderId,
      storage_path: `demo/${Date.now()}.${input.ext}`,
      url: dataUrl,
      caption: input.caption.trim(),
      taken_at: input.takenAt || now.slice(0, 10),
      uploaded_by: input.uploadedBy,
      delete_requested_by: null,
      delete_requested_at: null,
      created_at: now,
    };
    getDemoState().photos.unshift(item);
    return item;
  }

  const filePath = `${input.uploadedBy}/${Date.now()}-${crypto.randomUUID()}.${input.ext}`;
  const { error: uploadErr } = await admin.storage
    .from("gallery")
    .upload(filePath, input.buffer, {
      contentType: input.contentType,
      upsert: false,
    });

  if (uploadErr) throw new Error(uploadErr.message);

  const { data, error } = await admin
    .from("photos")
    .insert({
      folder_id: input.folderId || null,
      storage_path: filePath,
      caption: input.caption.trim(),
      taken_at: input.takenAt || null,
      uploaded_by: input.uploadedBy,
    })
    .select("*")
    .single();

  if (error) {
    await admin.storage.from("gallery").remove([filePath]);
    throw new Error(error.message);
  }

  const { data: signed } = await admin.storage
    .from("gallery")
    .createSignedUrl(filePath, 3600);

  return {
    ...(data as Omit<PhotoItem, "url">),
    url: signed?.signedUrl || "",
  };
}

export async function handlePhotoDeleteAction(
  photoId: string,
  actor: PartnerKey,
  action: MutualDeleteAction,
  options?: { isSolo?: boolean }
): Promise<{ deleted: boolean; caption: string }> {
  const effectiveAction: MutualDeleteAction =
    options?.isSolo && action === "request" ? "approve" : action;
  const pool = getMysqlPool();
  if (pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT * FROM photos WHERE id = ? LIMIT 1",
      [photoId]
    );
    if (rows.length === 0) throw new Error("Foto tidak ditemukan.");
    const p = rows[0];
    const photo: PhotoItem = {
      id: String(p.id),
      folder_id: p.folder_id ? String(p.folder_id) : null,
      storage_path: String(p.storage_path),
      url: String(p.storage_path),
      caption: String(p.caption || ""),
      taken_at: p.taken_at ? new Date(p.taken_at).toISOString().slice(0, 10) : null,
      uploaded_by: p.uploaded_by as PartnerKey,
      delete_requested_by: (p.delete_requested_by || null) as PartnerKey | null,
      delete_requested_at: p.delete_requested_at
        ? new Date(p.delete_requested_at).toISOString()
        : null,
      created_at: new Date(p.created_at).toISOString(),
    };
    if (!options?.isSolo) {
      const check = evaluateMutualDelete(photo, actor, effectiveAction);
      if (!check.allowed) throw new Error(check.reason);
    }

    if (effectiveAction === "request") {
      await pool.query(
        "UPDATE photos SET delete_requested_by = ?, delete_requested_at = NOW() WHERE id = ?",
        [actor, photoId]
      );
      return { deleted: false, caption: photo.caption };
    }
    if (effectiveAction === "cancel" || effectiveAction === "reject") {
      await pool.query(
        "UPDATE photos SET delete_requested_by = NULL, delete_requested_at = NULL WHERE id = ?",
        [photoId]
      );
      return { deleted: false, caption: photo.caption };
    }
    await pool.query("DELETE FROM photos WHERE id = ?", [photoId]);
    if (photo.storage_path.startsWith("/uploads/")) {
      await fs
        .unlink(path.join(process.cwd(), "public", photo.storage_path))
        .catch(() => {});
    }
    return { deleted: true, caption: photo.caption };
  }

  const admin = getSupabaseAdmin();

  if (!admin) {
    const state = getDemoState();
    const photo = state.photos.find((p) => p.id === photoId);
    if (!photo) throw new Error("Foto tidak ditemukan.");

    if (!options?.isSolo) {
      const check = evaluateMutualDelete(photo, actor, effectiveAction);
      if (!check.allowed) throw new Error(check.reason);
    }

    if (effectiveAction === "request") {
      photo.delete_requested_by = actor;
      photo.delete_requested_at = new Date().toISOString();
      return { deleted: false, caption: photo.caption || "foto kenangan" };
    }
    if (effectiveAction === "cancel" || effectiveAction === "reject") {
      photo.delete_requested_by = null;
      photo.delete_requested_at = null;
      return { deleted: false, caption: photo.caption || "foto kenangan" };
    }
    state.photos = state.photos.filter((p) => p.id !== photoId);
    return { deleted: true, caption: photo.caption || "foto kenangan" };
  }

  const { data: photo } = await admin
    .from("photos")
    .select("*")
    .eq("id", photoId)
    .maybeSingle();

  if (!photo) throw new Error("Foto tidak ditemukan.");

  if (!options?.isSolo) {
    const check = evaluateMutualDelete(photo as PhotoItem, actor, effectiveAction);
    if (!check.allowed) throw new Error(check.reason);
  }

  if (effectiveAction === "request") {
    const { error } = await admin
      .from("photos")
      .update({
        delete_requested_by: actor,
        delete_requested_at: new Date().toISOString(),
      })
      .eq("id", photoId);
    if (error) throw new Error(error.message);
    return { deleted: false, caption: photo.caption || "foto kenangan" };
  }

  if (effectiveAction === "cancel" || effectiveAction === "reject") {
    const { error } = await admin
      .from("photos")
      .update({ delete_requested_by: null, delete_requested_at: null })
      .eq("id", photoId);
    if (error) throw new Error(error.message);
    return { deleted: false, caption: photo.caption || "foto kenangan" };
  }

  // approve
  if (photo.storage_path) {
    await admin.storage.from("gallery").remove([photo.storage_path]);
  }
  const { error } = await admin.from("photos").delete().eq("id", photoId);
  if (error) throw new Error(error.message);
  return { deleted: true, caption: photo.caption || "foto kenangan" };
}

// ============================================================
// PINGS (EFEK KANGEN / EMOJI)
// ============================================================
export async function listRecentPings(): Promise<PingItem[]> {
  const pool = getMysqlPool();
  if (pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT id, sender_key, emoji, label, expression, created_at FROM pings ORDER BY created_at DESC LIMIT 20"
    );
    return rows.map((r) => ({
      id: String(r.id),
      sender_key: r.sender_key as PartnerKey,
      emoji: String(r.emoji),
      label: String(r.label),
      expression: (r.expression || "03-kangen") as MascotExpression,
      created_at: new Date(r.created_at).toISOString(),
    }));
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return getDemoState().pings.slice(0, 10);
  }
  const { data, error } = await admin
    .from("pings")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw new Error(error.message);
  return (data || []) as PingItem[];
}

export async function createPing(input: {
  sender_key: PartnerKey;
  emoji: string;
  label: string;
  expression: MascotExpression;
}): Promise<PingItem> {
  const pool = getMysqlPool();
  const now = new Date().toISOString();
  if (pool) {
    const id = crypto.randomUUID();
    await pool.query(
      "INSERT INTO pings (id, sender_key, emoji, label, expression) VALUES (?, ?, ?, ?, ?)",
      [id, input.sender_key, input.emoji, input.label, input.expression]
    );
    return {
      id,
      sender_key: input.sender_key,
      emoji: input.emoji,
      label: input.label,
      expression: input.expression,
      created_at: now,
    };
  }

  const admin = getSupabaseAdmin();

  if (!admin) {
    const item: PingItem = {
      id: crypto.randomUUID(),
      sender_key: input.sender_key,
      emoji: input.emoji,
      label: input.label,
      expression: input.expression,
      created_at: now,
    };
    getDemoState().pings.unshift(item);
    return item;
  }

  const { data, error } = await admin
    .from("pings")
    .insert({
      sender_key: input.sender_key,
      emoji: input.emoji,
      label: input.label,
      expression: input.expression,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as PingItem;
}

// ============================================================
// PUSH SUBSCRIPTIONS
// ============================================================
export async function upsertPushSubscription(input: {
  partner_key: PartnerKey;
  endpoint: string;
  p256dh: string;
  auth: string;
}): Promise<void> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    const state = getDemoState();
    state.pushSubscriptions = state.pushSubscriptions.filter(
      (s) => s.endpoint !== input.endpoint
    );
    state.pushSubscriptions.push({
      id: crypto.randomUUID(),
      ...input,
      created_at: new Date().toISOString(),
    });
    return;
  }

  const { error } = await admin.from("push_subscriptions").upsert(
    {
      partner_key: input.partner_key,
      endpoint: input.endpoint,
      p256dh: input.p256dh,
      auth: input.auth,
    },
    { onConflict: "endpoint" }
  );
  if (error) throw new Error(error.message);
}

export async function listPushSubscriptions(
  partnerKey: PartnerKey
): Promise<PushSubscriptionRecord[]> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return getDemoState().pushSubscriptions.filter(
      (s) => s.partner_key === partnerKey
    );
  }
  const { data } = await admin
    .from("push_subscriptions")
    .select("*")
    .eq("partner_key", partnerKey);
  return (data || []) as PushSubscriptionRecord[];
}

export async function deletePushSubscriptionByEndpoint(
  endpoint: string
): Promise<void> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    const state = getDemoState();
    state.pushSubscriptions = state.pushSubscriptions.filter(
      (s) => s.endpoint !== endpoint
    );
    return;
  }
  await admin.from("push_subscriptions").delete().eq("endpoint", endpoint);
}

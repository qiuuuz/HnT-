"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  Check,
  FolderOpen,
  FolderPlus,
  ImagePlus,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { useCouple } from "@/components/CoupleContext";
import { InteractiveMascot } from "@/components/InteractiveMascot";
import type { MutualDeleteAction } from "@/lib/mutual-delete";
import type { FolderItem, PhotoItem } from "@/types";

async function compressImageIfNeeded(file: File): Promise<File> {
  if (file.type === "image/gif" || file.size < 900 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.86)
    );
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), {
      type: "image/jpeg",
    });
  } catch {
    return file;
  }
}

export function GalleryView() {
  const { profile, onGalleryChanged, refreshPendingCount } = useCouple();
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFolderId, setSelectedFolderId] = useState<string>("all");

  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);
  const [uploadCaption, setUploadCaption] = useState("");
  const [uploadFolderId, setUploadFolderId] = useState<string>("");
  const [uploadDate, setUploadDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<PhotoItem | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchGallery = useCallback(async () => {
    try {
      const res = await fetch("/api/gallery", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        folders: FolderItem[];
        photos: PhotoItem[];
      };
      setFolders(data.folders || []);
      setPhotos(data.photos || []);
      setLightboxPhoto((curr) =>
        curr ? (data.photos || []).find((p) => p.id === curr.id) || null : null
      );
      await refreshPendingCount();
    } finally {
      setLoading(false);
    }
  }, [refreshPendingCount]);

  useEffect(() => {
    fetchGallery();
    return onGalleryChanged(fetchGallery);
  }, [fetchGallery, onGalleryChanged]);

  async function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!newFolderName.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/gallery/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newFolderName.trim() }),
      });
      const data = (await res.json()) as { error?: string; folder?: FolderItem };
      if (!res.ok) {
        setError(data.error || "Gagal membuat folder.");
        return;
      }
      setNewFolderName("");
      setFolderModalOpen(false);
      await fetchGallery();
      if (data.folder) setSelectedFolderId(data.folder.id);
    } finally {
      setBusy(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFile(file);
    setUploadPreview(URL.createObjectURL(file));
    setError(null);
  }

  async function handleUploadPhoto(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile || busy) return;
    setBusy(true);
    setError(null);
    try {
      const compressed = await compressImageIfNeeded(uploadFile);
      const fd = new FormData();
      fd.append("file", compressed);
      fd.append("caption", uploadCaption);
      fd.append("folderId", uploadFolderId);
      fd.append("takenAt", uploadDate);

      const res = await fetch("/api/gallery/photos", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Gagal mengunggah foto.");
        return;
      }

      setUploadFile(null);
      setUploadPreview(null);
      setUploadCaption("");
      setUploadModalOpen(false);
      await fetchGallery();
    } finally {
      setBusy(false);
    }
  }

  async function runPhotoDeleteAction(photoId: string, action: MutualDeleteAction) {
    setBusy(true);
    try {
      const res = await fetch(`/api/gallery/photos/${photoId}/delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || "Gagal memproses permintaan.");
      }
      await fetchGallery();
    } finally {
      setBusy(false);
    }
  }

  async function runFolderDeleteAction(
    folderId: string,
    action: MutualDeleteAction
  ) {
    setBusy(true);
    try {
      const res = await fetch(`/api/gallery/folders/${folderId}/delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || "Gagal memproses permintaan folder.");
      } else if (action === "approve" && selectedFolderId === folderId) {
        setSelectedFolderId("all");
      }
      await fetchGallery();
    } finally {
      setBusy(false);
    }
  }

  const isSolo = profile.isPaired === false;

  const incomingFolderRequests = isSolo
    ? []
    : folders.filter(
        (f) => f.delete_requested_by && f.delete_requested_by !== profile.partnerKey
      );
  const incomingPhotoRequests = isSolo
    ? []
    : photos.filter(
        (p) => p.delete_requested_by && p.delete_requested_by !== profile.partnerKey
      );
  const hasIncomingRequests =
    !isSolo && (incomingFolderRequests.length > 0 || incomingPhotoRequests.length > 0);

  const activeFolder = folders.find((f) => f.id === selectedFolderId) || null;
  const visiblePhotos =
    selectedFolderId === "all"
      ? photos
      : photos.filter((p) => p.folder_id === selectedFolderId);

  return (
    <div className="space-y-9 pb-16">
      {/* Airy Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="pill-well-lily inline-block px-3.5 py-1 text-[11px] font-semibold text-[#9c4c61]">
            {isSolo ? "Album Ber-folder" : "Persetujuan Bersama"}
          </span>
          <h1 className="font-display mt-3 text-3xl font-bold text-[#181617] sm:text-4xl">
            {isSolo ? "Galeri Pribadi" : "Galeri Berdua"}
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[#5f5b58]">
            {isSolo
              ? "Simpan dan kelompokkan fotomu dalam folder. Saat nanti terhubung dengan pasangan, fitur persetujuan hapus bersama otomatis aktif."
              : "Kelompokkan foto ke dalam folder kategori. Menghapus foto atau folder butuh persetujuan bersama."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setFolderModalOpen(true);
            }}
            className="pill-white inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm"
          >
            <FolderPlus className="h-4 w-4" />
            Folder Baru
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setUploadFolderId(selectedFolderId === "all" ? "" : selectedFolderId);
              setUploadModalOpen(true);
            }}
            className="pill-lily inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm"
          >
            <ImagePlus className="h-4 w-4" />
            Tambah Foto
          </button>
        </div>
      </div>

      {/* Incoming Mutual-Delete Approval Banner */}
      {hasIncomingRequests && (
        <div className="clay-tray-lily">
          <div className="clay-surface flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <InteractiveMascot
              mode={profile.partnerRole}
              expression="06-sad"
              size="sm"
              interactive={false}
            />
            <div className="flex-1">
              <p className="font-display flex items-center gap-1.5 text-sm font-bold text-[#111111]">
                <ShieldAlert className="h-4 w-4 text-[#a1465c]" />
                {profile.partnerName} minta persetujuan hapus
              </p>
              <p className="mt-0.5 text-xs text-[#5c5954]">
                Item hanya terhapus permanen jika kamu klik Setuju Hapus.
              </p>

              <div className="mt-3 space-y-2">
                {incomingFolderRequests.map((folder) => (
                  <div
                    key={folder.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#faf9f6] px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-semibold text-[#111111]">
                      📁 Folder &ldquo;{folder.name}&rdquo; ({folder.photo_count || 0} foto)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => runFolderDeleteAction(folder.id, "reject")}
                        className="clay-btn-stone px-3 py-1.5 text-xs"
                      >
                        Simpan Aja
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => runFolderDeleteAction(folder.id, "approve")}
                        className="clay-btn-primary px-3 py-1.5 text-xs"
                      >
                        Setuju Hapus
                      </button>
                    </div>
                  </div>
                ))}

                {incomingPhotoRequests.map((photo) => (
                  <div
                    key={photo.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#faf9f6] px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <img
                        src={photo.url}
                        alt={photo.caption || "Foto"}
                        className="h-10 w-10 rounded-lg object-cover"
                      />
                      <span className="font-semibold text-[#111111]">
                        {photo.caption || "Foto kenangan"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => runPhotoDeleteAction(photo.id, "reject")}
                        className="clay-btn-stone px-3 py-1.5 text-xs"
                      >
                        Simpan Aja
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => runPhotoDeleteAction(photo.id, "approve")}
                        className="clay-btn-primary px-3 py-1.5 text-xs"
                      >
                        Setuju Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clay Folder Category Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedFolderId("all")}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
            selectedFolderId === "all"
              ? "bg-[#f3c6d3] text-[#111111]"
              : "bg-[#f5f3ee] text-[#5c5954] hover:bg-[#eae7df] hover:text-[#111111]"
          }`}
        >
          <FolderOpen className="h-3.5 w-3.5" />
          Semua Foto ({photos.length})
        </button>

        {folders.map((folder) => {
          const active = selectedFolderId === folder.id;
          const pending = Boolean(folder.delete_requested_by);
          return (
            <button
              key={folder.id}
              type="button"
              onClick={() => setSelectedFolderId(folder.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "bg-[#f3c6d3] text-[#111111]"
                  : "bg-[#f5f3ee] text-[#5c5954] hover:bg-[#eae7df] hover:text-[#111111]"
              }`}
            >
              <span>📁 {folder.name}</span>
              <span className="font-mono-code text-[11px] opacity-70">
                {folder.photo_count || 0}
              </span>
              {pending && <AlertCircle className="h-3.5 w-3.5 text-[#a1465c]" />}
            </button>
          );
        })}
      </div>

      {/* Active Folder Action Bar */}
      {activeFolder && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ece9e2] bg-[#faf9f6] px-4 py-3 text-xs">
          <div>
            <span className="font-bold text-[#111111]">
              Folder: {activeFolder.name}
            </span>
            {activeFolder.delete_requested_by && (
              <span className="ml-2 rounded-lg bg-[#fdf2f5] px-2.5 py-0.5 font-semibold text-[#a1465c]">
                {activeFolder.delete_requested_by === profile.partnerKey
                  ? `Menunggu persetujuan ${profile.partnerName}`
                  : `${profile.partnerName} minta hapus folder ini`}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isSolo ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  runFolderDeleteAction(activeFolder.id, "request");
                  setSelectedFolderId("all");
                }}
                className="pill-white inline-flex items-center gap-1.5 px-4 py-2 text-xs text-[#a1465c]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus Folder
              </button>
            ) : !activeFolder.delete_requested_by ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => runFolderDeleteAction(activeFolder.id, "request")}
                className="pill-white inline-flex items-center gap-1.5 px-4 py-2 text-xs text-[#a1465c]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Ajukan Hapus Folder
              </button>
            ) : activeFolder.delete_requested_by === profile.partnerKey ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => runFolderDeleteAction(activeFolder.id, "cancel")}
                className="pill-white px-4 py-2 text-xs"
              >
                Batalkan Permintaan
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runFolderDeleteAction(activeFolder.id, "reject")}
                  className="pill-white px-4 py-2 text-xs"
                >
                  Simpan Aja
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runFolderDeleteAction(activeFolder.id, "approve")}
                  className="pill-lily px-4 py-2 text-xs"
                >
                  Setuju Hapus
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Clean Clay Photo Grid */}
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="aspect-[4/5] animate-pulse rounded-2xl border border-[#ece9e2] bg-[#f7f6f2]"
            />
          ))}
        </div>
      ) : visiblePhotos.length === 0 ? (
        <div className="clay-surface flex flex-col items-center px-6 py-16 text-center">
          <InteractiveMascot
            mode={isSolo ? profile.role : "couple"}
            size="md"
            initialBubble={
              isSolo
                ? "Yuk simpan foto kenanganmu di sini!"
                : "Yuk simpan foto kenangan berdua di sini!"
            }
          />
          <p className="font-display mt-4 text-lg font-bold text-[#181617]">
            Belum ada foto di folder ini
          </p>
          <p className="mt-1 text-xs text-[#6e6a64]">
            {isSolo
              ? 'Klik "Tambah Foto" untuk mulai mengisi albummu.'
              : 'Klik "Tambah Foto" untuk mulai mengisi album kalian.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5">
          {visiblePhotos.map((photo) => {
            const uploaderName =
              photo.uploaded_by === profile.partnerKey
                ? profile.name
                : profile.partnerName;
            const pendingDelete = Boolean(photo.delete_requested_by);

            return (
              <motion.button
                key={photo.id}
                type="button"
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -3 }}
                onClick={() => setLightboxPhoto(photo)}
                className="clay-surface group overflow-hidden p-2.5 text-left transition-shadow hover:shadow-[0_14px_34px_rgba(17,17,17,0.08)]"
              >
                <div className="relative aspect-square overflow-hidden rounded-xl bg-[#f5f3ee]">
                  <img
                    src={photo.url}
                    alt={photo.caption || "Kenangan kita"}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  {pendingDelete && (
                    <div className="absolute inset-x-2 bottom-2 rounded-lg bg-[#111111]/85 px-2.5 py-1 text-center text-[10px] font-semibold text-white">
                      Menunggu persetujuan hapus
                    </div>
                  )}
                </div>

                <div className="px-1 pb-1 pt-3">
                  <p className="line-clamp-2 text-sm font-semibold text-[#111111]">
                    {photo.caption || "Momen manis kita 🌸"}
                  </p>
                  <p className="mt-1 flex items-center justify-between text-[11px] text-[#7a7670]">
                    <span>{uploaderName}</span>
                    {photo.taken_at && (
                      <span className="font-mono-code text-[10px]">
                        {photo.taken_at}
                      </span>
                    )}
                  </p>
                </div>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Create Folder Modal */}
      <AnimatePresence>
        {folderModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onSubmit={handleCreateFolder}
              className="clay-tray w-full max-w-sm"
            >
              <div className="clay-surface p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-[#111111]">
                    Buat Folder Kategori
                  </h2>
                  <button
                    type="button"
                    onClick={() => setFolderModalOpen(false)}
                    className="rounded-lg p-1 text-[#6e6a64] hover:bg-[#f5f3ee]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <input
                  type="text"
                  required
                  maxLength={60}
                  placeholder="Misal: Kencan Kopi, Liburan, Random..."
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  className="mt-4 w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-4 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
                {error && (
                  <p className="mt-2 text-xs font-semibold text-[#a1465c]">{error}</p>
                )}
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setFolderModalOpen(false)}
                    className="clay-btn-stone px-4 py-2 text-xs"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy || !newFolderName.trim()}
                    className="clay-btn-primary px-5 py-2 text-xs disabled:opacity-50"
                  >
                    {busy ? "Membuat..." : "Simpan Folder"}
                  </button>
                </div>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Upload Photo Modal */}
      <AnimatePresence>
        {uploadModalOpen && (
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
              onSubmit={handleUploadPhoto}
              className="clay-tray w-full max-w-md"
            >
              <div className="clay-surface p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-[#111111]">
                    Tambah Foto Kenangan
                  </h2>
                  <button
                    type="button"
                    onClick={() => setUploadModalOpen(false)}
                    className="rounded-lg p-1 text-[#6e6a64] hover:bg-[#f5f3ee]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-4 space-y-3.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[#dfd9cf] bg-[#faf9f6] p-4 text-center transition-colors hover:border-[#111111]"
                  >
                    {uploadPreview ? (
                      <img
                        src={uploadPreview}
                        alt="Preview"
                        className="max-h-52 rounded-xl object-contain"
                      />
                    ) : (
                      <div className="py-5">
                        <ImagePlus className="mx-auto h-7 w-7 text-[#5c5954]" />
                        <p className="mt-2 text-xs font-semibold text-[#111111]">
                          Pilih foto dari HP atau laptop
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#7a7670]">
                          JPG, PNG, WebP — otomatis dikompres biar cepat
                        </p>
                      </div>
                    )}
                  </button>

                  <input
                    type="text"
                    placeholder="Tulis caption (opsional)"
                    value={uploadCaption}
                    onChange={(e) => setUploadCaption(e.target.value)}
                    maxLength={200}
                    className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-4 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />

                  <div className="grid grid-cols-2 gap-2.5">
                    <select
                      value={uploadFolderId}
                      onChange={(e) => setUploadFolderId(e.target.value)}
                      className="rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-3 py-2 text-xs font-semibold text-[#111111] focus:border-[#111111] focus:outline-none"
                    >
                      <option value="">Tanpa Folder</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          📁 {f.name}
                        </option>
                      ))}
                    </select>

                    <input
                      type="date"
                      value={uploadDate}
                      onChange={(e) => setUploadDate(e.target.value)}
                      className="rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-3 py-2 text-xs font-semibold text-[#111111] focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  {error && (
                    <p className="text-xs font-semibold text-[#a1465c]">{error}</p>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setUploadModalOpen(false)}
                      className="clay-btn-stone px-4 py-2 text-xs"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={busy || !uploadFile}
                      className="clay-btn-primary px-5 py-2 text-xs disabled:opacity-50"
                    >
                      {busy ? "Mengunggah..." : "Simpan Foto"}
                    </button>
                  </div>
                </div>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxPhoto(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="clay-tray w-full max-w-lg"
            >
              <div className="clay-surface p-4 sm:p-5">
                <div className="relative overflow-hidden rounded-xl bg-[#f5f3ee]">
                  <img
                    src={lightboxPhoto.url}
                    alt={lightboxPhoto.caption || "Foto"}
                    className="max-h-[58dvh] w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setLightboxPhoto(null)}
                    className="absolute right-3 top-3 rounded-xl bg-white/95 p-1.5 text-[#111111] shadow"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 px-1">
                  <p className="font-display text-lg font-bold text-[#181617]">
                    {lightboxPhoto.caption ||
                      (isSolo ? "Momen manis 🌸" : "Momen manis kita 🌸")}
                  </p>
                  <p className="mt-1 text-xs text-[#6e6a64]">
                    Diunggah oleh{" "}
                    <strong className="text-[#181617]">
                      {lightboxPhoto.uploaded_by === profile.partnerKey
                        ? profile.name
                        : profile.partnerName}
                    </strong>
                    {lightboxPhoto.taken_at ? ` · ${lightboxPhoto.taken_at}` : ""}
                  </p>

                  {/* Delete Controls (Direct in Solo Mode, Mutual-Approval in Couple Mode) */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#efeae4] pt-4">
                    {isSolo ? (
                      <>
                        <span className="text-[11px] text-[#7a7670]">
                          Mode Solo · bisa langsung dihapus
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runPhotoDeleteAction(lightboxPhoto.id, "request")
                          }
                          className="pill-white inline-flex items-center gap-1.5 px-4 py-2 text-xs text-[#a1465c]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus Foto
                        </button>
                      </>
                    ) : !lightboxPhoto.delete_requested_by ? (
                      <>
                        <span className="text-[11px] text-[#7a7670]">
                          Hapus foto butuh persetujuan berdua
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runPhotoDeleteAction(lightboxPhoto.id, "request")
                          }
                          className="pill-white inline-flex items-center gap-1.5 px-4 py-2 text-xs text-[#a1465c]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Ajukan Hapus
                        </button>
                      </>
                    ) : lightboxPhoto.delete_requested_by === profile.partnerKey ? (
                      <>
                        <span className="text-xs font-semibold text-[#a1465c]">
                          Menunggu persetujuan {profile.partnerName}...
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runPhotoDeleteAction(lightboxPhoto.id, "cancel")
                          }
                          className="pill-white px-4 py-2 text-xs"
                        >
                          Batalkan Permintaan
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="text-xs font-semibold text-[#a1465c]">
                          {profile.partnerName} mengajukan hapus foto ini
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runPhotoDeleteAction(lightboxPhoto.id, "reject")
                            }
                            className="pill-white px-4 py-2 text-xs"
                          >
                            Simpan Aja
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runPhotoDeleteAction(lightboxPhoto.id, "approve")
                            }
                            className="pill-lily inline-flex items-center gap-1 px-4 py-2 text-xs"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Setuju Hapus
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

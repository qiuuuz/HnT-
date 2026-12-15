export interface MascotAssetSpecItem {
  filename: string;
  label: string;
  usage: string;
}

export const SELF_MASCOT_RULES = [
  "Format file wajib PNG atau WebP dengan latar belakang transparan (alpha channel).",
  "Ukuran kanvas konsisten 1:1 (disarankan 64×64 px atau 128×128 px, pixel-art rapi tanpa blur).",
  "Untuk semua frame animasi, karakter WAJIB menghadap ke KANAN secara default (sistem membalik otomatis saat berjalan ke kiri).",
  "Posisi kaki karakter menyentuh batas bawah kanvas agar rapi saat berdiri & berjalan di atas kartu UI.",
  "Nama file harus persis mengikuti daftar di bawah agar sistem langsung mengenali tiap ekspresi dan gerakan.",
];

export const MASCOT_EXPRESSION_SPECS: MascotAssetSpecItem[] = [
  { filename: "01-happy.png", label: "Senang", usage: "Ekspresi default & sapaan awal" },
  { filename: "02-love.png", label: "Sayang", usage: "Saat kirim sinyal sayang / catatan romantis" },
  { filename: "03-kangen.png", label: "Kangen", usage: "Saat kirim efek kangen ke pasangan" },
  { filename: "04-laugh.png", label: "Ketawa", usage: "Respon lucu / bercanda" },
  { filename: "05-shy.png", label: "Malu / Tersipu", usage: "Saat menerima sinyal kangen atau peluk" },
  { filename: "06-sad.png", label: "Sedih", usage: "Saat menunggu pasangan / sinyal sedih" },
  { filename: "07-angry.png", label: "Ngambek Lucu", usage: "Ekspresi ngambek ringan" },
  { filename: "08-surprised.png", label: "Kaget", usage: "Saat AI Pet mendengarkan suara / baru merespon" },
  { filename: "09-excited.png", label: "Semangat", usage: "Saat kirim semangat atau milestone tercapai" },
  { filename: "10-sleepy.png", label: "Ngantuk", usage: "Saat kirim sinyal istirahat / malam hari" },
  { filename: "11-wink.png", label: "Kedip (Wink)", usage: "Ekspresi genit & ceria otomatis" },
  { filename: "12-kiss.png", label: "Cium (Kiss)", usage: "Saat kirim sinyal peluk / cium" },
  { filename: "13-cool.png", label: "Keren (Cool)", usage: "Gaya santai di halaman utama" },
  { filename: "14-confused.png", label: "Bingung", usage: "Saat memikirkan jawaban atau membaca" },
  { filename: "15-hungry.png", label: "Laper", usage: "Saat kode ajak makan bareng" },
  { filename: "16-silly.png", label: "Iseng (Silly)", usage: "Ekspresi jail & bercanda" },
  { filename: "17-proud.png", label: "Bangga", usage: "Saat melihat foto galeri atau pencapaian" },
  { filename: "18-nervous.png", label: "Deg-degan", usage: "Ekspresi salah tingkah" },
  { filename: "19-crying.png", label: "Mewek Kangen", usage: "Saat sangat kangen" },
  { filename: "20-bliss.png", label: "Bahagia Penuh", usage: "Ekspresi puncak bahagia bersama" },
];

export const MASCOT_ANIMATION_SPECS: MascotAssetSpecItem[] = [
  { filename: "01-idle.png", label: "Diam / Berdiri", usage: "Pose berdiri santai di atas kartu UI" },
  { filename: "02-walk-1.png", label: "Jalan Frame 1", usage: "Langkah awal berjalan (hadap kanan)" },
  { filename: "03-walk-2.png", label: "Jalan Frame 2", usage: "Langkah tengah berjalan" },
  { filename: "04-walk-3.png", label: "Jalan Frame 3", usage: "Langkah akhir siklus jalan" },
  { filename: "05-jump.png", label: "Melompat", usage: "Saat melompat antar kartu / elemen web" },
  { filename: "06-fall.png", label: "Jatuh / Turun", usage: "Saat melayang turun terkena gravitasi" },
  { filename: "07-climb-1.png", label: "Memanjat 1", usage: "Frame 1 memanjat tepi layar/kartu" },
  { filename: "08-climb-2.png", label: "Memanjat 2", usage: "Frame 2 memanjat" },
  { filename: "09-climb-3.png", label: "Memanjat 3", usage: "Frame 3 memanjat" },
  { filename: "10-climb-4.png", label: "Memanjat 4", usage: "Frame 4 memanjat" },
  { filename: "11-wave-1.png", label: "Melambai 1", usage: "Menyapa user / pasangan (pose 1)" },
  { filename: "12-wave-2.png", label: "Melambai 2", usage: "Menyapa user / pasangan (pose 2)" },
  { filename: "13-sit.png", label: "Duduk Santai", usage: "Duduk manis di tepi kartu / membaca catatan" },
];

export function buildMascotGuidelineText(): string {
  const lines: string[] = [
    "=== PANDUAN & KETENTUAN PEMBUATAN MASKOT SENDIRI (HnT) ===",
    "",
    "1. KETENTUAN TEKNIS:",
    ...SELF_MASCOT_RULES.map((r, i) => `   ${i + 1}. ${r}`),
    "",
    `2. DAFTAR 20 EKSPRESI (Folder: expressions/ — Total ${MASCOT_EXPRESSION_SPECS.length} file):`,
    ...MASCOT_EXPRESSION_SPECS.map(
      (e) => `   - ${e.filename.padEnd(18)} | ${e.label} (${e.usage})`
    ),
    "",
    `3. DAFTAR 13 FRAME ANIMASI SHIMEJI (Folder: animations/ — Total ${MASCOT_ANIMATION_SPECS.length} file):`,
    ...MASCOT_ANIMATION_SPECS.map(
      (a) => `   - ${a.filename.padEnd(18)} | ${a.label} (${a.usage})`
    ),
    "",
    "Catatan: Upload semua file sekaligus di halaman Profil -> Maskot Karakter -> Pakai Maskot Sendiri.",
  ];
  return lines.join("\n");
}

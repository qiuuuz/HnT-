import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HnT — Ruang Kecil Kita Berdua",
    short_name: "HnT",
    description:
      "Ruang pribadi khusus berdua untuk lama hubungan, catatan manis, dan galeri kenangan.",
    start_url: "/",
    display: "standalone",
    background_color: "#FDF9F7",
    theme_color: "#FDF9F7",
    orientation: "portrait",
    icons: [
      {
        src: "/mascot/couple.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/mascot/couple.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}

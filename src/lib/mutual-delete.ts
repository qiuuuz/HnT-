import type { PartnerKey } from "@/types";

export interface MutualDeleteState {
  delete_requested_by: PartnerKey | null;
}

export type MutualDeleteAction = "request" | "cancel" | "reject" | "approve";

export interface MutualDeleteResult {
  allowed: boolean;
  reason?: string;
}

export function evaluateMutualDelete(
  item: MutualDeleteState,
  actor: PartnerKey,
  action: MutualDeleteAction
): MutualDeleteResult {
  const requester = item.delete_requested_by;

  switch (action) {
    case "request":
      if (requester) {
        return {
          allowed: false,
          reason: "Permintaan hapus sudah aktif dan menunggu persetujuan.",
        };
      }
      return { allowed: true };

    case "cancel":
      if (!requester) {
        return { allowed: false, reason: "Tidak ada permintaan hapus yang aktif." };
      }
      if (requester !== actor) {
        return {
          allowed: false,
          reason: "Hanya pengaju yang bisa membatalkan permintaannya sendiri.",
        };
      }
      return { allowed: true };

    case "reject":
      if (!requester) {
        return { allowed: false, reason: "Tidak ada permintaan hapus yang aktif." };
      }
      if (requester === actor) {
        return {
          allowed: false,
          reason: "Gunakan batal untuk menarik permintaanmu sendiri.",
        };
      }
      return { allowed: true };

    case "approve":
      if (!requester) {
        return {
          allowed: false,
          reason: "Harus ada permintaan hapus terlebih dahulu.",
        };
      }
      if (requester === actor) {
        return {
          allowed: false,
          reason: "Kamu tidak bisa menyetujui permintaan hapus milikmu sendiri. Harus persetujuan pasangan!",
        };
      }
      return { allowed: true };
  }
}

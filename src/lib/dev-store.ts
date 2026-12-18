import crypto from "crypto";
import { hashUserPin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import type {
  AccessRequestRecord,
  AuditLogRecord,
  CoupleSpaceRecord,
  CoupleUserRecord,
} from "@/types";

interface DemoDevState {
  spaces: CoupleSpaceRecord[];
  users: (CoupleUserRecord & { pin_hash: string | null })[];
  requests: AccessRequestRecord[];
  auditLogs: AuditLogRecord[];
}

const globalForDev = globalThis as unknown as { __hntDevStateV4?: DemoDevState };

function getDemoDevState(): DemoDevState {
  if (!globalForDev.__hntDevStateV4) {
    const now = new Date().toISOString();
    const hntSpaceId = "space-hnt-default";
    globalForDev.__hntDevStateV4 = {
      spaces: [
        {
          id: hntSpaceId,
          name: "Ruang H & T",
          start_date: "2024-05-12T00:00:00+07:00",
          status: "active",
          created_at: now,
        },
      ],
      users: [
        {
          id: "user-h",
          space_id: hntSpaceId,
          email: "fikryalhaqqi@gmail.com",
          display_name: "Fikry",
          partner_slot: "partner_a",
          mascot_preset: "him",
          custom_mascot_url: null,
          has_pin: true,
          pin_hash: hashUserPin("123456"),
          status: "approved",
          created_at: now,
        },
        {
          id: "user-t",
          space_id: hntSpaceId,
          email: "taniaandarissyakilah@gmail.com",
          display_name: "Tania",
          partner_slot: "partner_b",
          mascot_preset: "her",
          custom_mascot_url: null,
          has_pin: true,
          pin_hash: hashUserPin("654321"),
          status: "approved",
          created_at: now,
        },
      ],
      requests: [],
      auditLogs: [
        {
          id: crypto.randomUUID(),
          space_id: hntSpaceId,
          actor_email: "system",
          event_type: "space_created",
          summary: "Ruang default H & T aktif (2 akun Google terhubung)",
          created_at: now,
        },
      ],
    };
  }
  return globalForDev.__hntDevStateV4;
}

export function maskEmailForPrivacy(email: string): string {
  const trimmed = email.trim().toLowerCase();
  const at = trimmed.indexOf("@");
  if (at <= 0) return "***";
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at);
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}***${domain}`;
}

export async function recordAuditLog(input: {
  spaceId?: string | null;
  actorEmail: string;
  eventType: string;
  summary: string;
}): Promise<void> {
  const admin = getSupabaseAdmin();
  const now = new Date().toISOString();

  if (!admin) {
    getDemoDevState().auditLogs.unshift({
      id: crypto.randomUUID(),
      space_id: input.spaceId || null,
      actor_email: input.actorEmail,
      event_type: input.eventType,
      summary: input.summary,
      created_at: now,
    });
    return;
  }

  await admin.from("audit_logs").insert({
    space_id: input.spaceId || null,
    actor_email: input.actorEmail,
    event_type: input.eventType,
    summary: input.summary,
  });
}

export function generatePairHash(): string {
  const raw = crypto.randomBytes(6).toString("hex").toUpperCase();
  return `HNT-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export async function submitAccessRequest(input: {
  requesterEmail: string;
  referencePhoto: { buffer: Buffer; contentType: string; ext: string };
  paymentProof: { buffer: Buffer; contentType: string; ext: string };
}): Promise<AccessRequestRecord> {
  const emailA = input.requesterEmail.trim().toLowerCase();

  if (!emailA.includes("@")) {
    throw new Error("Masukkan alamat email Google yang valid.");
  }

  const pairHash = generatePairHash();
  const admin = getSupabaseAdmin();
  const now = new Date().toISOString();

  if (!admin) {
    const state = getDemoDevState();
    const taken = state.users.find((u) => u.email.toLowerCase() === emailA);
    if (taken) {
      throw new Error(
        "Email ini sudah terdaftar di ruang pasangan lain (1 akun hanya untuk 1 pasangan!)."
      );
    }

    const refUrl = `data:${input.referencePhoto.contentType};base64,${input.referencePhoto.buffer.toString("base64")}`;
    const payUrl = `data:${input.paymentProof.contentType};base64,${input.paymentProof.buffer.toString("base64")}`;

    const record: AccessRequestRecord = {
      id: crypto.randomUUID(),
      pair_hash: pairHash,
      requester_email: emailA,
      partner_email: null,
      reference_photo_url: refUrl,
      partner_photo_url: null,
      payment_proof_url: payUrl,
      pair_redeemed_at: null,
      status: "pending",
      dev_note: "",
      created_at: now,
      reviewed_at: null,
    };
    state.requests.unshift(record);

    await recordAuditLog({
      actorEmail: maskEmailForPrivacy(emailA),
      eventType: "access_requested",
      summary: `Pasangan 1 (${maskEmailForPrivacy(emailA)}) mendaftar & menerima kode hash pairing`,
    });
    return record;
  }

  const { data: existingUsers } = await admin
    .from("couple_users")
    .select("email")
    .eq("email", emailA);

  if (existingUsers && existingUsers.length > 0) {
    throw new Error(
      "Email ini sudah terdaftar di ruang pasangan lain (1 akun hanya untuk 1 pasangan!)."
    );
  }

  const reqId = crypto.randomUUID();
  const refPath = `requests/${reqId}-ref.${input.referencePhoto.ext}`;
  const payPath = `requests/${reqId}-pay.${input.paymentProof.ext}`;

  const [refUp, payUp] = await Promise.all([
    admin.storage.from("onboarding").upload(refPath, input.referencePhoto.buffer, {
      contentType: input.referencePhoto.contentType,
    }),
    admin.storage.from("onboarding").upload(payPath, input.paymentProof.buffer, {
      contentType: input.paymentProof.contentType,
    }),
  ]);

  if (refUp.error) throw new Error(refUp.error.message);
  if (payUp.error) throw new Error(payUp.error.message);

  const { data, error } = await admin
    .from("access_requests")
    .insert({
      id: reqId,
      pair_hash: pairHash,
      requester_email: emailA,
      partner_email: null,
      reference_photo_path: refPath,
      payment_proof_path: payPath,
      status: "pending",
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  await recordAuditLog({
    actorEmail: maskEmailForPrivacy(emailA),
    eventType: "access_requested",
    summary: `Pasangan 1 (${maskEmailForPrivacy(emailA)}) mendaftar & menerima kode hash pairing`,
  });

  return {
    id: data.id,
    pair_hash: data.pair_hash,
    requester_email: data.requester_email,
    partner_email: null,
    reference_photo_url: "",
    partner_photo_url: null,
    payment_proof_url: "",
    pair_redeemed_at: null,
    status: data.status,
    dev_note: data.dev_note || "",
    created_at: data.created_at,
    reviewed_at: data.reviewed_at,
  };
}

export async function redeemPairHash(input: {
  pairHash: string;
  partnerEmail: string;
  partnerPhoto: { buffer: Buffer; contentType: string; ext: string };
}): Promise<{ ok: true }> {
  const normalizedHash = input.pairHash.trim().toUpperCase();
  const emailB = input.partnerEmail.trim().toLowerCase();

  if (!emailB.includes("@")) {
    throw new Error("Masukkan alamat email Google yang valid.");
  }
  if (!normalizedHash.startsWith("HNT-")) {
    throw new Error("Format kode hash tidak valid (contoh: HNT-XXXX-XXXX-XXXX).");
  }

  const admin = getSupabaseAdmin();
  const now = new Date().toISOString();

  if (!admin) {
    const state = getDemoDevState();
    const taken = state.users.find((u) => u.email.toLowerCase() === emailB);
    if (taken) {
      throw new Error("Email ini sudah terdaftar di ruang pasangan lain.");
    }

    const req = state.requests.find((r) => r.pair_hash === normalizedHash);
    if (!req) {
      throw new Error("Kode hash tidak ditemukan.");
    }
    if (req.pair_redeemed_at || req.partner_email) {
      throw new Error("Kode hash ini sudah pernah di-redeem oleh pasangan!");
    }
    if (req.requester_email.toLowerCase() === emailB) {
      throw new Error("Kamu tidak bisa me-redeem kode milikmu sendiri.");
    }

    req.partner_email = emailB;
    req.partner_photo_url = `data:${input.partnerPhoto.contentType};base64,${input.partnerPhoto.buffer.toString("base64")}`;
    req.pair_redeemed_at = now;

    await recordAuditLog({
      actorEmail: maskEmailForPrivacy(emailB),
      eventType: "pair_hash_redeemed",
      summary: `Pasangan 2 (${maskEmailForPrivacy(emailB)}) berhasil redeem kode hash & terhubung dengan pasangan 1`,
    });
    return { ok: true };
  }

  const { data: existingUsers } = await admin
    .from("couple_users")
    .select("email")
    .eq("email", emailB);
  if (existingUsers && existingUsers.length > 0) {
    throw new Error("Email ini sudah terdaftar di ruang pasangan lain.");
  }

  const { data: req } = await admin
    .from("access_requests")
    .select("*")
    .eq("pair_hash", normalizedHash)
    .maybeSingle();

  if (!req) throw new Error("Kode hash tidak ditemukan.");
  if (req.pair_redeemed_at || req.partner_email) {
    throw new Error("Kode hash ini sudah pernah di-redeem!");
  }
  if (req.requester_email.toLowerCase() === emailB) {
    throw new Error("Kamu tidak bisa me-redeem kode milikmu sendiri.");
  }

  const partnerPhotoPath = `requests/${req.id}-partner.${input.partnerPhoto.ext}`;
  const { error: upErr } = await admin.storage
    .from("onboarding")
    .upload(partnerPhotoPath, input.partnerPhoto.buffer, {
      contentType: input.partnerPhoto.contentType,
    });
  if (upErr) throw new Error(upErr.message);

  const { error: updErr } = await admin
    .from("access_requests")
    .update({
      partner_email: emailB,
      partner_photo_path: partnerPhotoPath,
      pair_redeemed_at: now,
    })
    .eq("id", req.id);
  if (updErr) throw new Error(updErr.message);

  await recordAuditLog({
    actorEmail: maskEmailForPrivacy(emailB),
    eventType: "pair_hash_redeemed",
    summary: `Pasangan 2 (${maskEmailForPrivacy(emailB)}) berhasil redeem kode hash & terhubung`,
  });
  return { ok: true };
}

export async function getDeveloperOverview(): Promise<{
  spaces: CoupleSpaceRecord[];
  users: CoupleUserRecord[];
  requests: AccessRequestRecord[];
  auditLogs: AuditLogRecord[];
}> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    const state = getDemoDevState();
    return {
      spaces: state.spaces.map((s, idx) => ({
        ...s,
        name: `Ruang Pasangan #${idx + 1}`,
      })),
      users: state.users.map(({ pin_hash: _hidden, ...u }) => ({
        ...u,
        email: maskEmailForPrivacy(u.email),
        display_name: u.partner_slot === "partner_a" ? "Partner A" : "Partner B",
      })),
      requests: state.requests.map((r) => ({
        ...r,
        requester_email: maskEmailForPrivacy(r.requester_email),
        partner_email: r.partner_email
          ? maskEmailForPrivacy(r.partner_email)
          : null,
      })),
      auditLogs: state.auditLogs.slice(0, 50).map((l) => ({
        ...l,
        actor_email: l.actor_email.includes("@")
          ? maskEmailForPrivacy(l.actor_email)
          : l.actor_email,
      })),
    };
  }

  const [spacesRes, usersRes, reqRes, logRes] = await Promise.all([
    admin.from("couple_spaces").select("*").order("created_at", { ascending: false }),
    admin.from("couple_users").select("*").order("created_at", { ascending: false }),
    admin.from("access_requests").select("*").order("created_at", { ascending: false }),
    admin.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(60),
  ]);

  const users: CoupleUserRecord[] = await Promise.all(
    (usersRes.data || []).map(async (u) => {
      let customUrl: string | null = null;
      if (u.custom_mascot_path) {
        const { data: signed } = await admin.storage
          .from("mascots")
          .createSignedUrl(u.custom_mascot_path, 3600);
        customUrl = signed?.signedUrl || null;
      }
      return {
        id: u.id,
        space_id: u.space_id,
        email: maskEmailForPrivacy(u.email),
        display_name: u.partner_slot === "partner_a" ? "Partner A" : "Partner B",
        partner_slot: u.partner_slot,
        mascot_preset: u.mascot_preset,
        custom_mascot_url: customUrl,
        has_pin: Boolean(u.pin_hash),
        status: u.status,
        created_at: u.created_at,
      };
    })
  );

  const requests: AccessRequestRecord[] = await Promise.all(
    (reqRes.data || []).map(async (r) => {
      const [refSigned, paySigned, partnerSigned] = await Promise.all([
        admin.storage.from("onboarding").createSignedUrl(r.reference_photo_path, 3600),
        admin.storage.from("onboarding").createSignedUrl(r.payment_proof_path, 3600),
        r.partner_photo_path
          ? admin.storage.from("onboarding").createSignedUrl(r.partner_photo_path, 3600)
          : Promise.resolve({ data: null }),
      ]);
      return {
        id: r.id,
        pair_hash: r.pair_hash,
        requester_email: maskEmailForPrivacy(r.requester_email),
        partner_email: r.partner_email
          ? maskEmailForPrivacy(r.partner_email)
          : null,
        reference_photo_url: refSigned.data?.signedUrl || "",
        partner_photo_url: partnerSigned.data?.signedUrl || null,
        payment_proof_url: paySigned.data?.signedUrl || "",
        pair_redeemed_at: r.pair_redeemed_at,
        status: r.status,
        dev_note: r.dev_note || "",
        created_at: r.created_at,
        reviewed_at: r.reviewed_at,
      };
    })
  );

  return {
    spaces: (spacesRes.data || []) as CoupleSpaceRecord[],
    users,
    requests,
    auditLogs: (logRes.data || []) as AuditLogRecord[],
  };
}

export async function reviewAccessRequest(input: {
  requestId: string;
  action: "approve" | "reject";
  devEmail: string;
  devNote?: string;
}): Promise<void> {
  const admin = getSupabaseAdmin();
  const now = new Date().toISOString();

  if (!admin) {
    const state = getDemoDevState();
    const req = state.requests.find((r) => r.id === input.requestId);
    if (!req) throw new Error("Permintaan tidak ditemukan.");
    if (req.status !== "pending") throw new Error("Permintaan sudah diproses.");

    req.status = input.action === "approve" ? "approved" : "rejected";
    req.dev_note = (input.devNote || "").trim();
    req.reviewed_at = now;

    if (input.action === "approve") {
      if (!req.partner_email) {
        throw new Error(
          "Pasangan 2 belum me-redeem kode hash! Tunggu sampai pasangan kedua redeem dulu."
        );
      }
      const spaceId = crypto.randomUUID();
      const nameA = req.requester_email.split("@")[0];
      const nameB = req.partner_email.split("@")[0];

      state.spaces.unshift({
        id: spaceId,
        name: `Ruang Pasangan #${state.spaces.length + 1}`,
        start_date: now,
        status: "active",
        created_at: now,
      });

      state.users.unshift(
        {
          id: crypto.randomUUID(),
          space_id: spaceId,
          email: req.requester_email,
          display_name: nameA,
          partner_slot: "partner_a",
          mascot_preset: "custom",
          custom_mascot_url: req.reference_photo_url || null,
          has_pin: false,
          pin_hash: null,
          status: "approved",
          created_at: now,
        },
        {
          id: crypto.randomUUID(),
          space_id: spaceId,
          email: req.partner_email,
          display_name: nameB,
          partner_slot: "partner_b",
          mascot_preset: "custom",
          custom_mascot_url: req.partner_photo_url || null,
          has_pin: false,
          pin_hash: null,
          status: "approved",
          created_at: now,
        }
      );

      await recordAuditLog({
        spaceId,
        actorEmail: input.devEmail,
        eventType: "request_approved",
        summary: `Developer menyetujui ruang pasangan baru (${maskEmailForPrivacy(req.requester_email)} & ${maskEmailForPrivacy(req.partner_email)})`,
      });
    } else {
      await recordAuditLog({
        actorEmail: input.devEmail,
        eventType: "request_rejected",
        summary: `Developer menolak pendaftaran (${maskEmailForPrivacy(req.requester_email)})`,
      });
    }
    return;
  }

  const { data: req } = await admin
    .from("access_requests")
    .select("*")
    .eq("id", input.requestId)
    .maybeSingle();

  if (!req) throw new Error("Permintaan tidak ditemukan.");
  if (req.status !== "pending") throw new Error("Permintaan sudah diproses.");

  await admin
    .from("access_requests")
    .update({
      status: input.action === "approve" ? "approved" : "rejected",
      dev_note: (input.devNote || "").trim(),
      reviewed_at: now,
    })
    .eq("id", input.requestId);

  if (input.action === "approve") {
    if (!req.partner_email) {
      throw new Error(
        "Pasangan 2 belum me-redeem kode hash! Tunggu sampai pasangan kedua redeem dulu."
      );
    }
    const nameA = req.requester_email.split("@")[0];
    const nameB = req.partner_email.split("@")[0];

    const { data: space, error: spErr } = await admin
      .from("couple_spaces")
      .insert({ name: "Ruang Pasangan" })
      .select("*")
      .single();
    if (spErr) throw new Error(spErr.message);

    const { error: uErr } = await admin.from("couple_users").insert([
      {
        space_id: space.id,
        email: req.requester_email,
        display_name: nameA,
        partner_slot: "partner_a",
        mascot_preset: "him",
        pin_hash: null,
        status: "approved",
      },
      {
        space_id: space.id,
        email: req.partner_email,
        display_name: nameB,
        partner_slot: "partner_b",
        mascot_preset: "her",
        pin_hash: null,
        status: "approved",
      },
    ]);
    if (uErr) throw new Error(uErr.message);

    await recordAuditLog({
      spaceId: space.id,
      actorEmail: input.devEmail,
      eventType: "request_approved",
      summary: `Developer menyetujui ruang baru (${maskEmailForPrivacy(req.requester_email)} & ${maskEmailForPrivacy(req.partner_email)})`,
    });
  } else {
    await recordAuditLog({
      actorEmail: input.devEmail,
      eventType: "request_rejected",
      summary: `Developer menolak pendaftaran (${maskEmailForPrivacy(req.requester_email)})`,
    });
  }
}

export async function updateCoupleUserByDev(input: {
  userId: string;
  devEmail: string;
  mascotPreset?: "him" | "her" | "custom";
  status?: "approved" | "suspended";
  resetPin?: boolean;
}): Promise<void> {
  const admin = getSupabaseAdmin();

  if (!admin) {
    const state = getDemoDevState();
    const user = state.users.find((u) => u.id === input.userId);
    if (!user) throw new Error("User tidak ditemukan.");

    if (input.mascotPreset) user.mascot_preset = input.mascotPreset;
    if (input.status) user.status = input.status;
    if (input.resetPin) {
      user.pin_hash = null;
      user.has_pin = false;
    }

    await recordAuditLog({
      spaceId: user.space_id,
      actorEmail: input.devEmail,
      eventType: "user_updated",
      summary: `Developer memperbarui akun ${user.email}${
        input.resetPin ? " (Reset PIN agar user bikin PIN baru)" : ""
      }${input.mascotPreset ? ` (Maskot: ${input.mascotPreset})` : ""}`,
    });
    return;
  }

  const patch: Record<string, unknown> = {};
  if (input.mascotPreset) patch.mascot_preset = input.mascotPreset;
  if (input.status) patch.status = input.status;
  if (input.resetPin) patch.pin_hash = null;

  const { data: user, error } = await admin
    .from("couple_users")
    .update(patch)
    .eq("id", input.userId)
    .select("email, space_id")
    .single();
  if (error) throw new Error(error.message);

  await recordAuditLog({
    spaceId: user.space_id,
    actorEmail: input.devEmail,
    eventType: "user_updated",
    summary: `Developer memperbarui akun ${user.email}${
      input.resetPin ? " (Reset PIN)" : ""
    }${input.mascotPreset ? ` (Maskot: ${input.mascotPreset})` : ""}`,
  });
}

export async function uploadCustomMascotForUser(input: {
  userId: string;
  devEmail: string;
  buffer: Buffer;
  contentType: string;
  ext: string;
}): Promise<void> {
  const admin = getSupabaseAdmin();

  if (!admin) {
    const state = getDemoDevState();
    const user = state.users.find((u) => u.id === input.userId);
    if (!user) throw new Error("User tidak ditemukan.");
    user.mascot_preset = "custom";
    user.custom_mascot_url = `data:${input.contentType};base64,${input.buffer.toString("base64")}`;

    await recordAuditLog({
      spaceId: user.space_id,
      actorEmail: input.devEmail,
      eventType: "mascot_uploaded",
      summary: `Developer memasang maskot custom untuk ${user.email}`,
    });
    return;
  }

  const path = `users/${input.userId}-${Date.now()}.${input.ext}`;
  const { error: upErr } = await admin.storage
    .from("mascots")
    .upload(path, input.buffer, { contentType: input.contentType, upsert: true });
  if (upErr) throw new Error(upErr.message);

  const { data: user, error } = await admin
    .from("couple_users")
    .update({ mascot_preset: "custom", custom_mascot_path: path })
    .eq("id", input.userId)
    .select("email, space_id")
    .single();
  if (error) throw new Error(error.message);

  await recordAuditLog({
    spaceId: user.space_id,
    actorEmail: input.devEmail,
    eventType: "mascot_uploaded",
    summary: `Developer memasang maskot custom untuk ${user.email}`,
  });
}

export async function getApprovedUserByEmail(email: string): Promise<
  | (CoupleUserRecord & { pin_hash: string | null })
  | null
> {
  const normalized = email.trim().toLowerCase();
  const admin = getSupabaseAdmin();

  if (!admin) {
    const user = getDemoDevState().users.find(
      (u) => u.email.toLowerCase() === normalized && u.status === "approved"
    );
    return user || null;
  }

  const { data } = await admin
    .from("couple_users")
    .select("*")
    .eq("email", normalized)
    .eq("status", "approved")
    .maybeSingle();

  if (!data) return null;
  return {
    id: data.id,
    space_id: data.space_id,
    email: data.email,
    display_name: data.display_name,
    partner_slot: data.partner_slot,
    mascot_preset: data.mascot_preset,
    custom_mascot_url: null,
    has_pin: Boolean(data.pin_hash),
    pin_hash: data.pin_hash,
    status: data.status,
    created_at: data.created_at,
  };
}

export async function setUserOwnPin(email: string, pin: string): Promise<void> {
  const cleaned = pin.trim();
  if (!/^\d{6}$/.test(cleaned)) {
    throw new Error("PIN wajib terdiri dari 6 digit angka.");
  }

  const normalized = email.trim().toLowerCase();
  const hashed = hashUserPin(cleaned);
  const admin = getSupabaseAdmin();

  if (!admin) {
    const state = getDemoDevState();
    const user = state.users.find((u) => u.email.toLowerCase() === normalized);
    if (!user || user.status !== "approved") {
      throw new Error("Akun Google ini belum disetujui Developer.");
    }
    user.pin_hash = hashed;
    user.has_pin = true;
    await recordAuditLog({
      spaceId: user.space_id,
      actorEmail: normalized,
      eventType: "pin_set_by_user",
      summary: `${normalized} mengatur PIN pribadinya sendiri (terenkripsi scrypt)`,
    });
    return;
  }

  const { data: user, error } = await admin
    .from("couple_users")
    .update({ pin_hash: hashed })
    .eq("email", normalized)
    .eq("status", "approved")
    .select("space_id")
    .single();
  if (error || !user) throw new Error("Akun Google ini belum disetujui Developer.");

  await recordAuditLog({
    spaceId: user.space_id,
    actorEmail: normalized,
    eventType: "pin_set_by_user",
    summary: `${normalized} mengatur PIN pribadinya sendiri (terenkripsi scrypt)`,
  });
}

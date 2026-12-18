import crypto from "crypto";
import fs from "fs";
import path from "path";
import mysql from "mysql2/promise";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return {};
  const out = {};
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return out;
}

function hashPinScrypt(secret) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(secret, salt, 32).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

async function main() {
  const env = loadEnvLocal();
  const conn = await mysql.createConnection({
    host: env.MYSQL_HOST || "127.0.0.1",
    port: Number(env.MYSQL_PORT || "3306"),
    user: env.MYSQL_USER || "root",
    password: env.MYSQL_PASSWORD ?? "",
    database: env.MYSQL_DATABASE || "hnt_couple_space",
    allowPublicKeyRetrieval: true,
  });

  try {
    const keepEmails = [
      "fikryalhaqqi@gmail.com",
      "taniaandarissyakilah@gmail.com",
    ];

    // 1. Delete all non-owner accounts, non-default couple pairs, extra wardrobes & login attempts
    const [delAcc] = await conn.query(
      "DELETE FROM accounts WHERE email NOT IN (?, ?)",
      keepEmails
    );
    const [delPairs] = await conn.query(
      "DELETE FROM couple_pairs WHERE id <> 'pair-hnt-default'"
    );
    await conn.query(
      "DELETE FROM partner_wardrobes WHERE owner_id NOT IN ('partner_a', 'partner_b', ?, ?)",
      keepEmails
    );
    await conn.query("DELETE FROM login_attempts");

    // 2. Ensure default couple pair exists
    await conn.query(
      `INSERT INTO couple_pairs (id, name, start_date, status)
       VALUES ('pair-hnt-default', 'Ruang Fikry & Tania', '2024-05-12 00:00:00', 'active')
       ON DUPLICATE KEY UPDATE status = 'active'`
    );

    // 3. Upsert Fikry (Developer + Owner) & Tania with 6-digit scrypt PINs
    const fikryPinHash = hashPinScrypt("123456");
    const fikryPwHash = hashPinScrypt("hnt12345");
    const taniaPinHash = hashPinScrypt("654321");
    const taniaPwHash = hashPinScrypt("hnt56789");

    await conn.query(
      `INSERT INTO accounts (email, name, gender, password_hash, pin_hash, provider, pair_id, partner_email, pending_pair_hash)
       VALUES (?, 'Fikry', 'male', ?, ?, 'google', 'pair-hnt-default', ?, NULL)
       ON DUPLICATE KEY UPDATE
         name = 'Fikry',
         gender = 'male',
         pin_hash = VALUES(pin_hash),
         pair_id = 'pair-hnt-default',
         partner_email = VALUES(partner_email),
         pending_pair_hash = NULL`,
      [
        "fikryalhaqqi@gmail.com",
        fikryPwHash,
        fikryPinHash,
        "taniaandarissyakilah@gmail.com",
      ]
    );

    await conn.query(
      `INSERT INTO accounts (email, name, gender, password_hash, pin_hash, provider, pair_id, partner_email, pending_pair_hash)
       VALUES (?, 'Tania', 'female', ?, ?, 'google', 'pair-hnt-default', ?, NULL)
       ON DUPLICATE KEY UPDATE
         name = 'Tania',
         gender = 'female',
         pin_hash = VALUES(pin_hash),
         pair_id = 'pair-hnt-default',
         partner_email = VALUES(partner_email),
         pending_pair_hash = NULL`,
      [
        "taniaandarissyakilah@gmail.com",
        taniaPwHash,
        taniaPinHash,
        "fikryalhaqqi@gmail.com",
      ]
    );

    const [remaining] = await conn.query(
      "SELECT email, name, gender, pair_id, partner_email, (pin_hash IS NOT NULL) AS has_pin FROM accounts"
    );

    console.log("Deleted extra accounts:", delAcc.affectedRows);
    console.log("Deleted extra pairs:", delPairs.affectedRows);
    console.log("Remaining accounts in MySQL:", remaining);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error("Failed to reset accounts:", err.message);
  process.exit(1);
});

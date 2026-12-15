import fs from "fs";
import path from "path";
import mysql from "mysql2/promise";

// Load .env.local manually so `node scripts/setup-mysql.mjs` works directly
const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) process.env[key] = val;
  }
}

const host = process.env.MYSQL_HOST || "127.0.0.1";
const port = Number(process.env.MYSQL_PORT || "3306");
const user = process.env.MYSQL_USER || "root";
const password = process.env.MYSQL_PASSWORD ?? "";

async function main() {
  const schemaPath = path.resolve(process.cwd(), "mysql", "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf8");

  console.log(`Menghubungkan ke Laragon MySQL (${user}@${host}:${port})...`);
  const conn = await mysql.createConnection({
    host,
    port,
    user,
    password,
    allowPublicKeyRetrieval: true,
    multipleStatements: true,
  });

  await conn.query(sql);
  const [tables] = await conn.query(
    "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = 'hnt_couple_space' ORDER BY TABLE_NAME"
  );
  console.log("Database `hnt_couple_space` berhasil dibuat! Tabel:");
  for (const row of tables) {
    console.log(" -", row.TABLE_NAME);
  }
  await conn.end();
}

main().catch((err) => {
  console.error("Gagal koneksi/buat database:", err.message);
  process.exit(1);
});

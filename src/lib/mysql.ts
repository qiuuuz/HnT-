import mysql, { type Pool } from "mysql2/promise";

const globalForMysql = globalThis as unknown as {
  __hntMysqlPool?: Pool | null;
};

export function isMysqlConfigured(): boolean {
  return Boolean(process.env.MYSQL_HOST?.trim() && process.env.MYSQL_DATABASE?.trim());
}

export function getMysqlPool(): Pool | null {
  if (!isMysqlConfigured()) return null;

  if (!globalForMysql.__hntMysqlPool) {
    globalForMysql.__hntMysqlPool = mysql.createPool({
      host: process.env.MYSQL_HOST?.trim() || "127.0.0.1",
      port: Number(process.env.MYSQL_PORT || "3306"),
      user: process.env.MYSQL_USER?.trim() || "root",
      password: process.env.MYSQL_PASSWORD ?? "",
      database: process.env.MYSQL_DATABASE?.trim() || "hnt_couple_space",
      allowPublicKeyRetrieval: true,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: "utf8mb4",
    });
  }

  return globalForMysql.__hntMysqlPool;
}

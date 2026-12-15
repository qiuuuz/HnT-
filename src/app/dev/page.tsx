"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  LogOut,
  Shield,
  Users,
} from "lucide-react";
import type {
  AuditLogRecord,
  CoupleSpaceRecord,
  CoupleUserRecord,
} from "@/types";

export default function DeveloperPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [devEmail, setDevEmail] = useState<string | null>(null);

  // Login form state
  const [emailInput, setEmailInput] = useState("fikryalhaqqi@gmail.com");
  const [pinInput, setPinInput] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  // Dashboard state (strictly read-only: Pasangan & Log Aktivitas)
  const [tab, setTab] = useState<"users" | "logs">("users");
  const [spaces, setSpaces] = useState<CoupleSpaceRecord[]>([]);
  const [users, setUsers] = useState<CoupleUserRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  const loadOverview = useCallback(async () => {
    const res = await fetch("/api/dev/overview", { cache: "no-store" });
    if (res.status === 401) {
      setDevEmail(null);
      setAuthChecked(true);
      return;
    }
    if (!res.ok) return;
    const data = (await res.json()) as {
      devEmail: string;
      spaces: CoupleSpaceRecord[];
      users: CoupleUserRecord[];
      auditLogs: AuditLogRecord[];
    };
    setDevEmail(data.devEmail);
    setSpaces(data.spaces || []);
    setUsers(data.users || []);
    setAuditLogs(data.auditLogs || []);
    setAuthChecked(true);
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function handleDevLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch("/api/dev/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: emailInput, pin: pinInput }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setAuthError(data.error || "Gagal masuk Panel Developer.");
      return;
    }
    setPinInput("");
    await loadOverview();
  }

  async function handleLogout() {
    await fetch("/api/dev/auth", { method: "DELETE" });
    setDevEmail(null);
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-white text-sm text-[#6e6a64]">
        Memuat Panel Developer...
      </div>
    );
  }

  if (!devEmail) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-white px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-6 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#f5f3ee] px-3 py-1 text-xs font-semibold text-[#111111]">
              <Shield className="h-3.5 w-3.5" />
              Developer Only
            </span>
            <h1 className="font-display mt-3 text-3xl font-bold text-[#111111]">
              Panel Developer HnT
            </h1>
            <p className="mt-1 text-xs text-[#6e6a64]">
              Khusus akun Google Developer terdaftar di environment server
            </p>
          </div>

          <div className="clay-tray">
            <form onSubmit={handleDevLogin} className="clay-surface space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3f3d39]">
                  Email Developer
                </label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3f3d39]">
                  PIN Developer
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  className="w-full rounded-xl border border-[#e5e2dc] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>
              {authError && (
                <p className="rounded-xl bg-[#fdf2f5] px-3 py-2 text-xs font-semibold text-[#a1465c]">
                  {authError}
                </p>
              )}
              <button type="submit" className="clay-btn-primary w-full py-2.5 text-sm">
                Masuk Panel Developer
              </button>
            </form>
          </div>

          <p className="mt-5 text-center text-xs text-[#7a7670]">
            <Link
              href="/login"
              className="inline-flex items-center gap-1 underline hover:text-[#111111]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Homepage
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#FAF9F6] pb-16 text-[#111111]">
      {/* Top Dev Bar */}
      <div className="sticky top-0 z-30 px-4 pt-4">
        <header className="mx-auto flex max-w-6xl items-center justify-between rounded-2xl border border-[#eae7e1] bg-white/95 px-4 py-3 shadow-xs backdrop-blur-md">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#111111] text-white">
              <Shield className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-sm font-bold text-[#111111]">
                HnT Developer Panel
              </p>
              <p className="text-[11px] text-[#6e6a64]">{devEmail}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="clay-btn-stone px-3 py-1.5 text-xs"
            >
              Lihat Web
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#f3f1ec] text-[#5c5954] hover:bg-[#111111] hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>
      </div>

      <main className="mx-auto max-w-6xl space-y-8 px-4 pt-8">
        {/* KPI Summary Cards */}
        <div className="grid grid-cols-3 gap-4">
          <div className="clay-surface p-5">
            <p className="text-xs font-medium text-[#6e6a64]">Ruang Pasangan</p>
            <p className="font-display mt-1 text-3xl font-bold text-[#111111]">
              {spaces.length}
            </p>
          </div>
          <div className="clay-surface p-5">
            <p className="text-xs font-medium text-[#6e6a64]">Akun Terdaftar</p>
            <p className="font-display mt-1 text-3xl font-bold text-[#111111]">
              {users.length}
            </p>
          </div>
          <div className="clay-surface p-5">
            <p className="text-xs font-medium text-[#6e6a64]">Log Aktivitas</p>
            <p className="font-display mt-1 text-3xl font-bold text-[#111111]">
              {auditLogs.length}
            </p>
          </div>
        </div>

        {/* Privacy & Read-Only Notice */}
        <div className="rounded-2xl border border-[#dce7de] bg-[#eef4ef] px-4 py-3 text-xs font-medium text-[#2f573a]">
          Mode Read-Only & Privasi Penuh: Semua pengaturan akun, gender, password, PIN, dan Avatar Wardrobe dikendalikan penuh oleh user. Developer hanya dapat melihat user (email tersamarkan), gender, gambar avatar, dan log metadata.
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: "users", label: `Pasangan & Avatar (${users.length})`, icon: Users },
            { id: "logs", label: "Log Aktivitas", icon: Activity },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#f3c6d3] text-[#111111]"
                    : "bg-[#f5f3ee] text-[#5c5954] hover:text-[#111111]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: STRICT READ-ONLY USER, GENDER & AVATAR VIEW */}
        {tab === "users" && (
          <div className="space-y-4">
            {spaces.map((space) => {
              const members = users.filter((u) => u.space_id === space.id);
              return (
                <div key={space.id} className="clay-tray">
                  <div className="clay-surface p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ece9e2] pb-3">
                      <div>
                        <h3 className="font-display text-base font-bold text-[#111111]">
                          {space.name}
                        </h3>
                        <p className="text-[11px] text-[#7a7670]">
                          Read-only: hanya menampilkan user, gender, dan gambar maskot
                        </p>
                      </div>
                      <span className="rounded-lg bg-[#eef4ef] px-2.5 py-1 text-[11px] font-semibold text-[#2f573a]">
                        {members.length}/2 Akun
                      </span>
                    </div>

                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      {members.map((u) => (
                        <div
                          key={u.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-[#ece9e2] bg-[#faf9f6] p-4"
                        >
                          <div className="flex items-center gap-3.5">
                            <img
                              src={
                                u.mascot_preset === "custom" && u.custom_mascot_url
                                  ? u.custom_mascot_url
                                  : `/mascot/${u.mascot_preset === "her" ? "her" : "him"}/01-happy.png?v=2`
                              }
                              alt={u.email}
                              className="pixelated h-14 w-auto rounded-xl bg-white p-1"
                            />
                            <div>
                              <p className="text-xs font-bold text-[#111111]">
                                {u.email}
                              </p>
                              <p className="mt-1 inline-flex items-center rounded-lg bg-[#f3c6d3]/55 px-2 py-0.5 text-[11px] font-semibold text-[#111111]">
                                Gender:{" "}
                                {u.mascot_preset === "her"
                                  ? "Perempuan"
                                  : "Laki-laki"}
                              </p>
                            </div>
                          </div>

                          <span className="rounded-lg bg-white px-2.5 py-1 text-[10px] font-semibold text-[#6e6a64]">
                            Read-Only
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: PRIVACY-SAFE AUDIT LOG */}
        {tab === "logs" && (
          <div className="clay-tray">
            <div className="clay-surface divide-y divide-[#ece9e2]">
              {auditLogs.length === 0 ? (
                <p className="p-8 text-center text-sm text-[#6e6a64]">
                  Belum ada aktivitas tercatat.
                </p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-xs"
                  >
                    <div>
                      <span className="font-mono-code mr-2 rounded bg-[#f5f3ee] px-1.5 py-0.5 text-[10px] font-semibold text-[#5c5954]">
                        {log.event_type}
                      </span>
                      <span className="font-medium text-[#111111]">
                        {log.summary}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#8a867f]">
                      {new Date(log.created_at).toLocaleString("id-ID")}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

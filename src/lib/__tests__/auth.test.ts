import { describe, expect, it } from "vitest";
import {
  createUserPairHash,
  getOrCreateAccount,
  redeemUserPairHash,
} from "@/lib/account-store";
import {
  assertSameOrigin,
  createSessionToken,
  hashUserPin,
  isDeveloperEmail,
  verifyPin,
  verifySessionDetails,
  verifySessionToken,
  verifyUserPinHash,
} from "@/lib/auth";

describe("PIN & Session Auth", () => {
  it("identifies partner_a and partner_b by their PINs and rejects wrong PINs", () => {
    process.env.PARTNER_A_PIN = "1122";
    process.env.PARTNER_B_PIN = "3344";

    expect(verifyPin("1122")).toBe("partner_a");
    expect(verifyPin("3344")).toBe("partner_b");
    expect(verifyPin("9999")).toBeNull();
    expect(verifyPin("")).toBeNull();
  });

  it("signs, verifies, and rejects tampered or expired session tokens", () => {
    process.env.SESSION_SECRET = "test-secret-key-for-hnt";
    const now = 1_700_000_000_000;
    const token = createSessionToken("partner_b", now);

    expect(verifySessionToken(token, now + 1000)).toBe("partner_b");
    expect(verifySessionToken(`${token}tampered`, now + 1000)).toBeNull();
    // Expired (> 30 days)
    expect(
      verifySessionToken(token, now + 1000 * 60 * 60 * 24 * 31)
    ).toBeNull();
  });

  it("hashes user-chosen PINs with scrypt (developer cannot read plaintext) and checks developer allowlist", () => {
    const hash = hashUserPin("4829");
    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(hash.includes("4829")).toBe(false);
    expect(verifyUserPinHash("4829", hash)).toBe(true);
    expect(verifyUserPinHash("0000", hash)).toBe(false);

    process.env.DEVELOPER_EMAILS = "owner@gmail.com, co-dev@gmail.com";
    expect(isDeveloperEmail("owner@gmail.com")).toBe(true);
    expect(isDeveloperEmail("OWNER@GMAIL.COM")).toBe(true);
    expect(isDeveloperEmail("random@gmail.com")).toBe(false);
  });

  it("binds session tokens to the exact user email and blocks cross-origin CSRF requests", () => {
    process.env.SESSION_SECRET = "test-secret-key-for-hnt";
    const now = 1_700_000_000_000;
    const token = createSessionToken("partner_a", now, "h@gmail.com");
    const details = verifySessionDetails(token, now + 1000);
    expect(details).toEqual({ partnerKey: "partner_a", email: "h@gmail.com" });

    const sameOriginReq = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { origin: "http://localhost:3000", host: "localhost:3000" },
    });
    expect(assertSameOrigin(sameOriginReq)).toBe(true);

    const crossOriginReq = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { origin: "https://evil-site.example", host: "localhost:3000" },
    });
    expect(assertSameOrigin(crossOriginReq)).toBe(false);
  });

  it("strictly allows only male-female pairing and rejects same-gender pairing", () => {
    getOrCreateAccount("cowo1@gmail.com", { name: "Cowo1", gender: "male" });
    getOrCreateAccount("cowo2@gmail.com", { name: "Cowo2", gender: "male" });
    getOrCreateAccount("cewe1@gmail.com", { name: "Cewe1", gender: "female" });

    const created = createUserPairHash("cowo1@gmail.com");
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const sameGender = redeemUserPairHash("cowo2@gmail.com", created.pairHash);
    expect(sameGender.ok).toBe(false);

    const oppositeGender = redeemUserPairHash("cewe1@gmail.com", created.pairHash);
    expect(oppositeGender.ok).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { hashPassword, hashSessionToken, verifyPassword } from "../auth";

describe("auth utilities", () => {
  it("hashes and verifies passwords with scrypt", () => {
    const hash = hashPassword("rahasia123");
    expect(hash).toContain(":");
    expect(verifyPassword("rahasia123", hash)).toBe(true);
    expect(verifyPassword("salah123", hash)).toBe(false);
    expect(verifyPassword("rahasia123", "invalid-format")).toBe(false);
  });

  it("hashes session tokens deterministically", () => {
    const a = hashSessionToken("token-abc");
    const b = hashSessionToken("token-abc");
    const c = hashSessionToken("token-xyz");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toHaveLength(64);
  });
});

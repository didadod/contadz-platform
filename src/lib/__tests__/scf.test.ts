import { describe, expect, it } from "vitest";
import { FULL_SCF_ACCOUNTS, mergeMissingScfAccounts, SCF_CLASSES } from "../scf";
import type { ScfAccount } from "../types";

describe("Algerian SCF Chart of Accounts", () => {
  it("contains all 7 official SCF classes", () => {
    expect(SCF_CLASSES.map((c) => c.code)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("loads unique bilingual accounts without placeholder disponible entries", () => {
    const codes = FULL_SCF_ACCOUNTS.map((a) => a.code);
    expect(codes.length).toBe(347);
    expect(new Set(codes).size).toBe(codes.length);
    for (const acc of FULL_SCF_ACCOUNTS) {
      expect(acc.nameAr.length).toBeGreaterThan(0);
      expect(acc.nameFr.length).toBeGreaterThan(0);
      expect(acc.nameFr).not.toBe("(Disponible)");
    }
  });

  it("includes every account code required by ContaDZ auto journal entries", () => {
    const codeSet = new Set(FULL_SCF_ACCOUNTS.map((a) => a.code));
    for (const req of [
      "300", "401", "411", "4112", "445", "512", "530",
      "600", "602", "613", "623", "624", "627", "631", "658",
      "700", "709",
    ]) {
      expect(codeSet.has(req)).toBe(true);
    }
  });

  it("merges missing SCF accounts for existing tenants without duplicating", () => {
    const existing: ScfAccount[] = [
      {
        id: "custom-1",
        tenantId: "t1",
        code: "700",
        nameAr: "مبيعات البضائع المخصصة",
        nameFr: "Ventes de marchandises",
        type: "REVENUE",
        isSystem: false,
      },
    ];
    const merged = mergeMissingScfAccounts("t1", existing);
    expect(merged.length).toBe(FULL_SCF_ACCOUNTS.length);
    expect(merged.find((a) => a.code === "700")?.id).toBe("custom-1");
  });
});

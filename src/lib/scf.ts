import scfJson from "../data/plan_comptable_scf.json";
import type { AccountType, ScfAccount } from "./types";

interface RawScfSubAccount {
  code: number;
  libelle: string;
  label_ar?: string;
  libelle_ar?: string;
  disponible?: boolean;
}

interface RawScfAccount extends RawScfSubAccount {
  sous_comptes?: RawScfSubAccount[];
}

interface RawScfClass {
  code: number;
  titre: string;
  titre_ar: string;
  comptes: RawScfAccount[];
}

interface RawScfPlan {
  metadata: {
    titre: string;
    reference_legale: string;
    autorite: string;
    devise: string;
    version: string;
    date: string;
  };
  classes: RawScfClass[];
}

export interface ScfClassInfo {
  code: number;
  titleFr: string;
  titleAr: string;
}

export interface ScfAccountDefinition {
  code: string;
  nameAr: string;
  nameFr: string;
  type: AccountType;
  classCode: number;
}

const rawPlan = scfJson as RawScfPlan;

export const SCF_METADATA = rawPlan.metadata;

export const SCF_CLASSES: ScfClassInfo[] = rawPlan.classes.map((cl) => ({
  code: cl.code,
  titleFr: cl.titre,
  titleAr: cl.titre_ar,
}));

function inferScfAccountType(classCode: number, code: string): AccountType {
  switch (classCode) {
    case 1:
      return code.startsWith("15") || code.startsWith("16") || code.startsWith("17")
        ? "LIABILITY"
        : "EQUITY";
    case 2:
    case 3:
    case 5:
      return "ASSET";
    case 4:
      return code.startsWith("40") ||
        code.startsWith("42") ||
        code.startsWith("43") ||
        code.startsWith("44") ||
        code.startsWith("45")
        ? "LIABILITY"
        : "ASSET";
    case 6:
      return "EXPENSE";
    case 7:
      return "REVENUE";
    default:
      return "ASSET";
  }
}

// Preserve ContaDZ e-commerce operational account codes used by auto journal entries
const CONTADZ_OPERATIONAL_ALIASES: ScfAccountDefinition[] = [
  { code: "300", nameAr: "مخزونات البضائع", nameFr: "Stocks de marchandises", type: "ASSET", classCode: 3 },
  { code: "4112", nameAr: "مستحقات لدى شركات التوصيل", nameFr: "Créances transporteurs COD", type: "ASSET", classCode: 4 },
  { code: "530", nameAr: "الصندوق", nameFr: "Caisse", type: "ASSET", classCode: 5 },
];

function buildFullScfCatalog(): ScfAccountDefinition[] {
  const byCode = new Map<string, ScfAccountDefinition>();

  for (const cl of rawPlan.classes) {
    for (const compte of cl.comptes) {
      if (!compte.disponible) {
        const code = String(compte.code);
        byCode.set(code, {
          code,
          nameAr: compte.label_ar || compte.libelle_ar || compte.libelle,
          nameFr: compte.libelle,
          type: inferScfAccountType(cl.code, code),
          classCode: cl.code,
        });
      }

      for (const sub of compte.sous_comptes ?? []) {
        if (sub.disponible) continue;
        const scode = String(sub.code);
        byCode.set(scode, {
          code: scode,
          nameAr: sub.label_ar || sub.libelle_ar || sub.libelle,
          nameFr: sub.libelle,
          type: inferScfAccountType(cl.code, scode),
          classCode: cl.code,
        });
      }
    }
  }

  for (const alias of CONTADZ_OPERATIONAL_ALIASES) {
    if (!byCode.has(alias.code)) {
      byCode.set(alias.code, alias);
    }
  }

  return Array.from(byCode.values()).sort((a, b) => a.code.localeCompare(b.code));
}

export const FULL_SCF_ACCOUNTS: ScfAccountDefinition[] = buildFullScfCatalog();

export function mergeMissingScfAccounts(
  tenantId: string,
  existing: ScfAccount[]
): ScfAccount[] {
  const seen = new Set(existing.map((a) => a.code));
  const merged = [...existing];
  for (const acc of FULL_SCF_ACCOUNTS) {
    if (!seen.has(acc.code)) {
      merged.push({
        id: `scf-${tenantId}-${acc.code}`,
        tenantId,
        code: acc.code,
        nameAr: acc.nameAr,
        nameFr: acc.nameFr,
        type: acc.type,
        isSystem: true,
      });
    }
  }
  return merged.sort((a, b) => a.code.localeCompare(b.code));
}

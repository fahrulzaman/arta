import type { Category, TransactionType, Wallet } from "@/db/schema";
import { getTodayDateString } from "./format";
import type { ParsedQuickInput } from "./types";

const WALLET_ALIASES: Record<string, string[]> = {
  cash: ["cash", "tunai", "dompet", "uang"],
  bank: ["bca", "mandiri", "bri", "bni", "cimb", "bsi", "jago", "seabank", "bank", "rekening", "atm"],
  ewallet: ["gopay", "ovo", "dana", "shopeepay", "spay", "linkaja", "qris", "ewallet", "e-wallet"],
};

const CATEGORY_SYNONYMS: Array<{ target: string[]; keywords: string[] }> = [
  {
    target: ["makan & minum", "makan", "minum"],
    keywords: [
      "makan", "nasi", "ayam", "bakso", "mie", "soto", "warteg", "padang",
      "sarapan", "maksi", "dinner", "lunch", "minum", "es", "teh", "gofood",
      "grabfood", "shopeefood", "lauk", "sate", "geprek", "pecel", "bubur",
    ],
  },
  {
    target: ["jajan & kopi", "jajan", "kopi"],
    keywords: [
      "kopi", "coffee", "kafe", "cafe", "starbucks", "janji jiwa", "kenangan",
      "jajan", "snack", "cemilan", "boba", "matcha", "roti", "kue", "martabak",
    ],
  },
  {
    target: ["transportasi", "transport"],
    keywords: [
      "bensin", "pertalite", "pertamax", "ojol", "gojek", "grab", "maxim",
      "parkir", "tol", "mrt", "krl", "bus", "transjakarta", "kereta", "tiket",
      "servis", "oli", "tambal", "taxi", "taksi",
    ],
  },
  {
    target: ["belanja"],
    keywords: [
      "belanja", "tokopedia", "shopee", "lazada", "blibli", "indomaret",
      "alfamart", "supermarket", "baju", "sepatu", "sabun", "skincare",
    ],
  },
  {
    target: ["tagihan & utilitas", "tagihan", "utilitas"],
    keywords: [
      "listrik", "pln", "token", "air", "pdam", "internet", "wifi", "indihome",
      "biznet", "pulsa", "paket data", "kuota", "kos", "kontrakan", "sewa",
      "cicilan", "tagihan", "bpjs", "asuransi", "pajak",
    ],
  },
  {
    target: ["hiburan"],
    keywords: [
      "nonton", "bioskop", "xxi", "cgv", "netflix", "spotify", "youtube",
      "game", "steam", "ps", "konser", "liburan", "wisata", "karaoke",
    ],
  },
  {
    target: ["kesehatan"],
    keywords: [
      "obat", "apotek", "dokter", "klinik", "rumah sakit", "rs", "vitamin",
      "halodoc", "gigi", "lab", "periksa",
    ],
  },
  {
    target: ["gaji"],
    keywords: ["gaji", "gajian", "salary", "payroll"],
  },
  {
    target: ["freelance & bonus", "freelance", "bonus"],
    keywords: ["freelance", "proyek", "project", "bonus", "thr", "komisi", "insentif", "dividen"],
  },
];

const INCOME_KEYWORDS = ["gaji", "gajian", "bonus", "freelance", "terima", "masuk", "thr"];

function parseAmountToken(token: string): number | null {
  const cleaned = token.toLowerCase().replace(/^rp\.?\s*/i, "").replace(/^\+/, "");
  const match = cleaned.match(/^(\d+(?:[.,]\d+)?)(rb|ribu|k|jt|juta)?$/i);
  if (!match) return null;

  const numPart = match[1];
  const suffix = match[2]?.toLowerCase();

  if (suffix) {
    const normalized = parseFloat(numPart.replace(",", "."));
    if (Number.isNaN(normalized) || normalized <= 0) return null;
    if (suffix === "rb" || suffix === "ribu" || suffix === "k") {
      return Math.round(normalized * 1_000);
    }
    if (suffix === "jt" || suffix === "juta") {
      return Math.round(normalized * 1_000_000);
    }
  }

  // Handle Indonesian thousand separators like 25.000 or 1.500.000
  if (/^\d{1,3}(\.\d{3})+$/.test(numPart)) {
    const val = parseInt(numPart.replace(/\./g, ""), 10);
    return val > 0 ? val : null;
  }

  // Plain integer like 50000
  if (/^\d+$/.test(numPart)) {
    const val = parseInt(numPart, 10);
    return val > 0 ? val : null;
  }

  return null;
}

function matchWallet(text: string, wallets: Wallet[]): Wallet | null {
  const active = wallets.filter((w) => !w.isArchived);
  const lower = text.toLowerCase();

  // 1. Direct name match (longest name first to avoid partial collisions)
  const sortedByName = [...active].sort((a, b) => b.name.length - a.name.length);
  for (const w of sortedByName) {
    if (lower.includes(w.name.toLowerCase())) {
      return w;
    }
  }

  // 2. Alias match by wallet type
  const words = lower.split(/\s+/);
  for (const [type, aliases] of Object.entries(WALLET_ALIASES)) {
    if (words.some((word) => aliases.includes(word))) {
      const found = active.find((w) => w.type === type);
      if (found) return found;
    }
  }

  return null;
}

function matchCategory(
  text: string,
  type: TransactionType,
  categories: Category[]
): Category | null {
  if (type === "transfer") return null;

  const eligible = categories.filter((c) => c.type === type && !c.isSystem);
  const lower = text.toLowerCase();

  // 1. Direct category name match
  for (const c of eligible) {
    if (lower.includes(c.name.toLowerCase())) {
      return c;
    }
  }

  // 2. Synonym match
  for (const group of CATEGORY_SYNONYMS) {
    if (group.keywords.some((kw) => lower.includes(kw))) {
      const found = eligible.find((c) =>
        group.target.some((t) => c.name.toLowerCase().includes(t))
      );
      if (found) return found;
    }
  }

  // 3. Fallback to "Lainnya" if available
  const fallback = eligible.find((c) => c.name.toLowerCase() === "lainnya");
  return fallback || eligible[0] || null;
}

function shiftDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d + deltaDays);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function setDayInMonth(dateStr: string, targetDay: number): string {
  const [y, m] = dateStr.split("-").map(Number);
  if (!y || !m) return dateStr;
  const maxDay = new Date(y, m, 0).getDate();
  const clamped = Math.max(1, Math.min(targetDay, maxDay));
  return `${y}-${String(m).padStart(2, "0")}-${String(clamped).padStart(2, "0")}`;
}

function extractRelativeDate(
  text: string,
  today?: string
): { date: string | null; cleanedText: string } {
  const getBaseToday = () => today || getTodayDateString();

  // 1. "N hari lalu" (clamp 1..365)
  const daysAgoRegex = /\b(\d+)\s+hari\s+lalu\b/i;
  const daysAgoMatch = text.match(daysAgoRegex);
  if (daysAgoMatch) {
    const rawDays = parseInt(daysAgoMatch[1], 10);
    const clampedDays = Math.max(1, Math.min(rawDays, 365));
    return {
      date: shiftDateStr(getBaseToday(), -clampedDays),
      cleanedText: text.replace(daysAgoRegex, " ").replace(/\s+/g, " ").trim(),
    };
  }

  // 2. "tgl D" / "tanggal D"
  const tglRegex = /\b(?:tgl|tanggal)\s+(\d{1,2})\b/i;
  const tglMatch = text.match(tglRegex);
  if (tglMatch) {
    const dayNum = parseInt(tglMatch[1], 10);
    return {
      date: setDayInMonth(getBaseToday(), dayNum),
      cleanedText: text.replace(tglRegex, " ").replace(/\s+/g, " ").trim(),
    };
  }

  // 3. "kemarin" / "kmrn"
  const yesterdayRegex = /\b(?:kemarin|kmrn)\b/i;
  if (yesterdayRegex.test(text)) {
    return {
      date: shiftDateStr(getBaseToday(), -1),
      cleanedText: text.replace(yesterdayRegex, " ").replace(/\s+/g, " ").trim(),
    };
  }

  // 4. "hari ini" / "tadi"
  const todayRegex = /\b(?:hari\s+ini|tadi)\b/i;
  if (todayRegex.test(text)) {
    return {
      date: getBaseToday(),
      cleanedText: text.replace(todayRegex, " ").replace(/\s+/g, " ").trim(),
    };
  }

  return { date: null, cleanedText: text };
}

export function parseQuickInput(
  input: string,
  wallets: Wallet[],
  categories: Category[],
  today?: string
): ParsedQuickInput {
  const raw = input.trim();
  if (!raw) {
    return {
      raw,
      type: "expense",
      amount: null,
      walletId: null,
      toWalletId: null,
      categoryId: null,
      note: "",
      date: null,
      isValid: false,
    };
  }

  const { date: parsedDate, cleanedText } = extractRelativeDate(raw, today);
  const workingText = cleanedText || raw;
  const lower = workingText.toLowerCase();

  // Detect type
  let type: TransactionType = "expense";
  const isTransfer = /\b(tf|transfer)\b/i.test(workingText) || workingText.includes("->");
  if (isTransfer) {
    type = "transfer";
  } else if (
    workingText.startsWith("+") ||
    INCOME_KEYWORDS.some((kw) => new RegExp(`\\b${kw}\\b`, "i").test(lower))
  ) {
    type = "income";
  }

  // Extract amount
  let amount: number | null = null;
  const tokens = cleanedText ? cleanedText.split(/\s+/) : [];
  const remainingTokens: string[] = [];

  for (const token of tokens) {
    if (amount === null) {
      const parsed = parseAmountToken(token);
      if (parsed !== null) {
        amount = parsed;
        continue;
      }
    }
    remainingTokens.push(token);
  }

  let walletId: string | null = null;
  let toWalletId: string | null = null;

  if (type === "transfer") {
    // Split around "ke" or "->"
    const transferParts = workingText.split(/\s+(?:ke|->)\s+/i);
    if (transferParts.length >= 2) {
      const fromPart = transferParts[0];
      const toPart = transferParts[1];
      const fromWallet = matchWallet(fromPart, wallets);
      const toWallet = matchWallet(toPart, wallets);
      walletId = fromWallet?.id ?? null;
      toWalletId = toWallet?.id ?? null;
    } else {
      const found = matchWallet(workingText, wallets);
      walletId = found?.id ?? null;
    }
  } else {
    const found = matchWallet(workingText, wallets);
    walletId = found?.id ?? wallets.find((w) => !w.isArchived)?.id ?? null;
  }

  const category = matchCategory(workingText, type, categories);
  const note = remainingTokens
    .join(" ")
    .replace(/^\+/, "")
    .trim();

  const isValid =
    amount !== null &&
    amount > 0 &&
    walletId !== null &&
    (type === "transfer"
      ? toWalletId !== null && toWalletId !== walletId
      : category !== null);

  return {
    raw,
    type,
    amount,
    walletId,
    toWalletId,
    categoryId: category?.id ?? null,
    note: note || workingText,
    date: parsedDate,
    isValid,
  };
}

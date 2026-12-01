/** Ayuuto (rotating savings group) helpers, safe on server and client. */

/** Currencies offered when creating a group. */
export const AYUUTO_CURRENCIES = ["USD", "UGX", "KES", "SOS", "ETB", "TZS", "RWF", "DJF", "EUR", "GBP", "SAR", "AED"];

export type AyuutoGroup = {
  id: string;
  name: string;
  amount: number;
  currency: string;
  frequency: "weekly" | "monthly";
  start_date: string;
  share_token: string;
};
export type AyuutoMember = { id: string; name: string; phone: string | null; position: number };

/** Round number (1-based) on a given day, from the start date and frequency; capped to 1..rounds. */
export function currentRound(g: Pick<AyuutoGroup, "frequency" | "start_date">, rounds: number, today: string): number {
  if (rounds < 1) return 1;
  const [sy, sm, sd] = g.start_date.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  let n: number;
  if (g.frequency === "weekly") {
    const days = Math.floor((Date.UTC(ty, tm - 1, td) - Date.UTC(sy, sm - 1, sd)) / 86_400_000);
    n = Math.floor(days / 7) + 1;
  } else {
    n = (ty - sy) * 12 + (tm - sm) + (td >= sd ? 1 : 0);
  }
  return Math.min(Math.max(n, 1), rounds);
}

/** The payout date of a round (YYYY-MM-DD). */
export function roundDate(g: Pick<AyuutoGroup, "frequency" | "start_date">, round: number): string {
  const [y, m, d] = g.start_date.split("-").map(Number);
  const date =
    g.frequency === "weekly" ? new Date(Date.UTC(y, m - 1, d + (round - 1) * 7)) : new Date(Date.UTC(y, m - 1 + (round - 1), Math.min(d, 28)));
  return date.toISOString().slice(0, 10);
}

export function ayuutoMoney(amount: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

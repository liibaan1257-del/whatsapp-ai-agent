/**
 * One-click starter templates for new owners: pick a business type and the
 * knowledge base is filled with typical items, prices and hours, so the bot
 * and cashier work at once. Prices are set in USD here and converted to the
 * owner's local currency (rounded); the owner then edits them to their own.
 */

export const TEMPLATE_KINDS = [
  "restaurant",
  "cafe",
  "shop",
  "supermarket",
  "salon",
  "barber",
  "phoneRepair",
  "electronics",
  "boutique",
  "pharmacy",
  "clinic",
  "gym",
  "bakery",
  "hotel",
  "carRepair",
  "laundry",
  "school",
  "cargo",
] as const;
export type TemplateKind = (typeof TEMPLATE_KINDS)[number];

export const TEMPLATE_EMOJI: Record<TemplateKind, string> = {
  restaurant: "🍛",
  cafe: "☕",
  shop: "🏪",
  supermarket: "🛒",
  salon: "💇‍♀️",
  barber: "💈",
  phoneRepair: "📱",
  electronics: "🔌",
  boutique: "👗",
  pharmacy: "💊",
  clinic: "🏥",
  gym: "🏋️",
  bakery: "🥐",
  hotel: "🏨",
  carRepair: "🚗",
  laundry: "🧺",
  school: "🎓",
  cargo: "📦",
};

type Item = { name: string; usd: number; minutes?: number };
type Hours = { days: ("mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun")[]; open: string; close: string };

const ALL = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const MON_SAT = ["mon", "tue", "wed", "thu", "fri", "sat"] as const;
const SAT_THU = ["sat", "sun", "mon", "tue", "wed", "thu"] as const;

export const TEMPLATES: Record<TemplateKind, { items: Item[]; hours: Hours }> = {
  restaurant: {
    items: [
      { name: "Rice and goat meat", usd: 5 },
      { name: "Rice and chicken", usd: 4 },
      { name: "Pasta", usd: 3 },
      { name: "Burger", usd: 2.5 },
      { name: "Chips", usd: 1.5 },
      { name: "Sambusa", usd: 0.5 },
      { name: "Tea", usd: 0.3 },
      { name: "Fresh juice", usd: 1.5 },
    ],
    hours: { days: [...ALL], open: "08:00", close: "22:00" },
  },
  cafe: {
    items: [
      { name: "Coffee", usd: 1.5 },
      { name: "Cappuccino", usd: 2 },
      { name: "Tea", usd: 0.5 },
      { name: "Fresh juice", usd: 1.5 },
      { name: "Cake slice", usd: 1.5 },
      { name: "Sandwich", usd: 2 },
    ],
    hours: { days: [...ALL], open: "07:00", close: "22:00" },
  },
  shop: {
    items: [
      { name: "Rice 25kg", usd: 25 },
      { name: "Sugar 10kg", usd: 12 },
      { name: "Cooking oil 3L", usd: 8 },
      { name: "Pasta 500g", usd: 1 },
      { name: "Flour 2kg", usd: 2 },
      { name: "Milk 1L", usd: 1 },
    ],
    hours: { days: [...ALL], open: "07:00", close: "22:00" },
  },
  supermarket: {
    items: [
      { name: "Rice 5kg", usd: 6 },
      { name: "Sugar 2kg", usd: 2.5 },
      { name: "Cooking oil 1L", usd: 3 },
      { name: "Milk 1L", usd: 1 },
      { name: "Bread", usd: 1 },
      { name: "Eggs (tray)", usd: 4 },
      { name: "Soap", usd: 1 },
      { name: "Water 1.5L", usd: 0.5 },
    ],
    hours: { days: [...ALL], open: "08:00", close: "22:00" },
  },
  salon: {
    items: [
      { name: "Haircut", usd: 5, minutes: 30 },
      { name: "Braids", usd: 15, minutes: 120 },
      { name: "Henna", usd: 8, minutes: 60 },
      { name: "Hair colouring", usd: 15, minutes: 90 },
      { name: "Manicure", usd: 5, minutes: 45 },
      { name: "Pedicure", usd: 7, minutes: 60 },
    ],
    hours: { days: [...SAT_THU], open: "09:00", close: "20:00" },
  },
  barber: {
    items: [
      { name: "Haircut", usd: 3, minutes: 30 },
      { name: "Beard trim", usd: 2, minutes: 15 },
      { name: "Haircut and beard", usd: 4, minutes: 45 },
      { name: "Kids haircut", usd: 2, minutes: 20 },
    ],
    hours: { days: [...ALL], open: "09:00", close: "21:00" },
  },
  phoneRepair: {
    items: [
      { name: "iPhone screen", usd: 40, minutes: 60 },
      { name: "Samsung screen", usd: 30, minutes: 60 },
      { name: "Battery", usd: 15, minutes: 30 },
      { name: "Charging port", usd: 10, minutes: 45 },
      { name: "Software / reset", usd: 8, minutes: 60 },
      { name: "Water damage check", usd: 5, minutes: 30 },
    ],
    hours: { days: [...MON_SAT], open: "08:00", close: "21:00" },
  },
  electronics: {
    items: [
      { name: "Phone charger", usd: 5 },
      { name: "Earphones", usd: 8 },
      { name: "Power bank", usd: 15 },
      { name: "Phone case", usd: 4 },
      { name: "Screen protector", usd: 3 },
      { name: "Bluetooth speaker", usd: 20 },
    ],
    hours: { days: [...MON_SAT], open: "08:00", close: "21:00" },
  },
  boutique: {
    items: [
      { name: "Dress", usd: 25 },
      { name: "Abaya", usd: 30 },
      { name: "Hijab", usd: 5 },
      { name: "Shoes", usd: 20 },
      { name: "Handbag", usd: 18 },
      { name: "Perfume", usd: 15 },
    ],
    hours: { days: [...ALL], open: "09:00", close: "21:00" },
  },
  pharmacy: {
    items: [
      { name: "Paracetamol", usd: 1 },
      { name: "Vitamin C", usd: 3 },
      { name: "Cough syrup", usd: 4 },
      { name: "ORS", usd: 0.5 },
      { name: "Blood pressure check", usd: 2, minutes: 10 },
      { name: "Blood sugar test", usd: 2, minutes: 10 },
    ],
    hours: { days: [...ALL], open: "08:00", close: "22:00" },
  },
  clinic: {
    items: [
      { name: "Doctor consultation", usd: 10, minutes: 20 },
      { name: "Blood test", usd: 8, minutes: 15 },
      { name: "Child check-up", usd: 7, minutes: 20 },
      { name: "Malaria test", usd: 4, minutes: 15 },
      { name: "Dental check-up", usd: 10, minutes: 30 },
    ],
    hours: { days: [...ALL], open: "08:00", close: "20:00" },
  },
  gym: {
    items: [
      { name: "Monthly membership", usd: 25 },
      { name: "Day pass", usd: 3 },
      { name: "Personal trainer session", usd: 10, minutes: 60 },
      { name: "Free trial", usd: 0, minutes: 60 },
    ],
    hours: { days: [...ALL], open: "05:00", close: "22:00" },
  },
  bakery: {
    items: [
      { name: "Bread", usd: 1 },
      { name: "Cake (1kg)", usd: 15 },
      { name: "Cupcake", usd: 1 },
      { name: "Doughnut", usd: 0.5 },
      { name: "Biscuits pack", usd: 2 },
    ],
    hours: { days: [...ALL], open: "06:00", close: "21:00" },
  },
  hotel: {
    items: [
      { name: "Single room (1 night)", usd: 25 },
      { name: "Double room (1 night)", usd: 40 },
      { name: "Breakfast", usd: 5 },
      { name: "Airport pickup", usd: 15 },
    ],
    hours: { days: [...ALL], open: "00:00", close: "23:59" },
  },
  carRepair: {
    items: [
      { name: "Oil change", usd: 20, minutes: 45 },
      { name: "Car wash", usd: 5, minutes: 30 },
      { name: "Tyre repair", usd: 5, minutes: 30 },
      { name: "Brake service", usd: 30, minutes: 90 },
      { name: "Engine check", usd: 15, minutes: 60 },
    ],
    hours: { days: [...MON_SAT], open: "08:00", close: "18:00" },
  },
  laundry: {
    items: [
      { name: "Wash and iron (1kg)", usd: 2 },
      { name: "Shirt iron", usd: 0.5 },
      { name: "Suit dry clean", usd: 6 },
      { name: "Blanket wash", usd: 5 },
    ],
    hours: { days: [...MON_SAT], open: "08:00", close: "20:00" },
  },
  school: {
    items: [
      { name: "Monthly fee (primary)", usd: 20 },
      { name: "Monthly fee (secondary)", usd: 30 },
      { name: "Registration", usd: 10 },
      { name: "Quran class (monthly)", usd: 10 },
      { name: "English course (monthly)", usd: 15 },
    ],
    hours: { days: [...SAT_THU], open: "07:30", close: "16:00" },
  },
  cargo: {
    items: [
      { name: "Nairobi to Mogadishu (per kg)", usd: 4 },
      { name: "Dubai to Hargeisa (per kg)", usd: 6 },
      { name: "Kampala to Nairobi (per kg)", usd: 2 },
      { name: "Document delivery", usd: 15 },
    ],
    hours: { days: [...MON_SAT], open: "08:00", close: "18:00" },
  },
};

/** Local currency by visitor country (for the starter prices), and roughly how many units make one USD. */
const LOCAL: Record<string, { currency: string; perUsd: number; step: number }> = {
  UG: { currency: "UGX", perUsd: 3700, step: 500 },
  KE: { currency: "KES", perUsd: 130, step: 10 },
  TZ: { currency: "TZS", perUsd: 2600, step: 500 },
  ET: { currency: "ETB", perUsd: 150, step: 5 },
  RW: { currency: "RWF", perUsd: 1400, step: 100 },
  DJ: { currency: "DJF", perUsd: 178, step: 10 },
};

/** The currency the starter prices are written in, given the owner's current currency and country. */
export function templateCurrency(current: string, country: string): { currency: string; perUsd: number; step: number } {
  const local = LOCAL[country.toUpperCase()];
  if (current === "USD" && local) return local;
  const known = Object.values(LOCAL).find((l) => l.currency === current);
  return known ?? { currency: current === "USD" || !current ? "USD" : current, perUsd: current === "USD" || !current ? 1 : 0, step: 0 };
}

/** A price as written in the services list ("8,000", "2.50", "Free"); "" when it can't be converted. */
export function formatTemplatePrice(usd: number, perUsd: number, step: number): string {
  if (usd === 0) return "0";
  if (!perUsd) return "";
  if (perUsd === 1) return Number.isInteger(usd) ? String(usd) : usd.toFixed(2);
  const raw = usd * perUsd;
  const rounded = step ? Math.max(step, Math.round(raw / step) * step) : Math.round(raw);
  return rounded.toLocaleString("en-US");
}

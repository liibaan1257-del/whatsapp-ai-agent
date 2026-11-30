import "server-only";
import { createHash } from "node:crypto";

/** A staff PIN is 4 to 6 digits. */
export const PIN_RE = /^\d{4,6}$/;

/** How a staff PIN is stored: sha256 of business id + PIN (so equal PINs differ between businesses). */
export function pinHash(businessId: string, pin: string): string {
  return createHash("sha256").update(`${businessId}:${pin}`).digest("hex");
}

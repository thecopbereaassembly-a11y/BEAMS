/**
 * What a membership card's QR code contains: a link to /attend/<member id>.
 * Shared by the server (making cards) and the browser scanner (reading them).
 */

export const cardLink = (appUrl: string, memberId: string) =>
  `${appUrl.replace(/\/$/, "")}/attend/${memberId}`;

const ATTEND =
  /\/attend\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:[/?#]|$)/i;

/** Pull the member id out of whatever text a QR code held; null if it isn't a BEAMS card. */
export function memberIdFromScan(text: string): string | null {
  const m = ATTEND.exec(text.trim());
  return m?.[1]?.toLowerCase() ?? null;
}

import "server-only";
import QRCode from "qrcode";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveAppUrl } from "@/lib/auth/app-url";
import { photoUrl } from "@/modules/membership/services/member-photo.service";
import { cardLink } from "./scan-link";

/**
 * Digital membership card.
 *
 * The QR code holds a link to /attend/<member id>. An usher's BEAMS scanner
 * reads it and marks attendance; if someone scans it with an ordinary phone
 * camera instead, the link opens BEAMS, which only lets signed-in ushers mark
 * anything. Member ids are random UUIDs, so card links can't be guessed.
 *
 * Callers must already have decided the viewer may see this member (their own
 * card, or member.read for officers).
 */

export interface MemberCardData {
  memberId: string;
  name: string;
  memberNo: string | null;
  status: string;
  photoUrl: string | null;
  assemblyName: string;
  qrSvg: string;
}

export async function getMemberCard(
  memberId: string,
): Promise<MemberCardData | null> {
  const admin = createAdminClient();

  // Issue a BEA-number the first time a card is shown (no-op if it has one).
  const { data: assigned } = await admin.rpc("assign_member_no", {
    p_member: memberId,
  });

  const { data: m } = await admin
    .from("member")
    .select(
      "id, first_name, middle_name, last_name, preferred_name, member_no, current_status, photo_path, assembly_id",
    )
    .eq("id", memberId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!m) return null;

  const [{ data: assembly }, photo, appUrl] = await Promise.all([
    admin.from("assembly").select("name").eq("id", m.assembly_id).maybeSingle(),
    photoUrl(m.photo_path),
    resolveAppUrl(),
  ]);

  const qrSvg = await QRCode.toString(cardLink(appUrl, m.id), {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    color: { dark: "#0b1f3a", light: "#ffffff" },
  });

  return {
    memberId: m.id,
    name: [m.first_name, m.middle_name, m.last_name].filter(Boolean).join(" "),
    memberNo: m.member_no ?? assigned ?? null,
    status: m.current_status,
    photoUrl: photo,
    assemblyName: assembly?.name ?? "Berea English Assembly",
    qrSvg,
  };
}

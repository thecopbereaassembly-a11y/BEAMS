import "server-only";
import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { can, type AuthContext } from "@/shared/rbac/can";
import { AppError, err, ok, type Result } from "@/shared/errors/result";

/**
 * Member profile photos, stored in the PRIVATE `member-photos` bucket and only
 * ever shown through short-lived signed URLs.
 *
 * The browser crops and resizes before upload (photo-uploader.tsx), so what
 * arrives here is a small square JPEG. We still verify size and the file's
 * real type from its first bytes — never trust the browser's label.
 */

const BUCKET = "member-photos";
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // the cropped 512px JPEG is ~100 KB
const SIGNED_URL_SECONDS = 60 * 60;

type ImageKind = "jpg" | "png" | "webp";

export function sniffImage(bytes: Uint8Array): ImageKind | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  )
    return "jpg";
  if (
    bytes.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every(
      (b, i) => bytes[i] === b,
    )
  ) {
    return "png";
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

const CONTENT_TYPE: Record<ImageKind, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/**
 * Who may change a member's photo: the member themselves, or an officer with
 * `member.write` in the member's assembly.
 */
async function authorize(
  ctx: AuthContext,
  memberId: string,
): Promise<Result<{ assemblyId: string; oldPath: string | null }>> {
  const admin = createAdminClient();
  const { data: member } = await admin
    .from("member")
    .select("id, assembly_id, photo_path")
    .eq("id", memberId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!member) return err(AppError.notFound("Member not found."));

  const isSelf = ctx.memberId === memberId;
  const isOfficer =
    can(ctx, "member.write") && ctx.assemblyId === member.assembly_id;
  if (!isSelf && !isOfficer) {
    return err(AppError.forbidden("You can only change your own photo."));
  }
  return ok({ assemblyId: member.assembly_id, oldPath: member.photo_path });
}

export async function setMemberPhoto(
  ctx: AuthContext,
  memberId: string,
  file: File,
): Promise<Result<true>> {
  const auth = await authorize(ctx, memberId);
  if (!auth.ok) return auth;

  if (file.size === 0)
    return err(new AppError("validation", "Choose a photo first."));
  if (file.size > MAX_PHOTO_BYTES) {
    return err(
      new AppError(
        "validation",
        "That photo is too large. Please try a smaller one.",
      ),
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind)
    return err(
      new AppError("validation", "Please upload a JPG, PNG or WebP image."),
    );

  const admin = createAdminClient();
  const path = `${auth.data.assemblyId}/${memberId}/${randomUUID()}.${kind}`;
  const { error: upErr } = await admin.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: CONTENT_TYPE[kind], upsert: false });
  if (upErr) throw new Error(`Could not store the photo: ${upErr.message}`);

  const { error: dbErr } = await admin
    .from("member")
    .update({ photo_path: path, updated_by: ctx.userId })
    .eq("id", memberId);
  if (dbErr) {
    await admin.storage.from(BUCKET).remove([path]);
    throw new Error(`Could not save the photo: ${dbErr.message}`);
  }

  if (auth.data.oldPath)
    await admin.storage.from(BUCKET).remove([auth.data.oldPath]);
  return ok(true);
}

export async function removeMemberPhoto(
  ctx: AuthContext,
  memberId: string,
): Promise<Result<true>> {
  const auth = await authorize(ctx, memberId);
  if (!auth.ok) return auth;
  if (!auth.data.oldPath) return ok(true);

  const admin = createAdminClient();
  const { error } = await admin
    .from("member")
    .update({ photo_path: null, updated_by: ctx.userId })
    .eq("id", memberId);
  if (error) throw new Error(`Could not remove the photo: ${error.message}`);
  await admin.storage.from(BUCKET).remove([auth.data.oldPath]);
  return ok(true);
}

/**
 * Short-lived URL for showing a photo. Callers must already have established
 * the viewer may see this member (their own record, or member.read).
 */
export async function photoUrl(
  path: string | null | undefined,
): Promise<string | null> {
  if (!path) return null;
  const { data } = await createAdminClient()
    .storage.from(BUCKET)
    .createSignedUrl(path, SIGNED_URL_SECONDS);
  return data?.signedUrl ?? null;
}

import "server-only";
import { randomBytes } from "node:crypto";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { can, requirePermission, type AuthContext } from "@/shared/rbac/can";
import { AppError, err, ok, type Result } from "@/shared/errors/result";
import { photoUrl } from "@/modules/membership/services/member-photo.service";
import {
  anonymousLabel,
  isExpertiseArea,
  isUnread,
  MAX_OPEN_CONVERSATIONS,
  type CounsellorProfileValues,
  type Speaker,
  type StartConversationValues,
} from "./counselling.schema";

/**
 * Counselling for everyone (ADR-015).
 *
 * Members pick a counsellor from the directory and chat privately, either
 * anonymously or with their name shown. Only the two participants can read a
 * conversation. Who started it is kept in counselling_conversation_owner,
 * which the counsellor's side of this code never reads, so an anonymous
 * member stays anonymous.
 *
 * Writes use the service role after the checks here; the database's RLS
 * gives the same participants-only answer for any direct read.
 */

const COUNSEL = "counselling.counsel";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface Counsellor {
  profileId: string;
  userId: string;
  name: string;
  title: string | null;
  expertise: string[];
  bio: string | null;
  availability: string | null;
  isAccepting: boolean;
  photoUrl: string | null;
  isMe: boolean;
}

export interface ChatMessage {
  id: string;
  sender: Speaker;
  body: string;
  createdAt: string;
}

export interface ConversationSummary {
  id: string;
  /** Member side: the counsellor's name. Counsellor side: the member's label. */
  name: string;
  subtitle: string | null;
  photoUrl: string | null;
  topic: string | null;
  isAnonymous: boolean;
  status: "open" | "closed";
  lastMessageAt: string;
  unread: boolean;
}

export interface ConversationView {
  id: string;
  viewer: Speaker;
  status: "open" | "closed";
  isAnonymous: boolean;
  topic: string | null;
  createdAt: string;
  /** The other person, as this viewer is allowed to see them. */
  other: {
    name: string;
    subtitle: string | null;
    photoUrl: string | null;
    phone: string | null;
  };
  /** Member side: false once the counsellor is no longer a counsellor. */
  canSend: boolean;
  messages: ChatMessage[];
}

type ConversationRow = {
  id: string;
  assembly_id: string;
  counsellor_user_id: string;
  is_anonymous: boolean;
  requester_label: string;
  requester_member_id: string | null;
  requester_phone: string | null;
  topic: string | null;
  status: string;
  last_message_at: string;
  last_sender: string;
  requester_read_at: string | null;
  counsellor_read_at: string | null;
  created_at: string;
};

const asStatus = (s: string): "open" | "closed" =>
  s === "closed" ? "closed" : "open";

const asMessage = (m: {
  id: string;
  sender: string;
  body: string;
  created_at: string;
}): ChatMessage => ({
  id: m.id,
  sender: m.sender === "counsellor" ? "counsellor" : "member",
  body: m.body,
  createdAt: m.created_at,
});

const memberName = (m: {
  first_name: string;
  last_name: string;
  preferred_name: string | null;
}) => `${m.preferred_name?.trim() || m.first_name} ${m.last_name}`.trim();

// ── Who are the counsellors? ────────────────────────────────────────────────

/** Users whose roles currently grant counselling.counsel in this assembly. */
async function counsellorUserIds(assemblyId: string): Promise<Set<string>> {
  const { data, error } = await createAdminClient().rpc("permission_holders", {
    p_assembly: assemblyId,
    p_perm: COUNSEL,
  });
  if (error) throw new Error(`Could not load counsellors: ${error.message}`);
  return new Set((data ?? []) as string[]);
}

/** Profile photos for a set of logins (via their member records). */
async function photosForUsers(userIds: string[]): Promise<Map<string, string | null>> {
  const out = new Map<string, string | null>();
  if (userIds.length === 0) return out;
  const admin = createAdminClient();
  const { data: users } = await admin
    .from("app_user")
    .select("id, member_id")
    .in("id", userIds);
  const memberIds = (users ?? []).map((u) => u.member_id).filter((x): x is string => !!x);
  const { data: members } = memberIds.length
    ? await admin.from("member").select("id, photo_path").in("id", memberIds)
    : { data: [] as { id: string; photo_path: string | null }[] };
  const pathByMember = new Map((members ?? []).map((m) => [m.id, m.photo_path]));
  await Promise.all(
    (users ?? []).map(async (u) => {
      out.set(u.id, await photoUrl(u.member_id ? pathByMember.get(u.member_id) : null));
    }),
  );
  return out;
}

export async function listCounsellors(ctx: AuthContext): Promise<Counsellor[]> {
  if (!ctx.assemblyId) return [];
  const admin = createAdminClient();
  const [{ data: profiles, error }, holders] = await Promise.all([
    admin
      .from("counsellor_profile")
      .select("*")
      .eq("assembly_id", ctx.assemblyId)
      .eq("is_listed", true)
      .order("display_name"),
    counsellorUserIds(ctx.assemblyId),
  ]);
  if (error) throw new Error(`Could not load counsellors: ${error.message}`);

  // Only people who still hold the Counsellor role are listed.
  const listed = (profiles ?? []).filter((p) => holders.has(p.app_user_id));
  const photos = await photosForUsers(listed.map((p) => p.app_user_id));

  return listed.map((p) => ({
    profileId: p.id,
    userId: p.app_user_id,
    name: p.display_name,
    title: p.title,
    expertise: p.expertise ?? [],
    bio: p.bio,
    availability: p.availability,
    isAccepting: p.is_accepting,
    photoUrl: photos.get(p.app_user_id) ?? null,
    isMe: p.app_user_id === ctx.userId,
  }));
}

export async function getCounsellor(
  ctx: AuthContext,
  profileId: string,
): Promise<Counsellor | null> {
  if (!UUID.test(profileId)) return null;
  const all = await listCounsellors(ctx);
  return all.find((c) => c.profileId === profileId) ?? null;
}

// ── The counsellor's own directory profile ──────────────────────────────────

export interface MyCounsellorProfile {
  values: CounsellorProfileValues;
  exists: boolean;
  /** False if they can edit (e.g. super admin) but don't hold the Counsellor role. */
  holdsRole: boolean;
}

export async function getMyCounsellorProfile(
  ctx: AuthContext,
): Promise<Result<MyCounsellorProfile>> {
  requirePermission(ctx, COUNSEL);
  if (!ctx.assemblyId) return err(AppError.forbidden("No active assembly"));
  const admin = createAdminClient();
  const [{ data: profile }, { data: user }, holders] = await Promise.all([
    admin
      .from("counsellor_profile")
      .select("*")
      .eq("assembly_id", ctx.assemblyId)
      .eq("app_user_id", ctx.userId)
      .maybeSingle(),
    admin.from("app_user").select("full_name").eq("id", ctx.userId).maybeSingle(),
    counsellorUserIds(ctx.assemblyId),
  ]);

  return ok({
    exists: !!profile,
    holdsRole: holders.has(ctx.userId),
    values: profile
      ? {
          display_name: profile.display_name,
          title: profile.title,
          expertise: (profile.expertise ?? []).filter(isExpertiseArea),
          bio: profile.bio,
          availability: profile.availability,
          is_accepting: profile.is_accepting,
          is_listed: profile.is_listed,
        }
      : {
          display_name: user?.full_name ?? "",
          title: null,
          expertise: [],
          bio: null,
          availability: null,
          is_accepting: true,
          is_listed: true,
        },
  });
}

export async function saveMyCounsellorProfile(
  ctx: AuthContext,
  values: CounsellorProfileValues,
): Promise<Result<true>> {
  requirePermission(ctx, COUNSEL);
  if (!ctx.assemblyId) return err(AppError.forbidden("No active assembly"));
  const { error } = await createAdminClient()
    .from("counsellor_profile")
    .upsert(
      { assembly_id: ctx.assemblyId, app_user_id: ctx.userId, ...values },
      { onConflict: "assembly_id,app_user_id" },
    );
  if (error) throw new Error(`Could not save your profile: ${error.message}`);
  return ok(true);
}

// ── Starting a conversation ─────────────────────────────────────────────────

export async function startConversation(
  ctx: AuthContext,
  values: StartConversationValues,
): Promise<Result<{ id: string }>> {
  if (!ctx.assemblyId)
    return err(AppError.forbidden("Your account isn't linked to an assembly yet."));
  const admin = createAdminClient();

  const counsellor = await getCounsellor(ctx, values.counsellor_profile_id);
  if (!counsellor)
    return err(new AppError("not_found", "This counsellor isn't available any more."));
  if (counsellor.isMe)
    return err(new AppError("validation", "You can't start a conversation with yourself."));
  if (!counsellor.isAccepting)
    return err(
      new AppError(
        "validation",
        `${counsellor.name} isn't taking new conversations right now. Please choose another counsellor.`,
      ),
    );

  // Keep it to a handful of open conversations per person.
  const { data: owned } = await admin
    .from("counselling_conversation_owner")
    .select("conversation_id")
    .eq("app_user_id", ctx.userId);
  const ownedIds = (owned ?? []).map((o) => o.conversation_id);
  if (ownedIds.length) {
    const { count } = await admin
      .from("counselling_conversation")
      .select("id", { count: "exact", head: true })
      .in("id", ownedIds)
      .eq("status", "open");
    if ((count ?? 0) >= MAX_OPEN_CONVERSATIONS)
      return err(
        new AppError(
          "validation",
          `You already have ${MAX_OPEN_CONVERSATIONS} open conversations. Please end one before starting another.`,
        ),
      );
  }

  // How the member appears.
  let label = anonymousLabel(randomBytes(4));
  let requesterMemberId: string | null = null;
  let requesterPhone: string | null = null;
  if (values.identity === "named") {
    const [{ data: member }, { data: user }] = await Promise.all([
      ctx.memberId
        ? admin
            .from("member")
            .select("first_name, last_name, preferred_name, primary_phone")
            .eq("id", ctx.memberId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      admin.from("app_user").select("full_name, phone").eq("id", ctx.userId).maybeSingle(),
    ]);
    label = (member ? memberName(member) : user?.full_name?.trim()) || "Member";
    requesterMemberId = ctx.memberId;
    if (values.share_phone) {
      requesterPhone = member?.primary_phone?.trim() || user?.phone?.trim() || null;
      if (!requesterPhone)
        return err(
          AppError.validation(
            { share_phone: ["There's no phone number on your profile yet. Add one in My profile, or untick this."] },
            "Add a phone number first",
          ),
        );
    }
  }

  const now = new Date().toISOString();
  const { data: conversation, error } = await admin
    .from("counselling_conversation")
    .insert({
      assembly_id: ctx.assemblyId,
      counsellor_user_id: counsellor.userId,
      is_anonymous: values.identity === "anonymous",
      requester_label: label,
      requester_member_id: requesterMemberId,
      requester_phone: requesterPhone,
      topic: values.topic,
      status: "open",
      last_sender: "member",
      last_message_at: now,
      requester_read_at: now,
    })
    .select("id")
    .single();
  if (error || !conversation)
    throw new Error(`Could not start the conversation: ${error?.message}`);

  const [ownerRes, messageRes] = await Promise.all([
    admin
      .from("counselling_conversation_owner")
      .insert({ conversation_id: conversation.id, app_user_id: ctx.userId }),
    admin
      .from("counselling_message")
      .insert({ conversation_id: conversation.id, sender: "member", body: values.message }),
  ]);
  if (ownerRes.error || messageRes.error) {
    // Don't leave a half-made conversation behind.
    await admin.from("counselling_conversation").delete().eq("id", conversation.id);
    throw new Error(
      `Could not start the conversation: ${ownerRes.error?.message ?? messageRes.error?.message}`,
    );
  }
  return ok({ id: conversation.id });
}

// ── Reading and replying ────────────────────────────────────────────────────

/** Is this person one of the two participants, and which one? */
async function loadForViewer(
  ctx: AuthContext,
  conversationId: string,
): Promise<{ conv: ConversationRow; viewer: Speaker } | null> {
  if (!UUID.test(conversationId)) return null;
  const admin = createAdminClient();
  const { data: conv } = await admin
    .from("counselling_conversation")
    .select("*")
    .eq("id", conversationId)
    .maybeSingle();
  if (!conv) return null;

  if (conv.counsellor_user_id === ctx.userId) {
    // A counsellor whose role was removed loses access, as in the RLS policy.
    return can(ctx, COUNSEL) ? { conv, viewer: "counsellor" } : null;
  }
  const { data: owner } = await admin
    .from("counselling_conversation_owner")
    .select("app_user_id")
    .eq("conversation_id", conversationId)
    .maybeSingle();
  return owner?.app_user_id === ctx.userId ? { conv, viewer: "member" } : null;
}

async function markRead(conversationId: string, viewer: Speaker) {
  const now = new Date().toISOString();
  await createAdminClient()
    .from("counselling_conversation")
    .update(viewer === "member" ? { requester_read_at: now } : { counsellor_read_at: now })
    .eq("id", conversationId);
}

/** Can the member still write? Not once the counsellor has stepped down. */
async function counsellorStillActive(conv: ConversationRow): Promise<boolean> {
  return (await counsellorUserIds(conv.assembly_id)).has(conv.counsellor_user_id);
}

export async function getConversation(
  ctx: AuthContext,
  conversationId: string,
): Promise<ConversationView | null> {
  const found = await loadForViewer(ctx, conversationId);
  if (!found) return null;
  const { conv, viewer } = found;
  const admin = createAdminClient();

  const { data: recent } = await admin
    .from("counselling_message")
    .select("id, sender, body, created_at")
    .eq("conversation_id", conv.id)
    .order("created_at", { ascending: false })
    .limit(300);
  const messages = (recent ?? []).reverse().map(asMessage);

  let other: ConversationView["other"];
  let canSend = conv.status === "open";
  if (viewer === "member") {
    const [{ data: profile }, { data: user }, photos, active] = await Promise.all([
      admin
        .from("counsellor_profile")
        .select("display_name, title")
        .eq("assembly_id", conv.assembly_id)
        .eq("app_user_id", conv.counsellor_user_id)
        .maybeSingle(),
      admin.from("app_user").select("full_name").eq("id", conv.counsellor_user_id).maybeSingle(),
      photosForUsers([conv.counsellor_user_id]),
      counsellorStillActive(conv),
    ]);
    other = {
      name: profile?.display_name ?? user?.full_name ?? "Counsellor",
      subtitle: profile?.title ?? null,
      photoUrl: photos.get(conv.counsellor_user_id) ?? null,
      phone: null,
    };
    canSend = canSend && active;
  } else {
    // Counsellor side: only what the member chose to share.
    let requesterPhoto: string | null = null;
    if (!conv.is_anonymous && conv.requester_member_id) {
      const { data: m } = await admin
        .from("member")
        .select("photo_path")
        .eq("id", conv.requester_member_id)
        .maybeSingle();
      requesterPhoto = await photoUrl(m?.photo_path);
    }
    other = {
      name: conv.requester_label,
      subtitle: conv.is_anonymous ? "Anonymous — their name is hidden from you" : null,
      photoUrl: requesterPhoto,
      phone: conv.is_anonymous ? null : conv.requester_phone,
    };
  }

  if (isUnread(conv, viewer)) await markRead(conv.id, viewer);

  return {
    id: conv.id,
    viewer,
    status: asStatus(conv.status),
    isAnonymous: conv.is_anonymous,
    topic: conv.topic,
    createdAt: conv.created_at,
    other,
    canSend,
    messages,
  };
}

/** New messages since `after` (the createdAt of the last one the page has). */
export async function pollConversation(
  ctx: AuthContext,
  conversationId: string,
  after: string | null,
): Promise<{ messages: ChatMessage[]; status: "open" | "closed" } | null> {
  const found = await loadForViewer(ctx, conversationId);
  if (!found) return null;
  const { conv, viewer } = found;

  let q = createAdminClient()
    .from("counselling_message")
    .select("id, sender, body, created_at")
    .eq("conversation_id", conv.id)
    .order("created_at", { ascending: true })
    .limit(200);
  if (after && !Number.isNaN(Date.parse(after))) q = q.gt("created_at", after);
  const { data } = await q;
  const messages = (data ?? []).map(asMessage);

  if (isUnread(conv, viewer)) await markRead(conv.id, viewer);
  return { messages, status: asStatus(conv.status) };
}

export async function sendMessage(
  ctx: AuthContext,
  conversationId: string,
  body: string,
): Promise<Result<ChatMessage>> {
  const found = await loadForViewer(ctx, conversationId);
  if (!found) return err(AppError.notFound("Conversation not found"));
  const { conv, viewer } = found;
  if (conv.status !== "open")
    return err(new AppError("validation", "This conversation has ended."));
  if (viewer === "member" && !(await counsellorStillActive(conv)))
    return err(
      new AppError(
        "validation",
        "This counsellor is no longer available. Please start a conversation with another counsellor.",
      ),
    );

  const admin = createAdminClient();
  const { data: message, error } = await admin
    .from("counselling_message")
    .insert({ conversation_id: conv.id, sender: viewer, body })
    .select("id, sender, body, created_at")
    .single();
  if (error || !message) throw new Error(`Could not send: ${error?.message}`);

  await admin
    .from("counselling_conversation")
    .update({
      last_message_at: message.created_at,
      last_sender: viewer,
      ...(viewer === "member"
        ? { requester_read_at: message.created_at }
        : { counsellor_read_at: message.created_at }),
    })
    .eq("id", conv.id);

  return ok(asMessage(message));
}

export async function closeConversation(
  ctx: AuthContext,
  conversationId: string,
): Promise<Result<true>> {
  const found = await loadForViewer(ctx, conversationId);
  if (!found) return err(AppError.notFound("Conversation not found"));
  if (found.conv.status === "closed") return ok(true);
  const { error } = await createAdminClient()
    .from("counselling_conversation")
    .update({ status: "closed", closed_at: new Date().toISOString() })
    .eq("id", found.conv.id);
  if (error) throw new Error(`Could not end the conversation: ${error.message}`);
  return ok(true);
}

// ── Lists ───────────────────────────────────────────────────────────────────

const byRecent = (a: ConversationSummary, b: ConversationSummary) =>
  (a.status === b.status ? 0 : a.status === "open" ? -1 : 1) ||
  b.lastMessageAt.localeCompare(a.lastMessageAt);

/** Conversations this person started (as a member). */
export async function listMyConversations(ctx: AuthContext): Promise<ConversationSummary[]> {
  const admin = createAdminClient();
  const { data: owned } = await admin
    .from("counselling_conversation_owner")
    .select("conversation_id")
    .eq("app_user_id", ctx.userId);
  const ids = (owned ?? []).map((o) => o.conversation_id);
  if (ids.length === 0) return [];

  const { data: rows } = await admin
    .from("counselling_conversation")
    .select("*")
    .in("id", ids);
  const convs = (rows ?? []) as ConversationRow[];
  const counsellorIds = [...new Set(convs.map((c) => c.counsellor_user_id))];

  const [{ data: profiles }, { data: users }, photos] = await Promise.all([
    admin
      .from("counsellor_profile")
      .select("app_user_id, assembly_id, display_name, title")
      .in("app_user_id", counsellorIds),
    admin.from("app_user").select("id, full_name").in("id", counsellorIds),
    photosForUsers(counsellorIds),
  ]);

  return convs
    .map((c) => {
      const p = (profiles ?? []).find(
        (x) => x.app_user_id === c.counsellor_user_id && x.assembly_id === c.assembly_id,
      );
      return {
        id: c.id,
        name:
          p?.display_name ??
          users?.find((u) => u.id === c.counsellor_user_id)?.full_name ??
          "Counsellor",
        subtitle: p?.title ?? null,
        photoUrl: photos.get(c.counsellor_user_id) ?? null,
        topic: c.topic,
        isAnonymous: c.is_anonymous,
        status: asStatus(c.status),
        lastMessageAt: c.last_message_at,
        unread: isUnread(c, "member"),
      };
    })
    .sort(byRecent);
}

/** The counsellor's inbox: conversations members started with them. */
export async function listInbox(ctx: AuthContext): Promise<ConversationSummary[]> {
  requirePermission(ctx, COUNSEL);
  const { data: rows } = await createAdminClient()
    .from("counselling_conversation")
    .select("*")
    .eq("counsellor_user_id", ctx.userId)
    .order("last_message_at", { ascending: false })
    .limit(200);

  return ((rows ?? []) as ConversationRow[])
    .map((c) => ({
      id: c.id,
      name: c.requester_label,
      subtitle: null, // the label already says "Anonymous · CODE"
      photoUrl: null,
      topic: c.topic,
      isAnonymous: c.is_anonymous,
      status: asStatus(c.status),
      lastMessageAt: c.last_message_at,
      unread: isUnread(c, "counsellor"),
    }))
    .sort(byRecent);
}

/**
 * Unread conversations for the menu badge — both as a member and as a
 * counsellor. Uses the signed-in client, so RLS decides what's visible, and
 * quietly returns 0 if anything is off (it must never break the page).
 * Cached per request, so the layout and Home share one query.
 */
export const unreadCounsellingCount = cache(async (ctx: AuthContext): Promise<number> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("counselling_conversation")
      .select(
        "counsellor_user_id, status, last_sender, last_message_at, requester_read_at, counsellor_read_at",
      )
      .eq("status", "open")
      .limit(200);
    if (error || !data) return 0;
    return data.filter((c) =>
      isUnread(c, c.counsellor_user_id === ctx.userId ? "counsellor" : "member"),
    ).length;
  } catch {
    return 0;
  }
});

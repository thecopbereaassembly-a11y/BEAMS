import { NextResponse, type NextRequest } from "next/server";
import { getAuthContext } from "@/lib/auth/context";
import { pollConversation } from "@/modules/counselling/counselling.service";

/**
 * The chat page asks this every few seconds for messages newer than the last
 * one it has. Only the two participants get an answer; anyone else gets 404,
 * the same as a conversation that doesn't exist.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ conversationId: string }> },
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Sign in again" }, { status: 401 });

  const { conversationId } = await params;
  const after = request.nextUrl.searchParams.get("after");
  const result = await pollConversation(ctx, conversationId, after);
  if (!result) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(result, {
    headers: { "Cache-Control": "no-store, private" },
  });
}

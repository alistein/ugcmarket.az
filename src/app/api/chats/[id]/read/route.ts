import { z } from "zod";
import { ChatReadInput } from "@/schemas/chat";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { markChatRead } from "@/server/services/chats";

/** The chat is on screen up to this message. */
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const id = z.uuid().parse((await params).id);
  const input = await parseBody(req, ChatReadInput);
  return ok(await markChatRead(await requireRole("brand", "creator"), id, input));
});

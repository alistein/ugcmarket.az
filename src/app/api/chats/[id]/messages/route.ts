import { z } from "zod";
import { ChatMessageInput } from "@/schemas/chat";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { sendChatMessage } from "@/server/services/chats";

/** Sends a message. The brand's first one opens the chat. */
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const id = z.uuid().parse((await params).id);
  const input = await parseBody(req, ChatMessageInput);
  return ok(await sendChatMessage(await requireRole("brand", "creator"), id, input));
});

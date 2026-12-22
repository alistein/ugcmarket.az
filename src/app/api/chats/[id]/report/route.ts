import { z } from "zod";
import { ChatReportInput } from "@/schemas/chat";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { reportChat } from "@/server/services/chats";

/** Reports the chat to the founders, and closes it if asked. */
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const id = z.uuid().parse((await params).id);
  const input = await parseBody(req, ChatReportInput);
  return ok(await reportChat(await requireRole("brand", "creator"), id, input));
});

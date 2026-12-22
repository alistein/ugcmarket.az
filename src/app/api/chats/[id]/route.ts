import { z } from "zod";
import { ChatDetailQuery } from "@/schemas/chat";
import { requireRole } from "@/server/auth";
import { handler, ok, parseQuery } from "@/server/http/handler";
import { getChat } from "@/server/services/chats";

/** One chat; `?after=<message id>`: only newer messages. The id is the application's. */
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const id = z.uuid().parse((await params).id);
  const { after } = parseQuery(req, ChatDetailQuery);
  return ok(await getChat(await requireRole("brand", "creator"), id, after));
});

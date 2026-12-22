import { requireRole } from "@/server/auth";
import { handler, ok } from "@/server/http/handler";
import { listChats } from "@/server/services/chats";

/** The signed-in side's chats, newest first, each with its last message. */
export const GET = handler(async () => ok(await listChats(await requireRole("brand", "creator"))));

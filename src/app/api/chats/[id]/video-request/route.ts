import { z } from "zod";
import { requireRole } from "@/server/auth";
import { handler, ok } from "@/server/http/handler";
import { requestChatVideo } from "@/server/services/chats";

/** The brand asks the accepted creator for the video's link (once in 24 hours). */
export const POST = handler<{ id: string }>(async (_req, { params }) => {
  const id = z.uuid().parse((await params).id);
  return ok(await requestChatVideo(await requireRole("brand"), id));
});

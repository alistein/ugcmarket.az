import { MediaKitInput } from "@/schemas";
import { handler, parseBody } from "@/server/http/handler";
import { mediaKitImage } from "@/server/tools/media-kit-image";

/**
 * Media kit maker: the form in, one PNG out. No sign-in, nothing stored. POST so the creator's
 * name and numbers stay out of URLs and logs.
 */
export const POST = handler(async (req) => mediaKitImage(await parseBody(req, MediaKitInput)));

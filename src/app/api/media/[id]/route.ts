import { jsonError, NOT_FOUND_MESSAGE } from "@/server/http";
import { getMediaForViewer } from "@/server/media";
import { getCurrentAuthor } from "@/server/session";

export async function GET(_request: Request, ctx: RouteContext<"/api/media/[id]">) {
  const { id } = await ctx.params;
  const viewer = await getCurrentAuthor();
  const media = await getMediaForViewer(id, viewer?.id ?? null);
  if (!media) return jsonError(404, NOT_FOUND_MESSAGE);

  return new Response(Buffer.from(media.bytes), {
    headers: {
      "Content-Type": media.mimeType,
      // Image ids never change content, so published images can be cached for good.
      "Cache-Control": media.isPublic ? "public, max-age=31536000, immutable" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}

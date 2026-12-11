import { NextResponse } from "next/server";
import { jsonError, UNAUTHORIZED_MESSAGE, zodFieldErrors } from "@/server/http";
import { addProjectMedia } from "@/server/media";
import { getCurrentAuthor } from "@/server/session";
import { MAX_MEDIA_BYTES } from "@/server/showcase";
import { mediaAltSchema } from "@/server/validation";

export async function POST(request: Request, ctx: RouteContext<"/api/projects/[slug]/media">) {
  const author = await getCurrentAuthor();
  if (!author) return jsonError(401, UNAUTHORIZED_MESSAGE);
  const { slug } = await ctx.params;

  // Reject oversized bodies before buffering them (multipart overhead allowed).
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_MEDIA_BYTES + 64_000) {
    return jsonError(400, "Zdjęcie jest za duże (maks. 2,5 MB).");
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(400, "Wyślij zdjęcie jako formularz (multipart/form-data).");
  }
  const file = form.get("file");
  if (!(file instanceof File)) return jsonError(400, "Wybierz plik ze zdjęciem.");
  const alt = mediaAltSchema.safeParse(form.get("alt") ?? "");
  if (!alt.success) {
    const fields = zodFieldErrors(alt.error);
    const message = Object.values(fields)[0] ?? "Opisz zdjęcie.";
    return jsonError(400, message, { fields: { alt: message } });
  }
  if (file.size > MAX_MEDIA_BYTES) return jsonError(400, "Zdjęcie jest za duże (maks. 2,5 MB).");

  const result = await addProjectMedia(
    author.id,
    slug,
    new Uint8Array(await file.arrayBuffer()),
    alt.data,
  );
  if (!result.ok) return jsonError(result.status, result.error);
  return NextResponse.json(result.value, { status: 201 });
}

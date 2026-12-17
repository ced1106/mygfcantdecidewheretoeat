import { errorResponse } from "@/lib/api";
import { requireApiUser } from "@/lib/auth";
import { storeImage } from "@/lib/uploads";

/** POST /api/uploads  multipart form with a `file` field. Returns { url }. */
export async function POST(request: Request): Promise<Response> {
  const authResult = await requireApiUser();
  if ("response" in authResult) return authResult.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Send the image as multipart form data" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Missing file" }, { status: 400 });

  try {
    return Response.json({ url: await storeImage(file) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

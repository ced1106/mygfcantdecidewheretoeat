/** Small helpers shared by route handlers. */

export async function readJson(request: Request): Promise<{ ok: true; body: unknown } | { ok: false; response: Response }> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false, response: Response.json({ error: "Body must be JSON" }, { status: 400 }) };
  }
}

/** Errors that carry an HTTP status become that response; anything else is rethrown. */
export function errorResponse(error: unknown): Response {
  if (error instanceof Error && "status" in error && typeof error.status === "number") {
    return Response.json({ error: error.message }, { status: error.status });
  }
  throw error;
}

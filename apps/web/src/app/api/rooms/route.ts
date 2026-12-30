import { type NextRequest, NextResponse } from "next/server";
import { codeSchema, command } from "@/features/rooms/model";
import { getAuth } from "@/lib/auth/server";
import { change, detail, library, RoomError } from "@/server/rooms";

const headers = { "Cache-Control": "private, no-store" };
async function handle(request: NextRequest) {
  try {
    const write = request.method === "POST";
    if (
      write &&
      (request.headers.get("origin") !== request.nextUrl.origin ||
        !request.headers.get("content-type")?.startsWith("application/json"))
    )
      throw new RoomError(403, "Open Hoppin in this browser and try again.");
    const auth = getAuth();
    const session = await auth?.getSession();
    if (session?.error)
      throw new RoomError(503, "Couldn’t verify your session. Try again.");
    const user = session?.data?.user ?? null;
    const tokens = new Map<string, string>();
    for (const cookie of request.cookies.getAll()) {
      if (
        /^hp-[a-z0-9]{8}$/.test(cookie.name) &&
        /^[a-f0-9]{64}$/.test(cookie.value)
      )
        tokens.set(cookie.name.slice(3), cookie.value);
    }
    const ctx = { user, tokens };
    if (!write) {
      const code = request.nextUrl.searchParams.get("code");
      if (code === null)
        return NextResponse.json(await library(ctx), { headers });
      const result = codeSchema.safeParse(code);
      if (!result.success) throw new RoomError(400, "Check your room code.");
      return NextResponse.json(await detail(ctx, result.data), { headers });
    }
    const parsed = command.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      throw new RoomError(400, "Check the room details and try again.");
    const source =
      request.headers.get("x-real-ip") ??
      request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ??
      "local";
    const { code, cookie } = await change(ctx, parsed.data, source);
    const response = NextResponse.json({ code }, { headers });
    if (cookie)
      response.cookies.set(`hp-${code}`, cookie.token, {
        httpOnly: true,
        sameSite: "lax",
        secure: request.nextUrl.protocol === "https:",
        path: "/api/rooms",
        expires: cookie.until,
      });
    return response;
  } catch (error) {
    const failure =
      error instanceof RoomError
        ? error
        : new RoomError(
            503,
            "Rooms are unavailable right now. Try again shortly.",
          );
    return NextResponse.json(
      { error: failure.message },
      { status: failure.status, headers },
    );
  }
}
export { handle as GET, handle as POST };

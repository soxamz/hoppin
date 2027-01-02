import type { NextRequest } from "next/server";
import { z } from "zod";
import { mediaCommand } from "@/features/rooms/files";
import { codeSchema } from "@/features/rooms/model";
import { fileResponse, listFiles, mutateFiles } from "@/server/media";
import { roomIdentity } from "@/server/room-session";
import { RoomError } from "@/server/rooms";

async function handle(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const ctx = await roomIdentity(request);
    if (request.method === "POST") {
      if (
        request.headers.get("origin") !== request.nextUrl.origin ||
        !request.headers.get("content-type")?.startsWith("application/json")
      )
        throw new RoomError(403, "Invalid origin.");
      const parsed = mediaCommand.safeParse(
        await request.json().catch(() => null),
      );
      if (!parsed.success)
        throw new RoomError(
          400,
          "Check the file name and size. Files must be 32 MB or smaller.",
        );
      return Response.json(await mutateFiles(ctx, parsed.data), { headers });
    }
    const params = request.nextUrl.searchParams;
    const code = codeSchema.safeParse(params.get("code"));
    if (!code.success) throw new RoomError(400, "Invalid room code.");
    if (!params.has("id"))
      return Response.json(await listFiles(ctx, code.data), { headers });
    const item = z.uuid().safeParse(params.get("id"));
    if (!item.success) throw new RoomError(400, "Invalid file.");
    return await fileResponse(
      ctx,
      code.data,
      item.data,
      params.get("mode") ?? "download",
      request.headers.get("range"),
    );
  } catch (error) {
    const failure =
      error instanceof RoomError
        ? error
        : new RoomError(503, "File service unavailable. Try again.");
    return Response.json(
      { error: failure.message },
      { headers, status: failure.status },
    );
  }
}
export { handle as GET, handle as POST };

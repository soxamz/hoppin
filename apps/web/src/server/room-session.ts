import type { NextRequest } from "next/server";
import { getAuth } from "@/lib/auth/server";
import { RoomError } from "./rooms";
export async function roomIdentity(request: NextRequest) {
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
  return ctx;
}

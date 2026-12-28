import { schema } from "@hoppin/db";
import { connection } from "next/server";
import { getAuth } from "@/lib/auth/server";
import { services } from "@/server/services";

export async function GET() {
  return account(false);
}

export async function POST() {
  return account(true);
}

async function account(sync: boolean) {
  await connection();
  const auth = getAuth();
  if (!auth) {
    return Response.json(
      { error: "Authentication unavailable" },
      { status: 503 },
    );
  }
  const { data: session, error } = await auth.getSession();
  if (error) {
    return Response.json(
      { error: "Authentication unavailable" },
      { status: 503 },
    );
  }
  if (!session?.user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id, name, email, emailVerified, image } = session.user;
  const profile = { id, name, email, emailVerified, image: image ?? null };
  if (!sync) {
    return Response.json(
      { user: profile },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const [user] = await services()
    .db.insert(schema.user)
    .values(profile)
    .onConflictDoUpdate({
      target: schema.user.id,
      set: { name, email, emailVerified, image: profile.image },
    })
    .returning();
  return Response.json(
    { user },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

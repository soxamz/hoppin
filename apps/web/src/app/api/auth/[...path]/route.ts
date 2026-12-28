import { connection } from "next/server";
import { getAuth } from "@/lib/auth/server";

type Context = { params: Promise<{ path: string[] }> };
type Method = keyof ReturnType<
  NonNullable<ReturnType<typeof getAuth>>["handler"]
>;

function handler(method: Method) {
  return async (request: Request, context: Context) => {
    await connection();
    const auth = getAuth();
    if (!auth) {
      return Response.json(
        { error: "Authentication unavailable" },
        { status: 503 },
      );
    }
    return auth.handler()[method](request, context);
  };
}

export const GET = handler("GET");
export const POST = handler("POST");
export const PUT = handler("PUT");
export const PATCH = handler("PATCH");
export const DELETE = handler("DELETE");

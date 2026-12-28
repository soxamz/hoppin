import createClient from "openapi-fetch";
import type { paths } from "../generated/api";
export type { paths };
export function createMLClient(baseUrl: string, token: string) {
  return createClient<paths>({
    baseUrl,
    headers: { Authorization: `Bearer ${token}` },
    fetch: (request) =>
      fetch(request, {
        signal: AbortSignal.timeout(10000),
        cache: "no-store",
        redirect: "error",
      }),
  });
}

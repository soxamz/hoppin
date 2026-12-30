"use client";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Arrow } from "../landing/elements";

const profile = z.object({
  user: z.object({ id: z.string(), name: z.string(), email: z.string() }),
});
export async function readAccount(
  method: "GET" | "POST",
  signal?: AbortSignal,
) {
  const response = await fetch("/api/account", {
    method,
    signal,
    cache: "no-store",
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Account service unavailable");
  return profile.parse(await response.json()).user;
}
export function useAccount() {
  return useQuery({
    queryKey: ["account"],
    queryFn: ({ signal }) => readAccount("GET", signal),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
}
export function AccountLink() {
  const { data } = useAccount();
  if (data)
    return (
      <button type="button" data-act="desk" className="pill">
        My rooms <Arrow />
      </button>
    );
  return (
    <a className="pill" href="/sign-in">
      Sign in <Arrow />
    </a>
  );
}
export function AccountMenu() {
  const { data } = useAccount();
  return data ? (
    <a href="/account">Manage account</a>
  ) : (
    <a href="/sign-in">Sign in</a>
  );
}

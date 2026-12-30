"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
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
  const client = useQueryClient();
  useEffect(() => {
    function refresh() {
      client.removeQueries({ predicate: (q) => q.queryKey[0] !== "account" });
      void client.resetQueries({ queryKey: ["account"] });
    }
    function onStorage(event: StorageEvent) {
      if (event.key === "hoppin:session-change") refresh();
    }
    function onRestore(event: PageTransitionEvent) {
      if (event.persisted) refresh();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onRestore);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onRestore);
    };
  }, [client]);
  return useQuery({
    queryKey: ["account"],
    queryFn: ({ signal }) => readAccount("GET", signal),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
}
export function notifySessionChange() {
  try {
    localStorage.setItem("hoppin:session-change", String(Date.now()));
  } catch {
    // Focus revalidation also works when storage is disabled.
  }
}

export function roomsPath() {
  return new URLSearchParams(location.search).get("next") === "create"
    ? "/dashboard?next=create"
    : "/dashboard";
}

export function useMember(required = true) {
  const account = useAccount();
  useEffect(() => {
    if (required && account.isSuccess && !account.data)
      location.replace("/sign-in");
  }, [required, account.isSuccess, account.data]);
  return account;
}

export function SessionStatus({
  failed,
  retry,
}: {
  failed: boolean;
  retry: () => void;
}) {
  if (!failed) return <p aria-live="polite">Checking your session…</p>;
  return (
    <div className="member">
      <p role="alert">We couldn’t check your session.</p>
      <button className="softLink" type="button" onClick={retry}>
        Try again
      </button>
    </div>
  );
}

export function AccountLink() {
  const { data } = useAccount();
  if (data)
    return (
      <a href="/dashboard" className="pill">
        My rooms <Arrow />
      </a>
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

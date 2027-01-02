"use client";
import { PinIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { MediaCommand } from "./files";
import type { Command, Room } from "./model";

export async function read<T>(
  path: string,
  signal?: AbortSignal,
  body?: Command | MediaCommand,
): Promise<T> {
  const response = await fetch(`/api/rooms${path}`, {
    signal,
    cache: "no-store",
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error || "Unable to open this room.");
  return result;
}
export function useChange(done?: (code: string) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (action: Command) =>
      read<{ code: string }>("", undefined, action),
    onSuccess: async ({ code }) => {
      if (done) done(code);
      else await client.invalidateQueries({ queryKey: ["rooms"] });
    },
    retry: false,
    gcTime: 0,
  });
}
export function useClock(rooms: Room[]) {
  const [now, setNow] = useState(0);
  const deadline = rooms.reduce((next, room) => {
    const when = room.expires ? Date.parse(room.expires) : Infinity;
    return when > now && when < next ? when : next;
  }, Infinity);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = Number.isFinite(deadline)
      ? setTimeout(tick, Math.max(0, deadline - Date.now() + 5))
      : undefined;
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline]);
  return now;
}
export function dateLabel(time: string) {
  return new Date(time).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}
export function Pin({ room }: { room: Room }) {
  const change = useChange();
  return (
    <>
      <button
        className="pinAction"
        type="button"
        aria-pressed={room.pinned}
        aria-label={(room.pinned ? "Unpin " : "Pin ") + room.name}
        disabled={change.isPending}
        onClick={() =>
          change.mutate({
            action: "pin",
            code: room.code,
            pinned: !room.pinned,
          })
        }
      >
        <HugeiconsIcon
          icon={PinIcon}
          size={18}
          fill={room.pinned ? "currentColor" : "none"}
        />
      </button>
      {change.error && <small role="alert">{change.error.message}</small>}
    </>
  );
}
export function Problem({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <div className="deskEmpty">
      <p role="alert">{error.message}</p>
      <button className="softLink" type="button" onClick={retry}>
        Try again
      </button>
    </div>
  );
}

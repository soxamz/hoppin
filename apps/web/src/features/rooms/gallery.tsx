import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  Download01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { dateLabel, Problem, read, useChange } from "./client";
import { type Asset, type Collection, formatSize } from "./files";
import type { Room } from "./model";
import { Transfers } from "./transfers";

export function Retention({ room, guest }: { room: Room; guest: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const change = useChange();
  if (!room.expires || (room.owner && guest)) return null;
  return (
    <section className="keepRoom">
      {room.owner ? (
        <>
          <button
            type="button"
            className="inlineLink"
            onClick={() => {
              change.reset();
              dialog.current?.showModal();
            }}
          >
            Make room permanent
          </button>
          <dialog ref={dialog} aria-labelledby="keepTitle">
            <h2 id="keepTitle">
              Keep <em>{room.name}?</em>
            </h2>
            <p>
              This removes the closing date for everyone. Files stay until
              deleted or the room is closed. Every other person with files here
              must agree first. This change is permanent.
            </p>
            {change.error && <p role="alert">{change.error.message}</p>}
            <div className="accessActions">
              <button
                type="button"
                className="softLink"
                onClick={() => dialog.current?.close()}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={change.isPending}
                className="btn"
                onClick={() =>
                  change.mutate({ action: "keep", code: room.code })
                }
              >
                Keep room
              </button>
            </div>
          </dialog>
        </>
      ) : (
        <>
          <label>
            <input
              type="checkbox"
              disabled={change.isPending}
              checked={room.allowRetention}
              onChange={(e) =>
                change.mutate({
                  action: "retention",
                  code: room.code,
                  allow: e.target.checked,
                })
              }
            />{" "}
            Let the host keep my files if this room becomes permanent
          </label>
          <p>
            You can change your mind until the host removes the closing date.
            You can still remove your files while you have access.
          </p>
          {change.error && <p role="alert">{change.error.message}</p>}
        </>
      )}
    </section>
  );
}
function fileUrl(code: string, file: Asset, mode: string) {
  return `/api/rooms/media?code=${code}&id=${file.id}&mode=${mode}`;
}
function kind(f: Asset) {
  return f.mime.startsWith("image/")
    ? "Photos"
    : f.mime.startsWith("video/")
      ? "Videos"
      : "Documents";
}

function TextPreview({ url }: { url: string }) {
  const result = useQuery({
    queryKey: ["rooms", "text", url],
    queryFn: async ({ signal }) => {
      const response = await fetch(url, { signal, cache: "no-store" });
      if (!response.ok) throw new Error();
      const text = await response.text();
      return text.length > 6000 ? `${text.slice(0, 6000)}…` : text;
    },
    gcTime: 0,
    retry: false,
    staleTime: Infinity,
  });
  return (
    <pre>
      {result.isError ? "Preview unavailable" : (result.data ?? "Opening…")}
    </pre>
  );
}

function Print({
  code,
  file,
  large = false,
}: {
  code: string;
  file: Asset;
  large?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const type = kind(file);
  const ext = file.name.split(".").pop();
  const title = file.name.slice(0, file.name.lastIndexOf("."));
  const url = fileUrl(code, file, "view");
  if (large && file.mime.startsWith("text/")) return <TextPreview url={url} />;
  if (large && type === "Videos" && !broken)
    return (
      <video
        src={url}
        controls
        muted
        playsInline
        preload="metadata"
        onError={() => setBroken(true)}
      />
    );
  if (
    type === "Photos" &&
    !broken &&
    (large || file.thumbnail || file.size <= 2 * 1024 * 1024)
  )
    return (
      <Image
        alt={large ? file.name : ""}
        unoptimized
        width={480}
        height={480}
        src={large ? url : fileUrl(code, file, "thumb")}
        onError={() => setBroken(true)}
      />
    );
  return (
    <span
      className="fileJacket"
      data-kind={type}
      data-pdf={ext?.toLowerCase() === "pdf"}
    >
      <small>{ext}</small>
      <span>{type === "Videos" ? "▶" : title}</span>
      <i>
        {broken
          ? "Download to view"
          : type === "Videos"
            ? "Play video"
            : type === "Photos"
              ? "View photo"
              : large
                ? "Download to open"
                : formatSize(file.size)}
      </i>
    </span>
  );
}

function Viewer({
  room,
  files,
  collection,
  index,
  select,
  close,
}: {
  room: Room;
  files: Asset[];
  collection: Asset[];
  index: number;
  select: (id: string) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [confirm, setConfirm] = useState(false);
  const client = useQueryClient();
  const file = files[index];
  const [paired, setPaired] = useState(Boolean(file?.match && !file.reviewed));
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const match = collection.find((f) => f.id === file?.match);
  const canChange = room.owner || file?.mine;
  const change = useMutation({
    mutationFn: (action: "review" | "remove") =>
      read("/media", undefined, { action, code: room.code, id: file.id }),
    onSuccess: () => {
      close();
      void client.invalidateQueries({ queryKey: ["rooms"] });
    },
    retry: false,
  });
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  function move(step: number) {
    if (change.isPending || confirm) return;
    const next = files[(index + step + files.length) % files.length];
    change.reset();
    setPaired(Boolean(next.match && !next.reviewed));
    select(next.id);
  }
  if (!file) return null;
  return (
    <dialog
      ref={dialog}
      className="fileViewer"
      aria-label="File preview"
      onCancel={close}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLVideoElement || files.length < 2) return;
        if (e.key === "ArrowLeft") move(-1);
        if (e.key === "ArrowRight") move(1);
      }}
    >
      <div className="viewerBar">
        <button type="button" aria-label="Close preview" onClick={close}>
          <HugeiconsIcon icon={Cancel01Icon} />
        </button>
        {match && (
          <button
            type="button"
            className="inlineLink"
            aria-pressed={paired}
            onClick={() => setPaired(!paired)}
          >
            {paired ? "View alone" : "Compare"}
          </button>
        )}
        <span>
          {index + 1} / {files.length}
        </span>
        {files.length > 1 &&
          [-1, 1].map((d) => (
            <button
              key={d}
              type="button"
              disabled={change.isPending || confirm}
              aria-label={d === 1 ? "Next file" : "Previous file"}
              onClick={() => move(d)}
            >
              <HugeiconsIcon
                icon={d === 1 ? ArrowRight01Icon : ArrowLeft01Icon}
              />
            </button>
          ))}
      </div>
      <div
        className="comparison"
        data-pair={paired && !!match}
        key={file.id}
        onTouchStart={(event) => {
          const point = event.touches[0];
          swipe.current =
            event.touches.length === 1 &&
            event.target instanceof HTMLImageElement
              ? { x: point.clientX, y: point.clientY }
              : null;
        }}
        onTouchEnd={(event) => {
          const start = swipe.current;
          swipe.current = null;
          if (!start || files.length < 2) return;
          const point = event.changedTouches[0];
          const dx = point.clientX - start.x;
          if (
            Math.abs(dx) > 60 &&
            Math.abs(dx) > 2 * Math.abs(point.clientY - start.y)
          )
            move(dx < 0 ? 1 : -1);
        }}
      >
        {(paired && match ? [file, match] : [file]).map((f) => (
          <figure key={f.id}>
            <div className="lightbox">
              <Print file={f} code={room.code} large />
            </div>
            <figcaption>
              <div>
                <strong title={f.name}>{f.name}</strong>
                <small>
                  {f.mine ? "You" : f.by} · {dateLabel(f.created)} ·{" "}
                  {formatSize(f.size)}
                </small>
              </div>
              <a
                href={fileUrl(room.code, f, "download")}
                download={f.name}
                aria-label={`Download ${f.name}`}
              >
                <HugeiconsIcon icon={Download01Icon} />
              </a>
            </figcaption>
          </figure>
        ))}
      </div>
      {change.error && <p role="alert">{change.error.message}</p>}
      {canChange && (
        <div className="viewerBar">
          {confirm ? (
            <>
              <p>Remove “{file.name}” for everyone?</p>
              <button
                type="button"
                className="softLink"
                onClick={() => setConfirm(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="removePerson"
                disabled={change.isPending}
                onClick={() => change.mutate("remove")}
              >
                Confirm removal
              </button>
            </>
          ) : (
            <>
              {match && !file.reviewed && paired && (
                <>
                  <p>{file.reason}</p>
                  <button
                    type="button"
                    className="inlineLink"
                    disabled={change.isPending}
                    onClick={() => change.mutate("review")}
                  >
                    Keep both
                  </button>
                </>
              )}
              <button
                type="button"
                className="removePerson"
                disabled={change.isPending}
                onClick={() => setConfirm(true)}
              >
                {paired && match ? "Remove first file" : "Remove file"}
              </button>
            </>
          )}
        </div>
      )}
    </dialog>
  );
}

export function Gallery({ room, visible }: { room: Room; visible: boolean }) {
  const [filter, setFilter] = useState("All files");
  const [search, setSearch] = useState("");
  const [selected, select] = useState("");
  const [limit, setLimit] = useState(12);
  const { code } = room;
  const query = useQuery({
    queryKey: ["rooms", "files", code],
    queryFn: ({ signal }) => read<Collection>(`/media?code=${code}`, signal),
    gcTime: 0,
    retry: false,
    enabled: visible,
    refetchInterval: (q) =>
      q.state.data?.files.some(
        (file) => file.status === "queued" || file.status === "running",
      )
        ? 3500
        : 20000,
  });
  const all = query.data?.files ?? [];
  const review = (f: Asset) =>
    !!f.match && !f.reviewed && (room.owner || f.mine);
  const reviews = all.filter(review);
  const results = all.filter(
    (f) =>
      (filter === "All files" ||
        (filter === "Review" ? review(f) : kind(f) === filter)) &&
      `${f.name} ${f.by}`.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const sequence = results.some((f) => f.id === selected) ? results : reviews;
  const index = sequence.findIndex((f) => f.id === selected);
  const canAdd = room.owner || room.role === "contributor";
  const busy = all.filter(
    (file) => file.status === "running" || file.status === "queued",
  ).length;
  const failed = all.some((file) => file.status === "failed");
  return (
    <section hidden={!visible} className="fileShelf" aria-label="Room files">
      {canAdd && (
        <Transfers code={code} visible={visible} empty={!all.length} />
      )}
      {query.error ? (
        <Problem error={query.error} retry={() => query.refetch()} />
      ) : query.isPending ? (
        <output>Checking the collection…</output>
      ) : !all.length ? (
        !canAdd && <p>This room is ready for its first file.</p>
      ) : (
        <>
          <div className="shelfTools">
            <select
              aria-label="File type"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setLimit(12);
              }}
            >
              {[
                "All files",
                "Photos",
                "Videos",
                "Documents",
                ...(reviews.length || filter === "Review" ? ["Review"] : []),
              ].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <input
              type="search"
              value={search}
              aria-label="Search files by name or person"
              placeholder="Find files"
              onChange={(e) => {
                setSearch(e.target.value);
                setLimit(12);
              }}
            />
            <small>
              {all.length} / 200 · {formatSize(query.data.used)} of 512 MB
            </small>
          </div>
          {busy > 0 && (
            <output>
              Organizing {busy} {busy === 1 ? "file" : "files"}…
            </output>
          )}
          {failed && (
            <small>
              Some files couldn’t be analyzed. Downloads still work.
            </small>
          )}
          {reviews.length > 0 && (
            <button
              type="button"
              className="reviewCall"
              onClick={() => select(reviews[0].id)}
            >
              <span aria-hidden="true">❐</span> Review {reviews.length} possible{" "}
              {reviews.length === 1 ? "match" : "matches"}{" "}
              <span aria-hidden="true">↗</span>
            </button>
          )}
          <div className="printShelf">
            {results.slice(0, limit).map((file) => (
              <button
                key={file.id}
                type="button"
                onClick={() => select(file.id)}
                aria-label={`Open ${file.name}`}
              >
                <span className="printArt">
                  <Print code={code} file={file} />
                  {review(file) && <small>{file.reason}</small>}
                </span>
                <strong title={file.name}>{file.name}</strong>
                <small>
                  {file.mine ? "You" : file.by} · {formatSize(file.size)}
                </small>
              </button>
            ))}
          </div>
          {!results.length && (
            <p>
              {filter === "Review" && !search
                ? "All caught up."
                : "No matching files."}{" "}
              <button
                type="button"
                className="inlineLink"
                onClick={() => {
                  setFilter("All files");
                  setSearch("");
                }}
              >
                Show all files
              </button>
            </p>
          )}
          {results.length > limit && (
            <button
              type="button"
              className="softLink"
              onClick={() => setLimit(limit + 12)}
            >
              Show more files
            </button>
          )}
          {index >= 0 && (
            <Viewer
              room={room}
              files={sequence}
              collection={all}
              index={index}
              select={select}
              close={() => select("")}
            />
          )}
        </>
      )}
    </section>
  );
}

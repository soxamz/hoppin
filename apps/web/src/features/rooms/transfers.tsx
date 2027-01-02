import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { read } from "./client";
import { fileLimit, fileMime, formatSize, formats } from "./files";

const accepted =
  "JPG, PNG, WebP, MP4, WebM or PDF up to 32 MB. TXT, CSV or MD up to 1 MB.";
type Transfer = {
  id: number;
  file: File;
  step: string;
  percent: number;
  error?: string;
};

function put(
  url: string,
  file: File,
  signal: AbortSignal,
  progress: (percent: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const xhr = new XMLHttpRequest();
    const cancel = () => xhr.abort();
    signal.addEventListener("abort", cancel, { once: true });
    xhr.open("PUT", url);
    xhr.setRequestHeader("If-None-Match", "*");
    xhr.timeout = 285000;
    const fail = () =>
      reject(
        new Error("Transfer interrupted. Check your connection and retry."),
      );
    xhr.upload.onprogress = (e) =>
      progress(Math.round((100 * e.loaded) / file.size));
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300 ? resolve() : fail();
    xhr.onerror = xhr.ontimeout = xhr.onabort = fail;
    xhr.onloadend = () => signal.removeEventListener("abort", cancel);
    xhr.send(file);
  });
}

export function Transfers({
  code,
  empty,
  visible,
}: {
  code: string;
  empty: boolean;
  visible: boolean;
}) {
  const client = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [queue, setQueue] = useState<Transfer[]>([]);
  const [drag, setDrag] = useState(false);
  const [notice, setNotice] = useState("");
  const serial = useRef(0);
  const active = useRef(new Map<number, AbortController>());
  useEffect(() => {
    const running = active.current;
    return () => {
      for (const task of running.values()) task.abort();
    };
  }, []);
  useEffect(() => {
    if (!visible) return;
    function add(files: FileList) {
      const batch = Array.from(files)
        .slice(0, 20)
        .map((file) => ({
          file,
          id: serial.current++,
          step: "Waiting",
          percent: 0,
        }));
      setNotice(
        files.length > 20
          ? "Only the first 20 files were added. Add the rest in another batch."
          : "",
      );
      setQueue((old) => [...old, ...batch]);
    }
    const target = input.current;
    function select() {
      if (target?.files) {
        add(target.files);
        target.value = "";
      }
    }
    function paste(e: ClipboardEvent) {
      if (
        e.clipboardData?.files.length &&
        !document.querySelector("dialog[open]")
      )
        add(e.clipboardData.files);
    }
    function dragging(e: DragEvent) {
      if (e.dataTransfer?.types.includes("Files")) {
        e.preventDefault();
        setDrag(true);
      }
    }
    function leave(e: DragEvent) {
      if (!e.relatedTarget) setDrag(false);
    }
    function drop(e: DragEvent) {
      e.preventDefault();
      setDrag(false);
      if (
        e.dataTransfer?.files.length &&
        !document.querySelector("dialog[open]")
      )
        add(e.dataTransfer.files);
    }
    target?.addEventListener("change", select);
    document.addEventListener("paste", paste);
    window.addEventListener("dragover", dragging);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      target?.removeEventListener("change", select);
      document.removeEventListener("paste", paste);
      window.removeEventListener("dragover", dragging);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, [visible]);
  useEffect(() => {
    async function upload({ file, id }: Transfer) {
      const controller = new AbortController();
      active.current.set(id, controller);
      const { signal } = controller;
      const update = (step: string, percent = 0, error?: string) =>
        setQueue((q) =>
          q.map((t) => (t.id === id ? { ...t, step, percent, error } : t)),
        );
      let reservation: string | undefined;
      try {
        const mime = fileMime(file.name);
        if (
          !mime ||
          !file.size ||
          file.size > fileLimit ||
          (mime.startsWith("text/") && file.size > 1048576)
        ) {
          update(
            "Unsupported",
            0,
            "Choose an accepted file up to 32 MB or text up to 1 MB. Empty files can’t be shared.",
          );
          return;
        }
        update("Preparing");
        const slot = await read<{ id: string; url: string }>("/media", signal, {
          action: "reserve",
          code,
          name: file.name,
          size: file.size,
        });
        reservation = slot.id;
        await put(slot.url, file, signal, (p) => update("Sending", p));
        signal.throwIfAborted();
        update("Checking", 100);
        await read("/media", undefined, {
          action: "finish",
          code,
          id: slot.id,
        });
        setQueue((q) => q.filter((t) => t.id !== id));
        void client.invalidateQueries({ queryKey: ["rooms"] });
      } catch (err) {
        if (reservation)
          void read("/media", undefined, {
            action: "cancel",
            code,
            id: reservation,
          }).catch(() => {});
        if (!signal.aborted)
          update(
            "Failed",
            0,
            err instanceof Error ? err.message : "Please try again.",
          );
      } finally {
        active.current.delete(id);
      }
    }
    for (const item of queue) {
      if (active.current.size >= 2) break;
      if (item.step === "Waiting" && !active.current.has(item.id))
        void upload(item);
    }
  }, [queue, code, client]);
  return (
    <>
      {drag && visible && (
        <div className="dropCurtain">Drop to share in this room</div>
      )}
      <input
        hidden
        ref={input}
        type="file"
        multiple
        aria-label="Choose files"
        accept={Object.keys(formats)
          .map((ext) => `.${ext}`)
          .join(",")}
      />
      <div className="sendBar" data-empty={empty}>
        <div className="paperPocket" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div>
          {empty ? (
            <>
              <h2>
                Start a <em>collection.</em>
              </h2>
              <p>Drop files here or paste a photo. {accepted}</p>
            </>
          ) : (
            <details>
              <summary>Formats &amp; limits</summary>
              <p>{accepted}</p>
            </details>
          )}
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => input.current?.click()}
        >
          <span aria-hidden="true">＋</span> Add files
        </button>
      </div>
      {notice && <output>{notice}</output>}
      {queue.map(({ file, step, percent, error, id }) => (
        <div key={id} className="transferRow">
          <div>
            <strong>{file.name}</strong>
            <output>
              {formatSize(file.size)} ·{" "}
              {error || (step === "Sending" ? `${percent}%` : step)}
            </output>
            {!error && (
              <progress aria-label={file.name} value={percent} max={100} />
            )}
          </div>
          {step === "Failed" && (
            <button
              type="button"
              className="inlineLink"
              onClick={() =>
                setQueue((q) =>
                  q.map((t) =>
                    t.id === id
                      ? { ...t, step: "Waiting", error: undefined }
                      : t,
                  ),
                )
              }
            >
              Retry
            </button>
          )}
          {step !== "Checking" && (
            <button
              type="button"
              onClick={() => {
                active.current.get(id)?.abort();
                setQueue((q) => q.filter((t) => t.id !== id));
              }}
            >
              {error ? "Dismiss" : "Cancel"}
            </button>
          )}
        </div>
      ))}
    </>
  );
}

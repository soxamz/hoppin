import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  Download04Icon,
  ZoomInAreaIcon,
  ZoomOutAreaIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { motion } from "./dom";
import {
  camera,
  essentials,
  expenses,
  journal,
  locations,
  riviera,
  sampleLink,
} from "./downloads";
import { Picture } from "./elements";
import { type Album, keepsakes, label, previewSrc, tripClass } from "./media";

function Book({ id }: { id: string }) {
  const [page, turn] = useState(0);
  const file = keepsakes[id];
  return (
    <section className="tripView book" data-page={page}>
      <button
        type="button"
        className="bookPages"
        onClick={() => turn(1 - page)}
        aria-label={page ? "Show cover" : "Read next page"}
      >
        {[0, 1].map((i) => (
          <Image
            key={i}
            width={960}
            height={1280}
            unoptimized
            src={`/landing/trip/${id === "guide" ? "page" : id}${i}.webp`}
            alt={
              i
                ? file.entries?.flat().join(". ") ||
                  "Positano on July 12, Amalfi on July 13, Capri on July 14."
                : file.label
            }
            aria-hidden={page !== i}
          />
        ))}
      </button>
      <button type="button" className="turnPage" onClick={() => turn(1 - page)}>
        {page ? "← Cover · 2 of 2" : "Read · 1 of 2 →"}
      </button>
    </section>
  );
}
function Extra({ id, href }: { id: string; href?: string }) {
  const [count, setCount] = useState(3);
  const [color, setColor] = useState(riviera[0]);
  const file = keepsakes[id];
  const sum = expenses.reduce((a, r) => a + r[1], 0);
  return (
    <section className="tripView extra">
      <article className="extraSheet">
        <Picture id={id} alt={file.label} />
        <div>
          {id === "palette" && (
            <>
              <div className="chips">
                {riviera.map((c) => (
                  <button
                    type="button"
                    key={c}
                    aria-label={c}
                    aria-pressed={c === color}
                    style={{ background: c }}
                    onClick={() => setColor(c)}
                  />
                ))}
              </div>
              <output>{color}</output>
            </>
          )}
          {id === "diary" &&
            journal
              .split("\n\n")
              .map((s) =>
                s.startsWith("## ") ? (
                  <h3 key={s}>{s.slice(3)}</h3>
                ) : (
                  <p key={s}>{s}</p>
                ),
              )}
          {id === "pins" &&
            locations.map(([n, x, y]) => (
              <div key={n} className="pair">
                <span>{n}</span>
                <strong>
                  {x && Number(y).toFixed(3)}° N, {Number(x).toFixed(3)}° E
                </strong>
              </div>
            ))}
          {id === "contact" && (
            <>
              <p>Blue door near the fountain</p>
              <p>stay@casaluna.example</p>
              <small>Sample contact</small>
            </>
          )}
          {id === "stickers" && (
            <p>Three vector stamps for your travel journal.</p>
          )}
          {id === "paper" && (
            <p>
              Folded wings in peach and cream. Vector artwork on a transparent
              background.
            </p>
          )}
          {id === "preset" &&
            Object.entries(camera).map(([k, v]) => (
              <div className="pair" key={k}>
                {k}
                <strong>{v}</strong>
              </div>
            ))}
          {id === "split" && (
            <>
              {expenses.map(([k, v]) => (
                <div className="pair" key={k}>
                  {k}
                  <strong>€{v}</strong>
                </div>
              ))}
              <label className="splitBy">
                <span>Split between</span>
                <select
                  id="party"
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                >
                  {[2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n} people
                    </option>
                  ))}
                </select>
              </label>
              <output>
                €{sum} total · €{(sum / count).toFixed(2)} each
              </output>
            </>
          )}
          <a download={file.name} href={href}>
            Download {file.format}
          </a>
        </div>
      </article>
    </section>
  );
}
export function Viewer({
  album,
  close,
}: {
  album: Album | null;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef<number | null>(null);
  const [cursor, setCursor] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [packed, setPacked] = useState(new Set<number>());
  useEffect(() => {
    if (album) {
      setCursor(album.index);
      setZoom(false);
      dialog.current?.showModal();
    } else dialog.current?.close();
  }, [album]);
  const items = album?.items ?? [];
  const id = items[cursor];
  const file = keepsakes[id];
  const href = file ? sampleLink(String(id), packed) : undefined;
  function go(i: number) {
    setZoom(false);
    setCursor((i + items.length) % items.length);
  }
  useEffect(() => {
    if (id !== undefined)
      dialog.current
        ?.querySelector(".mini.selected")
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [id]);
  return (
    <dialog
      ref={dialog}
      id="viewer"
      onClose={close}
      aria-label="Shared media"
      className={file ? "showingFile" : ""}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).matches("input,select,video")) return;
        if (e.key === "ArrowRight") go(cursor + 1);
        if (e.key === "ArrowLeft") go(cursor - 1);
      }}
    >
      {album && id !== undefined && (
        <>
          <div className="screenBar">
            <button
              type="button"
              className="ico"
              onClick={close}
              aria-label="Close viewer"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={18} />
            </button>
            <span className="label" aria-live="polite">
              <strong>{file?.name ?? `Hoppin · ${cursor + 1}`}</strong>
              <small>
                {cursor + 1} of {items.length}
              </small>
            </span>
            <div>
              {!file && (
                <button
                  type="button"
                  className="ico"
                  aria-label={zoom ? "Zoom out" : "Zoom in"}
                  onClick={() => setZoom(!zoom)}
                >
                  <HugeiconsIcon
                    icon={zoom ? ZoomOutAreaIcon : ZoomInAreaIcon}
                    size={18}
                  />
                </button>
              )}
              <a
                className="ico saveSample"
                download={file?.name ?? "Hoppin.webp"}
                href={href ?? previewSrc(id, true)}
                aria-label="Download file"
              >
                <HugeiconsIcon icon={Download04Icon} size={19} />
              </a>
            </div>
          </div>
          <div
            id="media"
            onPointerDown={(e) => {
              start.current = (e.target as HTMLElement).closest(
                "video,button,input,a,label,select",
              )
                ? null
                : e.clientX;
            }}
            onPointerUp={(e) => {
              if (
                !zoom &&
                start.current !== null &&
                Math.abs(e.clientX - start.current) > 60
              )
                go(cursor + Math.sign(start.current - e.clientX));
              start.current = null;
            }}
          >
            <div key={id} className={`stageMedia${zoom ? " zoomed" : ""}`}>
              {!file && (
                <Picture
                  id={id}
                  large
                  className="heroPic"
                  alt={label(id, cursor)}
                />
              )}
              {file?.type === "movie" && (
                <section className="tripView movie">
                  <video
                    aria-label={`${file.label}, silent travel film`}
                    muted
                    playsInline
                    controls
                    autoPlay={motion()}
                    poster={previewSrc(id)}
                    src={href}
                  />
                </section>
              )}
              {file?.type === "book" && <Book id={String(id)} />}
              {file?.type === "extra" && <Extra id={String(id)} href={href} />}
              {file?.type === "event" && (
                <section className="tripView event">
                  <div className="dayPass">
                    <Picture id={id} />
                    <div>
                      <h2>
                        Ferry to <em>Capri</em>
                      </h2>
                      <p>
                        14 July 2027 · 8.30 am in Italy
                        <br />
                        Meet at Amalfi harbour
                      </p>
                      <a download={file.name} href={href}>
                        Save calendar invite
                      </a>
                      <small>Sample event · No reservation</small>
                    </div>
                  </div>
                </section>
              )}
              {file?.type === "checklist" && (
                <section className="tripView checklist">
                  <div className="packing">
                    <strong>Italian summer</strong>
                    <h2>Packing list</h2>
                    {essentials.map((name, i) => (
                      <label key={name}>
                        <input
                          type="checkbox"
                          checked={packed.has(i)}
                          onChange={(e) => {
                            const next = new Set(packed);
                            if (e.target.checked) next.add(i);
                            else next.delete(i);
                            setPacked(next);
                          }}
                        />
                        <span>{name}</span>
                      </label>
                    ))}
                    <output>
                      {packed.size === 6
                        ? "Ready to go!"
                        : `${packed.size} of 6 packed`}
                    </output>
                  </div>
                </section>
              )}
            </div>
            <button
              type="button"
              className="ico"
              data-act="backFile"
              aria-label="Previous item"
              onClick={() => go(cursor - 1)}
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={18} />
            </button>
            <button
              type="button"
              className="ico"
              data-act="nextFile"
              aria-label="Next item"
              onClick={() => go(cursor + 1)}
            >
              <HugeiconsIcon icon={ArrowRight01Icon} size={18} />
            </button>
          </div>
          <div className="dock">
            {items.map((k, i) => (
              <button
                type="button"
                key={k}
                className={`mini ${cursor === i ? "selected" : ""}${tripClass(k)}`}
                aria-label={label(k, i)}
                onClick={() => go(i)}
              >
                <Picture id={k} />
              </button>
            ))}
          </div>
        </>
      )}
    </dialog>
  );
}

import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Image from "next/image";
import { useRef, useState } from "react";
import { Mark, Picture } from "../landing/elements";
import { previewSrc } from "../landing/media";

const prints = [
  { id: "x91", caption: "Italian summer", place: "Positano", date: "12 Jul" },
  { id: "x97", caption: "Surf club", place: "Uluwatu", date: "08 Sep" },
  { id: "x75", caption: "Tokyo nights", place: "Shinjuku", date: "25 Oct" },
  { id: 3, caption: "Into the Alps", place: "Dolomites", date: "04 Jun" },
  { id: "x93", caption: "Lina & Theo", place: "Lake Como", date: "17 May" },
];
const start: Record<string, number> = {
  "sign-up": 1,
  "forgot-password": 3,
  "reset-password": 2,
  welcome: 4,
  account: 3,
};
export function Prints({ mode }: { mode: string }) {
  const [index, setIndex] = useState(start[mode] ?? 0);
  const [flinging, setFlinging] = useState(0);
  const drag = useRef<number | null>(null);
  const active = prints[index];
  function step(delta: number) {
    if (flinging) return;
    const advance = () =>
      setIndex((current) => (current + delta + prints.length) % prints.length);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      advance();
      return;
    }
    setFlinging(delta);
    window.setTimeout(() => {
      advance();
      setFlinging(0);
    }, 310);
  }
  return (
    <section className="printStage" aria-label="Sample albums">
      <div className="ambience" key={active.id}>
        <Image
          src={previewSrc(active.id)}
          alt=""
          width={480}
          height={480}
          loading="eager"
          unoptimized
        />
      </div>
      <div className="photoPile">
        <button
          type="button"
          className="turnPrint"
          aria-label="Next print"
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              step(e.key === "ArrowLeft" ? -1 : 1);
            }
          }}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0 || flinging) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = event.clientX;
          }}
          onPointerMove={(event) => {
            if (drag.current === null || !event.isPrimary) return;
            const dx = Math.max(
              -150,
              Math.min(150, event.clientX - drag.current),
            );
            event.currentTarget.style.setProperty("--drag", `${dx}px`);
            event.currentTarget.style.setProperty("--twist", `${dx / 12}deg`);
          }}
          onPointerUp={(event) => {
            if (drag.current === null || !event.isPrimary) return;
            const delta = event.clientX - drag.current;
            drag.current = null;
            step(delta > 26 ? -1 : 1);
            event.currentTarget.removeAttribute("style");
          }}
          onPointerCancel={(event) => {
            drag.current = null;
            event.currentTarget.removeAttribute("style");
          }}
          onClick={(event) => {
            if (event.detail === 0) step(1);
          }}
        >
          {[2, 1, 0].map((depth) => {
            const shot = prints[(index + depth) % prints.length];
            return (
              <span
                key={shot.id}
                className={`paperPrint depth${depth}`}
                data-flight={depth === 0 ? flinging : 0}
              >
                <Image
                  src={previewSrc(shot.id, true)}
                  alt=""
                  width={600}
                  height={600}
                  draggable={false}
                  loading="eager"
                  unoptimized
                />
                <span className="printCaption">
                  <em>{shot.caption}</em>
                  <span>
                    {shot.place}
                    <br />
                    {shot.date}
                  </span>
                </span>
              </span>
            );
          })}
        </button>
        <span className="postStamp" aria-hidden="true">
          <svg viewBox="0 0 100 100">
            <title>Hoppin postmark</title>
            <defs>
              <path
                id="postRing"
                d="M 50,50 m -36,0 a 36,36 0 1,1 72,0 a 36,36 0 1,1 -72,0"
              />
            </defs>
            <text>
              <textPath href="#postRing" textLength="224">
                Hoppin · Special delivery · Hoppin · Special delivery ·{" "}
              </textPath>
            </text>
          </svg>
          <Mark />
        </span>
      </div>
      <div className="printNav">
        <button
          type="button"
          aria-label="Previous print"
          onClick={() => step(-1)}
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={18} />
        </button>
        <div aria-live="polite">
          <span className="sr-only">{active.caption}</span>
          {prints.map((shot, i) => (
            <button
              type="button"
              key={shot.id}
              aria-label={shot.caption}
              aria-pressed={index === i}
              disabled={!!flinging}
              onClick={() => {
                if (index !== i) setIndex(i);
              }}
            >
              <Picture id={shot.id} />
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="Advance prints"
          onClick={() => step(1)}
        >
          <HugeiconsIcon icon={ArrowRight01Icon} size={18} />
        </button>
      </div>
    </section>
  );
}

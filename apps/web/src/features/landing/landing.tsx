"use client";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { motion } from "./dom";
import { Arrow, Picture } from "./elements";
import { mountJourney } from "./interaction";
import { type Album, type Item, previewSrc, rooms, times } from "./media";
import { Viewer } from "./viewer";

const targets: Record<string, string> = {
  top: "home",
  how: "how",
  explore: "examples",
  questions: "questions",
  lifetime: "lifetime",
  gallery: "gallery",
  globe: "explore",
  examples: "examples",
};
function scroll(name: string, instant = false) {
  const target = Object.hasOwn(targets, name) ? targets[name] : null;
  if (target)
    document.getElementById(target)?.scrollIntoView({
      block: "center",
      behavior: instant || !motion() ? "instant" : "smooth",
    });
}
function pickRoom(pic: Item) {
  const room = rooms.find((r) => r.photos.some((p) => p === pic));
  const card = document.querySelector<HTMLButtonElement>(".locationCard");
  const image = card?.querySelector("img");
  const title = card?.querySelector("strong");
  if (!room || !card || !image || !title || image.dataset.pic === String(pic))
    return;
  image.src = previewSrc(pic);
  image.dataset.pic = String(pic);
  card.dataset.act = `walk:${room.code}`;
  title.textContent = room.name;
  if (motion())
    card.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 180 });
}
export function Landing({ children }: { children: ReactNode }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [album, setAlbum] = useState<Album | null>(null);
  const [panel, setPanel] = useState("");
  const [error, setError] = useState("");
  const [duration, setDuration] = useState(0);
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  const openAlbum = useCallback((items: Item[], index: number) => {
    sheet.current?.close();
    setAlbum({ items, index });
  }, []);
  const action = useCallback(
    (name: string, id = "") => {
      if (name === "theme") {
        const el = document.querySelector(".hoppin");
        if (!el) return;
        const change = () => {
          const dark = el.classList.toggle("dark");
          el.querySelector("[data-act=theme]")?.setAttribute(
            "aria-label",
            dark ? "Light theme" : "Dark theme",
          );
          try {
            localStorage.setItem("hoppin-theme", dark ? "dark" : "light");
          } catch {}
        };
        const box = el
          .querySelector("[data-act=theme]")
          ?.getBoundingClientRect();
        if (!motion() || !document.startViewTransition || !box) {
          change();
          return;
        }
        const html = document.documentElement;
        if (html.classList.contains("themeReveal")) return;
        html.style.setProperty(
          "--point",
          `${box.x + box.width / 2}px ${box.y + box.height / 2}px`,
        );
        html.classList.add("themeReveal");
        document
          .startViewTransition(change)
          .finished.finally(() => html.classList.remove("themeReveal"));
        return;
      }
      if (name === "copyCode") {
        if (!navigator.clipboard) {
          setNotice("Room code · sea729");
          return;
        }
        navigator.clipboard
          .writeText("sea729")
          .then(() => setNotice("Code copied"))
          .catch(() => setNotice("Room code · sea729"));
        return;
      }
      if (Object.hasOwn(targets, name)) {
        sheet.current?.close();
        scroll(name);
        return;
      }
      if (name === "walk") {
        const room = rooms.find((r) => r.code === id);
        if (room) openAlbum(room.photos, 0);
        return;
      }
      if (
        ![
          "create",
          "join",
          "useCode",
          "tourMenu",
          "desk",
          "privacy",
          "about",
        ].includes(name)
      )
        return;
      if (name === "create") setDuration(Number(id || 0));
      setError("");
      setPanel(name);
      sheet.current?.showModal();
    },
    [openAlbum],
  );
  useEffect(() => {
    try {
      if (localStorage.getItem("hoppin-theme") === "light") {
        document.querySelector(".hoppin")?.classList.remove("dark");
        document
          .querySelector("[data-act=theme]")
          ?.setAttribute("aria-label", "Dark theme");
      }
    } catch {}
    const dispose = mountJourney({ action, openAlbum, pickRoom });
    const jump = () => scroll(location.hash.slice(1), true);
    const frame = requestAnimationFrame(jump);
    window.addEventListener("hashchange", jump);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", jump);
      dispose();
    };
  }, [action, openAlbum]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 2200);
    return () => clearTimeout(t);
  }, [notice]);
  const heading: Record<string, string> = {
    join: "Join a room",
    useCode: "Join a room",
    create: "Create a room",
    tourMenu: "Explore Hoppin",
    desk: "My rooms",
    privacy: "Privacy guide",
    about: "About this preview",
  };
  return (
    <div className="hoppin dark">
      <a href="#main" className="skip">
        Skip to content
      </a>
      {children}
      <dialog
        id="sheet"
        ref={sheet}
        aria-labelledby="dialog-title"
        onClose={() => setPanel("")}
      >
        <button
          type="button"
          className="ico dismiss"
          aria-label="Close"
          onClick={() => sheet.current?.close()}
        >
          ×
        </button>
        <h2 id="dialog-title">{heading[panel]}</h2>
        {panel === "tourMenu" && (
          <nav>
            {[
              ["how", "How it works"],
              ["explore", "Explore rooms"],
              ["questions", "Questions"],
            ].map(([k, n]) => (
              <button key={k} type="button" data-act={k}>
                {n}
                <Arrow />
              </button>
            ))}
          </nav>
        )}
        {panel === "privacy" && (
          <p>
            These sample rooms are public. Room names and packing choices stay
            in this tab until you refresh. Files you download stay on your
            device. Never enter private information in a sample room.
          </p>
        )}
        {panel === "about" && (
          <>
            <p>
              This interactive preview uses sample photos, films and documents.
              Private sharing and uploads are still in development.
            </p>
            <a href="/landing/credits.txt">Media and font credits</a>
          </>
        )}
        {panel === "create" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(
                new FormData(e.currentTarget).get("name"),
              ).trim();
              if (!name) {
                setError("Enter a name.");
                return;
              }
              setDraft(name);
              setPanel("desk");
            }}
          >
            <p>
              Preview a room in this tab. Sharing and uploads aren’t connected
              yet.
            </p>
            <label>
              Room name
              <input
                name="name"
                maxLength={60}
                required
                placeholder="Italian summer"
              />
            </label>
            <label>
              Room duration
              <select
                value={duration}
                onChange={(e) => setDuration(+e.target.value)}
              >
                {times.map((t, i) => (
                  <option key={t} value={i}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            {duration === 3 && (
              <small>Keeping a real room will require an owner account.</small>
            )}
            <button className="btn" type="submit">
              Create demo room <Arrow />
            </button>
          </form>
        )}
        {panel === "desk" && (
          <>
            <p>Local preview · Sample rooms</p>
            {draft && (
              <div className="draft">
                <strong>{draft}</strong>
                <small>{times[duration]} · Empty demo room</small>
              </div>
            )}
            <nav>
              {rooms.map((r) => (
                <button type="button" key={r.code} data-act={`walk:${r.code}`}>
                  <Picture id={r.photos[0]} />
                  {r.name}
                  <Arrow />
                </button>
              ))}
            </nav>
            <button type="button" data-act="create" className="btn">
              Create a room
            </button>
          </>
        )}
        {(panel === "join" || panel === "useCode") && (
          <form
            key={panel}
            onSubmit={(e) => {
              e.preventDefault();
              const code = String(new FormData(e.currentTarget).get("code"))
                .trim()
                .toLowerCase()
                .split(/[/?#]/)
                .filter(Boolean)
                .pop();
              if (!rooms.some((r) => r.code === code)) {
                setError("Try a sample code such as sea729.");
                return;
              }
              action("walk", code);
            }}
          >
            <p>
              This preview opens sample rooms only. A real invitation needs
              access from the room owner.
            </p>
            <label>
              Code or invitation link
              <input
                name="code"
                required
                defaultValue={panel === "useCode" ? "sea729" : ""}
                placeholder="sea729"
              />
            </label>
            <button type="submit" className="btn">
              Continue <Arrow />
            </button>
            <button type="button" data-act="walk:sea729">
              Try the sample room <Arrow />
            </button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
      </dialog>
      <Viewer album={album} close={() => setAlbum(null)} />
      <output className="notice">{notice}</output>
    </div>
  );
}

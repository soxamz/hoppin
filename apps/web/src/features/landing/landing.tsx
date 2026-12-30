"use client";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { AccountMenu, useAccount } from "../auth/session";
import { motion } from "./dom";
import { Arrow, Picture } from "./elements";
import { mountJourney } from "./interaction";
import { type Album, type Item, previewSrc, rooms, times } from "./media";
import { Viewer } from "./viewer";

const targets: Record<string, string> = {
  top: "home",
  how: "how",
  explore: "explore",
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
function toggleTheme() {
  const el = document.querySelector(".hoppin");
  if (!el) return;
  const button = el.querySelector("[data-act=theme]");
  const change = () => {
    const dark = el.classList.toggle("dark");
    button?.setAttribute("aria-label", dark ? "Light theme" : "Dark theme");
    try {
      localStorage.setItem("hoppin-theme", dark ? "dark" : "light");
    } catch {}
  };
  const box = button?.getBoundingClientRect();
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
  const cleanup = () => html.classList.remove("themeReveal");
  document.startViewTransition(change).finished.then(cleanup, cleanup);
}
export function Landing({ children }: Readonly<{ children: ReactNode }>) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [album, setAlbum] = useState<Album | null>(null);
  const [panel, setPanel] = useState("");
  const [error, setError] = useState("");
  const [duration, setDuration] = useState(0);
  const { data: account } = useAccount();
  const [roomName, setRoomName] = useState("");
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  const [showDesigns, setShowDesigns] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV !== "development" || panel !== "desk") return;
    const controller = new AbortController();
    fetch("/landing/designs.html", {
      method: "HEAD",
      signal: controller.signal,
    })
      .then((response) => setShowDesigns(response.ok))
      .catch(() => setShowDesigns(false));
    return () => controller.abort();
  }, [panel]);
  const openAlbum = useCallback((items: Item[], index: number) => {
    sheet.current?.close();
    setAlbum({ items, index });
  }, []);
  const action = useCallback(
    (name: string, id = "") => {
      if (name === "theme") {
        toggleTheme();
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
      if (name === "create") {
        setRoomName("");
        setDuration(Number(id || 0));
      }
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
    function syncTheme(event: StorageEvent) {
      if (event.key !== "hoppin-theme" && event.key !== null) return;
      const dark = event.newValue !== "light";
      document.querySelector(".hoppin")?.classList.toggle("dark", dark);
      document
        .querySelector("[data-act=theme]")
        ?.setAttribute("aria-label", dark ? "Light theme" : "Dark theme");
    }
    window.addEventListener("storage", syncTheme);
    const dispose = mountJourney({ action, openAlbum, pickRoom });
    const jump = () => {
      const name = location.hash.slice(1);
      if (name === "resume") {
        history.replaceState(
          history.state,
          "",
          location.pathname + location.search,
        );
        action("create", "3");
        try {
          setRoomName(
            sessionStorage.getItem("hoppin-room-name")?.slice(0, 60) ?? "",
          );
          sessionStorage.removeItem("hoppin-room-name");
        } catch {}
        return;
      }
      if (["create", "join", "desk"].includes(name)) {
        history.replaceState(
          history.state,
          "",
          location.pathname + location.search,
        );
        action(name);
      } else scroll(name, true);
    };
    const frame = requestAnimationFrame(jump);
    window.addEventListener("hashchange", jump);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", jump);
      window.removeEventListener("storage", syncTheme);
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
    <div className="hoppin dark" suppressHydrationWarning>
      <script>
        {`try { if (localStorage.getItem("hoppin-theme") === "light") document.currentScript.parentElement.classList.remove("dark") } catch {}`}
      </script>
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
            <AccountMenu />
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
              if (duration === 3 && !account) {
                try {
                  sessionStorage.setItem("hoppin-room-name", name);
                } catch {}
                location.assign("/sign-in?next=create");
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
              <span>Room name</span>
              <input
                name="name"
                value={roomName}
                onChange={(event) => setRoomName(event.target.value)}
                maxLength={60}
                required
                placeholder="Italian summer"
              />
            </label>
            <label>
              <span>Room duration</span>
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
              <small>Permanent rooms require an owner account.</small>
            )}
            <button className="btn" type="submit">
              {duration === 3 && !account
                ? "Sign in to continue"
                : "Create demo room"}{" "}
              <Arrow />
            </button>
          </form>
        )}
        {panel === "desk" && (
          <>
            <p>
              Sample rooms · <AccountMenu />
            </p>
            {showDesigns && (
              <p>
                <a href="/landing/designs.html#review">All designs ↗</a>
                {" · "}
                <a href="/landing/designs.html#signin">Sign-in preview ↗</a>
              </p>
            )}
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
                .findLast(Boolean);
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
              <span>Code or invitation link</span>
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

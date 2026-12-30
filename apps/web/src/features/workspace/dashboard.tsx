"use client";
import {
  Add01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  Clock01Icon,
  DashboardSquare01Icon,
  FavouriteIcon,
  Folder01Icon,
  GridViewIcon,
  Menu01Icon,
  PinIcon,
  QrCodeIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useAccount } from "../auth/session";
import { Arrow, Picture } from "../landing/elements";
import { type Album, keepsakes, times } from "../landing/media";
import { Viewer } from "../landing/viewer";
import { Brand, Frame, Theme } from "./frame";
import {
  changed,
  fileName,
  fileType,
  type Library,
  type Room,
  restore,
  seed,
  stamp,
  toggle,
} from "./library";
import "../landing/viewer.css";
import "./dashboard.css";

type Update = (state: Library) => void;
const nav = [
  ["rooms", "My rooms", Folder01Icon],
  ["favorites", "Favorites", FavouriteIcon],
  ["activity", "Activity", Clock01Icon],
] as const;
const types = ["All", "Photos", "Videos", "PDFs", "Files"];
const filters = ["All rooms", "Permanent", "Temporary"];
function toRoom(room: Room) {
  return `#room/${room.code}`;
}
function expiry(room: Room, now: number) {
  return room.until ? `Closes in ${stamp(room.until, now)}` : "Permanent";
}
function animateWorkspace(change: () => void) {
  if (
    !document.startViewTransition ||
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.querySelector("dialog[open]")
  ) {
    change();
    return;
  }
  document.startViewTransition(() => flushSync(change));
}
function useRoute() {
  const [route, setRoute] = useState("");
  useEffect(() => {
    function read() {
      const next = location.hash.slice(1) || "rooms";
      if (next === "join" || next === "create") {
        setRoute(next);
        return;
      }
      animateWorkspace(() => {
        setRoute(location.hash.slice(1) || "rooms");
        window.scrollTo(0, 0);
      });
    }
    setRoute(location.hash.slice(1) || "rooms");
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return route;
}

export function Dashboard() {
  const { data: user, isPending, isError } = useAccount();
  const identity = isError ? null : user;
  return (
    <Frame variant="workspace">
      {isPending ? (
        <main aria-live="polite">Opening rooms…</main>
      ) : (
        <Workspace
          key={identity?.id ?? "preview"}
          owner={identity?.name}
          storageKey={`hoppin:studio:v1:${identity?.id ?? "preview"}`}
        />
      )}
    </Frame>
  );
}
function Workspace({
  owner,
  storageKey,
}: {
  owner?: string;
  storageKey: string;
}) {
  const [library, setLibrary] = useState<Library | null>(null);
  const [memory, setMemory] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [album, setAlbum] = useState<Album | null>(null);
  const route = useRoute();
  const modal = route === "create" || route === "join";
  useEffect(() => {
    const read = () => {
      try {
        const current = restore(localStorage.getItem(storageKey));
        const data = current ?? seed();
        if (!current) localStorage.setItem(storageKey, JSON.stringify(data));
        setLibrary(data);
      } catch {
        setMemory(true);
        setLibrary(seed());
      }
    };
    read();
    function sync(e: StorageEvent) {
      if (e.key === storageKey || e.key === null) read();
    }
    const clock = setInterval(() => setNow(Date.now()), 30000);
    window.addEventListener("storage", sync);
    return () => {
      clearInterval(clock);
      window.removeEventListener("storage", sync);
    };
  }, [storageKey]);
  useEffect(() => {
    if (route && !modal) {
      setAlbum(null);
      document
        .querySelector<HTMLElement>(".deskTitle h1")
        ?.focus({ preventScroll: true });
    }
  }, [route, modal]);
  function update(next: Library) {
    setLibrary(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setMemory(false);
    } catch {
      setMemory(true);
    }
  }
  if (!library || !route) return null;
  const rooms = library.rooms.filter((room) => !room.until || room.until > now);
  const current = rooms.find((room) => route === toRoom(room).slice(1));
  const events = library.events.filter((event) =>
    rooms.some((room) => room.code === event.code),
  );
  const active =
    route === "favorites" || route === "activity" ? route : "rooms";
  const actions = { library, update, now };
  return (
    <>
      <header className="deskHead">
        <Brand />
        <nav aria-label="Workspace">
          {nav.map(([key, name, icon]) => (
            <a
              key={key}
              href={`#${key}`}
              aria-current={active === key ? "page" : undefined}
            >
              <HugeiconsIcon icon={icon} size={18} />
              {name}
            </a>
          ))}
        </nav>
        <div>
          <Theme />
          {owner ? (
            <a className="userDot" aria-label="Manage account" href="/account">
              {owner.charAt(0).toUpperCase()}
            </a>
          ) : (
            <a className="softLink" href="/sign-in">
              Sign in <Arrow />
            </a>
          )}
        </div>
      </header>
      <main>
        <div className="deskTitle" data-room={!!current}>
          <div>
            {current ? (
              <a href="#rooms" className="backRooms">
                ← My rooms
              </a>
            ) : (
              <small>
                {owner ? `Welcome, ${owner.split(" ")[0]} · ` : ""}Sample
                workspace ·{" "}
                {memory ? "Changes last until reload" : "Saved on this device"}
              </small>
            )}
            <h1 tabIndex={-1}>
              {current?.name ??
                (active === "rooms" ? (
                  <>
                    My <em>rooms.</em>
                  </>
                ) : active === "activity" ? (
                  <>
                    Recent <em>activity.</em>
                  </>
                ) : (
                  <>
                    My <em>favorites.</em>
                  </>
                ))}
            </h1>
          </div>
          <div className="deskActions">
            {current ? (
              <Pin room={current} {...actions} />
            ) : (
              <>
                <a href="#join" className="softLink">
                  <HugeiconsIcon icon={QrCodeIcon} size={19} />
                  Join
                </a>
                <a href="#create" className="btn">
                  <HugeiconsIcon icon={Add01Icon} size={20} />
                  Create room
                </a>
              </>
            )}
          </div>
        </div>
        {route.startsWith("room/") && !current ? (
          <div className="deskEmpty">
            This room has closed or is unavailable.{" "}
            <a href="#rooms" className="inlineLink">
              Back to rooms
            </a>
          </div>
        ) : current || active === "favorites" ? (
          <Files
            key={route}
            rooms={current ? [current] : rooms}
            saved={!current}
            open={setAlbum}
            {...actions}
          />
        ) : active === "activity" ? (
          <Feed events={events} rooms={rooms} now={now} />
        ) : (
          <>
            <div className="deskHighlights">
              <Pinned {...actions} rooms={rooms} />
              <aside>
                <div className="sectionLine">
                  <h2>Recent changes</h2>
                  <a href="#activity">
                    View all <Arrow />
                  </a>
                </div>
                <Feed events={events.slice(0, 3)} rooms={rooms} now={now} />
              </aside>
            </div>
            <Collection rooms={rooms} {...actions} />
          </>
        )}
      </main>
      {modal && (
        <RoomForm
          key={route}
          create={route === "create"}
          rooms={rooms}
          {...actions}
        />
      )}
      <Viewer album={album} close={() => setAlbum(null)} />
    </>
  );
}
type Actions = { library: Library; update: Update; now: number };
type RoomProps = Actions & { room: Room };
function Pin({ room, library, update }: RoomProps) {
  const pinned = library.pins.includes(room.code);
  return (
    <button
      type="button"
      className="pinAction"
      aria-label={(pinned ? "Unpin " : "Pin ") + room.name}
      aria-pressed={pinned}
      onClick={() =>
        update(
          changed(
            library,
            room,
            pinned ? "You unpinned this room" : "You pinned this room",
            { pins: toggle(library.pins, room.code) },
          ),
        )
      }
    >
      <HugeiconsIcon
        icon={PinIcon}
        size={18}
        fill={pinned ? "currentColor" : "none"}
      />
    </button>
  );
}
function Pinned({ rooms, ...actions }: Actions & { rooms: Room[] }) {
  const rail = useRef<HTMLDivElement>(null);
  function shift(direction: number) {
    const track = rail.current;
    if (!track) return;
    const tile = track.querySelector("article");
    const distance =
      (tile?.offsetWidth ?? 0) +
      Number.parseFloat(getComputedStyle(track).columnGap);
    track.scrollBy({
      left: direction * distance,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  const pins = actions.library.pins.flatMap((code) =>
    rooms.filter((room) => room.code === code),
  );
  return (
    <section className="pinnedShelf">
      <div className="sectionLine">
        <h2>Pinned rooms</h2>
        <small>{pins.length}</small>
        {pins.length > 1 && (
          <div className="railButtons" data-long={pins.length > 3}>
            <button
              aria-label="Previous pinned room"
              type="button"
              onClick={() => shift(-1)}
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={17} />
            </button>
            <button
              aria-label="Next pinned room"
              type="button"
              onClick={() => shift(1)}
            >
              <HugeiconsIcon icon={ArrowRight01Icon} size={17} />
            </button>
          </div>
        )}
      </div>
      {pins.length ? (
        <div
          className="folderRail"
          ref={rail}
          key={pins.map((room) => room.code).join("-")}
        >
          {pins.map((room) => (
            <article className="folder" data-tone={room.tone} key={room.code}>
              <a href={toRoom(room)}>
                <span className="folderBack" />
                <span className="folderPrints">
                  {[room.items[2], room.items[1], room.cover].map((id, i) =>
                    id != null ? (
                      <Picture key={id} id={id} />
                    ) : (
                      <span key={`blank${String(i)}`} />
                    ),
                  )}
                </span>
                <span className="folderPocket">
                  <strong>{room.name}</strong>
                  <span>
                    {room.items.length} items <Arrow />
                  </span>
                </span>
              </a>
              <Pin {...actions} room={room} />
            </article>
          ))}
        </div>
      ) : (
        <p className="deskEmpty">Use the pin on any room to keep it here.</p>
      )}
    </section>
  );
}
function Feed({
  events,
  rooms,
  now,
}: {
  events: Library["events"];
  rooms: Room[];
  now: number;
}) {
  return (
    <div className="changeFeed">
      {events.map((event) => {
        const room = rooms.find((r) => r.code === event.code);
        if (!room) return null;
        return (
          <a key={event.code + event.action + event.at} href={toRoom(room)}>
            {event.avatar ? (
              <Picture id={event.avatar} className="av" />
            ) : (
              <span className="eventGlyph">
                <HugeiconsIcon icon={Folder01Icon} size={18} />
              </span>
            )}
            <span>
              <strong>{event.action}</strong>
              <small>{room.name}</small>
            </span>
            <small>{stamp(event.at, now)}</small>
          </a>
        );
      })}
      {events.length === 0 && <p>Changes to your rooms will appear here.</p>}
    </div>
  );
}
function Search({
  value,
  change,
  placeholder,
}: {
  value: string;
  change: (value: string) => void;
  placeholder: string;
}) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function focus(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        !document.querySelector("dialog[open]") &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault();
        field.current?.focus();
      }
    }
    document.addEventListener("keydown", focus);
    return () => document.removeEventListener("keydown", focus);
  }, []);
  return (
    <label className="deskSearch">
      <HugeiconsIcon icon={Search01Icon} size={17} />
      <input
        ref={field}
        aria-label={placeholder}
        placeholder={placeholder}
        type="search"
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
function Filter({
  options,
  value,
  change,
}: {
  options: string[];
  value: string;
  change: (value: string) => void;
}) {
  return (
    <div className="filterRow">
      {options.map((option) => (
        <button
          type="button"
          key={option}
          aria-pressed={value === option}
          onClick={() => change(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
function Collection({ rooms, ...actions }: Actions & { rooms: Room[] }) {
  const { library, update, now } = actions;
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("Recent");
  const [filter, setFilter] = useState(filters[0]);
  const [limit, setLimit] = useState(8);
  const shown = rooms.filter((room) => {
    if (
      filter !== "All rooms" &&
      filter !== (room.until ? "Temporary" : "Permanent")
    )
      return false;
    return `${room.name} ${room.code}`
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  });
  const recent = new Map(
    library.events
      .slice()
      .reverse()
      .map((event) => [event.code, event.at]),
  );
  if (sort === "Name") shown.sort((a, b) => a.name.localeCompare(b.name));
  else if (sort === "Closing first")
    shown.sort((a, b) => (a.until ?? Infinity) - (b.until ?? Infinity));
  else
    shown.sort(
      (a, b) =>
        (recent.get(b.code) ?? b.created) - (recent.get(a.code) ?? a.created),
    );
  return (
    <section className="allRooms" aria-label="Room collection">
      <div className="deskTools">
        <Filter
          options={filters}
          value={filter}
          change={(value) => animateWorkspace(() => setFilter(value))}
        />
        <div>
          <Search value={query} change={setQuery} placeholder="Find a room" />
          <select
            aria-label="Sort rooms"
            value={sort}
            onChange={(e) => {
              const value = e.target.value;
              animateWorkspace(() => setSort(value));
            }}
          >
            <option>Recent</option>
            <option>Name</option>
            <option>Closing first</option>
          </select>
          <button
            type="button"
            className="round"
            aria-label={library.list ? "Grid view" : "List view"}
            onClick={() =>
              animateWorkspace(() =>
                update({ ...library, list: !library.list }),
              )
            }
          >
            <HugeiconsIcon
              icon={library.list ? GridViewIcon : Menu01Icon}
              size={18}
            />
          </button>
        </div>
      </div>
      <div className={library.list ? "roomList" : "roomGrid"}>
        {shown.slice(0, limit).map((room) => (
          <article
            key={room.code}
            className="roomTile"
            data-tone={room.tone}
            style={{ viewTransitionName: `tile-${room.code}` }}
          >
            <a href={toRoom(room)}>
              <span
                className="coverGroup"
                style={{ viewTransitionName: `cover-${room.code}` }}
              >
                {room.items.length ? (
                  room.items
                    .slice(0, 3)
                    .map((id) => <Picture key={id} id={id} />)
                ) : (
                  <HugeiconsIcon icon={DashboardSquare01Icon} size={34} />
                )}
              </span>
              <span className="roomInfo">
                <strong>{room.name}</strong>
                <small>
                  {room.items.length} items · {expiry(room, now)}
                </small>
              </span>
            </a>
            <Pin room={room} {...actions} />
          </article>
        ))}
      </div>
      {shown.length > limit && (
        <button
          type="button"
          className="softLink loadMore"
          onClick={() => setLimit(limit + 8)}
        >
          Show more rooms
        </button>
      )}
      {!shown.length && (
        <div className="deskEmpty">
          No matching rooms.{" "}
          <button
            type="button"
            className="inlineLink"
            onClick={() => {
              setQuery("");
              setFilter(filters[0]);
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
function Files({
  rooms,
  saved,
  library,
  update,
  open,
  now,
}: Actions & { rooms: Room[]; saved: boolean; open: (album: Album) => void }) {
  const [kind, setKind] = useState("All");
  const [query, setQuery] = useState("");
  const entries = rooms.flatMap((room) =>
    room.items.map((id) => ({ room, id, key: `${room.code}/${id}` })),
  );
  const selected = entries.filter(
    ({ id, room, key }) =>
      (!saved || library.stars.includes(key)) &&
      (kind === "All" || fileType(id) === kind) &&
      fileName(room, id).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const first = rooms[0];
  return (
    <>
      {!saved && (
        <p className="roomMeta">
          {expiry(first, now)} · {first.items.length} items · Room code{" "}
          <strong>{first.code}</strong>
        </p>
      )}
      <div className="deskTools">
        <Filter options={types} value={kind} change={setKind} />
        <Search value={query} change={setQuery} placeholder="Find a file" />
      </div>
      <div className="fileGrid">
        {selected.map(({ room, id, key }, index) => {
          const favorite = library.stars.includes(key);
          const title = fileName(room, id);
          return (
            <article key={key}>
              <button
                type="button"
                className="fileOpen"
                style={
                  id === room.cover
                    ? { viewTransitionName: `cover-${room.code}` }
                    : undefined
                }
                aria-label={`Open ${title}`}
                onClick={() =>
                  open({ items: selected.map((item) => item.id), index })
                }
              >
                <Picture id={id} />
                {keepsakes[id] && <span>{keepsakes[id].format}</span>}
              </button>
              <button
                type="button"
                className="likeFile"
                aria-pressed={favorite}
                aria-label={(favorite ? "Unsave " : "Save ") + title}
                onClick={() =>
                  update(
                    changed(
                      library,
                      room,
                      favorite
                        ? "You removed a favorite"
                        : "You saved a favorite",
                      { stars: toggle(library.stars, key) },
                    ),
                  )
                }
              >
                <HugeiconsIcon
                  icon={FavouriteIcon}
                  size={18}
                  fill={favorite ? "currentColor" : "none"}
                />
              </button>
              <small>{title}</small>
            </article>
          );
        })}
      </div>
      {!selected.length && (
        <div className="deskEmpty">
          {query || kind !== "All" ? (
            <>
              No matching files.{" "}
              <button
                className="inlineLink"
                type="button"
                onClick={() => {
                  setQuery("");
                  setKind("All");
                }}
              >
                Clear filters
              </button>
            </>
          ) : (
            <>
              <p>
                {saved
                  ? "Use the heart on a photo, video or file to save it here."
                  : "Your demo room is ready. Uploads are still in development."}
              </p>
              <a href="#rooms" className="inlineLink">
                Browse rooms
              </a>
            </>
          )}
        </div>
      )}
    </>
  );
}
function RoomForm({
  create,
  rooms,
  library,
  update,
}: Actions & { create: boolean; rooms: Room[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  function finish(code: string) {
    location.replace(`#room/${code}`);
  }
  return (
    <dialog
      className="deskForm"
      ref={dialog}
      aria-labelledby="formTitle"
      onCancel={() => location.replace("#rooms")}
    >
      <a href="#rooms" className="round" aria-label="Close">
        <HugeiconsIcon icon={Cancel01Icon} size={18} />
      </a>
      <h2 id="formTitle">
        {create ? "Create" : "Join"} <em>a room.</em>
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const input = String(data.get("entry") ?? "").trim();
          if (!input) {
            setError(create ? "Enter a room name." : "Enter a code.");
            return;
          }
          if (!create) {
            const code = input.toLowerCase().split(/[/?#]/).findLast(Boolean);
            const room = rooms.find((room) => room.code === code);
            if (!room || (room.until && room.until <= Date.now())) {
              setError("Check the demo code or try sea729.");
              return;
            }
            update(changed(library, room, "You opened this room", {}));
            finish(room.code);
            return;
          }
          const created = Date.now();
          const days = Number(data.get("days"));
          const room: Room = {
            code: crypto.randomUUID().slice(0, 8),
            created,
            name: input,
            until: days ? created + days * 86400000 : null,
            items: [],
            tone: library.rooms.length % 7,
            cover: null,
          };
          update(
            changed(library, room, "You created this room", {
              rooms: [room, ...library.rooms],
            }),
          );
          finish(room.code);
        }}
      >
        <label>
          {create ? "Room name" : "Room code or invitation link"}
          <input
            name="entry"
            required
            maxLength={create ? 60 : 256}
            placeholder={create ? "Weekend away" : "sea729"}
            autoComplete="off"
          />
        </label>
        {create && (
          <label>
            Keep open for
            <select name="days">
              {times.map((time, i) => (
                <option key={time} value={[1, 3, 7, 0][i]}>
                  {time}
                </option>
              ))}
            </select>
          </label>
        )}
        <small>
          {create
            ? "This demo room stays in this browser."
            : "Try sea729 to explore Italian summer. Only demo codes work here."}
        </small>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="btn">
          {create ? "Create demo room" : "Open room"} <Arrow />
        </button>
      </form>
    </dialog>
  );
}

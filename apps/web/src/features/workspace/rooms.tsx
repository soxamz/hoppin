"use client";
import {
  Add01Icon,
  QrCodeIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { SessionStatus, useMember } from "../auth/session";
import { Arrow, Mark, Picture } from "../landing/elements";
import { dateLabel, Pin, Problem, read, useClock } from "../rooms/client";
import { covers, type Library, type Room } from "../rooms/model";
import { DeskHead, DeskHeading, useRoute } from "./desk";
import { Frame } from "./frame";
import "./dashboard.css";

export function Dashboard({ guest = false }: { guest?: boolean }) {
  const account = useMember(!guest);
  return (
    <Frame variant="workspace liveDesk">
      {account.isSuccess && (guest || account.data) ? (
        <Rooms key={account.data?.id ?? "guest"} user={account.data} />
      ) : (
        <main className="deskEmpty">
          <SessionStatus
            failed={account.isError}
            retry={() => account.refetch()}
          />
        </main>
      )}
    </Frame>
  );
}

function roomLink(room: Room) {
  return `/room?code=${room.code}`;
}
function Tile({ room, folder = false }: { room: Room; folder?: boolean }) {
  const photo = covers[room.cover].id;
  const stats = room.requests
    ? `${room.requests} waiting`
    : `${room.count} ${room.count === 1 ? "person" : "people"}`;
  return (
    <article className={folder ? "folder" : "roomTile"} data-tone={room.cover}>
      <a href={roomLink(room)}>
        {folder ? (
          <>
            <span className="folderBack" />
            <span className="folderPrints">
              <span />
              <span />
              <Picture id={photo} />
            </span>
            <span className="folderPocket">
              <strong>{room.name}</strong>
              <span>
                {stats} <Arrow />
              </span>
            </span>
          </>
        ) : (
          <>
            <span className="coverGroup">
              <Picture id={photo} />
            </span>
            <span className="roomInfo">
              <strong>{room.name}</strong>
              <small>
                {stats} ·{" "}
                {room.expires
                  ? `Until ${dateLabel(room.expires)}`
                  : "Permanent"}
              </small>
            </span>
          </>
        )}
      </a>
      <Pin room={room} />
    </article>
  );
}
function Rooms({
  user,
}: {
  user: { name: string; email: string; id: string } | null;
}) {
  const route = useRoute();
  const active =
    route === "favorites" || route === "activity" ? route : "rooms";
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All rooms");
  const [limit, setLimit] = useState(12);
  const library = useQuery({
    queryKey: ["rooms", user?.id ?? "guest"],
    queryFn: ({ signal }) => read<Library>("", signal),
    gcTime: 0,
    retry: false,
    refetchInterval: 20000,
  });
  useEffect(() => {
    if (!user) return;
    try {
      const key = `hoppin:draft:${user.id}`;
      if (new URLSearchParams(location.search).get("next") === "create") {
        const name = sessionStorage.getItem("hoppin-room-name");
        if (name) {
          sessionStorage.setItem(key, name.slice(0, 60));
          const options = sessionStorage.getItem("hoppin-room-options");
          sessionStorage.setItem(`${key}:options`, options ?? "00");
          sessionStorage.removeItem("hoppin-room-options");
          sessionStorage.removeItem("hoppin-room-name");
        }
      }
      setDraft(sessionStorage.getItem(key) ?? "");
    } catch {}
  }, [user]);
  const now = useClock(library.data?.rooms ?? []);
  const rooms = (library.data?.rooms ?? []).filter(
    (room) => !room.expires || new Date(room.expires).getTime() > now,
  );
  const pinned = rooms.filter((room) => room.pinned);
  const visible = (active === "favorites" ? pinned : rooms).filter(
    (room) =>
      room.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      (filter === "All rooms" ||
        (filter === "Temporary" ? !!room.expires : !room.expires)),
  );
  const feed =
    library.data?.events.flatMap((event) => {
      const room = rooms.find((r) => r.code === event.code);
      return room
        ? [
            <a key={event.id} href={roomLink(room)}>
              <Picture id={covers[room.cover].id} className="av" />
              <span>
                <strong>{event.message}</strong>
                <small>{room.name}</small>
              </span>
              <small>{dateLabel(event.created)}</small>
            </a>,
          ]
        : [];
    }) ?? [];
  return (
    <>
      <DeskHead owner={user?.name || user?.email} active={active} live />
      <main>
        <div className="deskTitle">
          <div>
            <small>
              {user
                ? `Welcome, ${user.name.trim().split(" ")[0] || user.email}`
                : "Guest · Saved in this browser"}
            </small>
            <h1>
              {active === "favorites" ? (
                <>
                  Pinned <em>rooms.</em>
                </>
              ) : (
                <DeskHeading active={active} />
              )}
            </h1>
          </div>
          <div className="deskActions">
            <a className="softLink" href="/join">
              <HugeiconsIcon icon={QrCodeIcon} size={18} />
              Join
            </a>
            <a className="btn" href="/rooms/new">
              <HugeiconsIcon icon={Add01Icon} size={19} />
              Create room
            </a>
          </div>
        </div>
        {library.isError ? (
          <Problem error={library.error} retry={() => library.refetch()} />
        ) : library.isPending ? (
          <div className="deskEmpty" aria-live="polite">
            Opening rooms…
          </div>
        ) : active === "activity" ? (
          <div className="changeFeed">
            {feed.length ? feed : <p>No room activity yet.</p>}
          </div>
        ) : (
          <>
            {active === "rooms" && (
              <>
                {library.data.pending?.map((code) => (
                  <div key={code} className="pendingDraft">
                    <div>
                      <h3>Waiting for approval</h3>
                      <p>Invitation · {code}</p>
                    </div>
                    <a href={`/room?code=${code}`} className="softLink">
                      Check request <Arrow />
                    </a>
                  </div>
                ))}
                {draft && user && (
                  <div className="pendingDraft">
                    <div>
                      <h3>{draft}</h3>
                      <p>Permanent room draft · Saved in this tab</p>
                    </div>
                    <a href="/rooms/new" className="btn">
                      Finish creating <Arrow />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          sessionStorage.removeItem(`hoppin:draft:${user.id}`);
                          sessionStorage.removeItem(
                            `hoppin:draft:${user.id}:options`,
                          );
                        } catch {}
                        setDraft("");
                      }}
                    >
                      Discard draft
                    </button>
                  </div>
                )}
                <div className="deskHighlights">
                  <section className="pinnedShelf">
                    <div className="sectionLine">
                      <h2>Pinned rooms</h2>
                      <small>{pinned.length}</small>
                      {pinned.length > 3 && (
                        <a href="#favorites">
                          View all <Arrow />
                        </a>
                      )}
                    </div>
                    {pinned.length ? (
                      <div className="folderRail">
                        {pinned.map((room) => (
                          <Tile key={room.code} room={room} folder />
                        ))}
                      </div>
                    ) : (
                      <div className="emptyShelf">
                        <div
                          className="folder"
                          data-tone="0"
                          aria-hidden="true"
                        >
                          <span className="folderBack" />
                          <span className="folderPocket">
                            <Mark />
                          </span>
                        </div>
                        <div>
                          <h3>
                            {rooms.length ? "Keep rooms close" : "No rooms yet"}
                          </h3>
                          <p>
                            {rooms.length
                              ? "Pin a room below to keep it here."
                              : "Create a room or enter an invitation code to get started."}
                          </p>
                        </div>
                      </div>
                    )}
                  </section>
                  <aside>
                    <div className="sectionLine">
                      <h2>Recent changes</h2>
                      {feed.length > 3 && (
                        <a href="#activity">
                          View all <Arrow />
                        </a>
                      )}
                    </div>
                    <div className="changeFeed">
                      {feed.length ? (
                        feed.slice(0, 3)
                      ) : (
                        <p>No room activity yet.</p>
                      )}
                    </div>
                  </aside>
                </div>
              </>
            )}
            {(rooms.length > 0 || active === "favorites") && (
              <>
                <div className="deskTools">
                  <div className="filterRow">
                    {["All rooms", "Temporary", "Permanent"].map((label) => (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={filter === label}
                        onClick={() => {
                          setFilter(label);
                          setLimit(12);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <label className="deskSearch">
                    <HugeiconsIcon icon={Search01Icon} size={16} />
                    <input
                      type="search"
                      aria-label="Find a room"
                      placeholder="Find a room"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setLimit(12);
                      }}
                    />
                  </label>
                </div>
                <div className="roomGrid">
                  {visible.slice(0, limit).map((room) => (
                    <Tile room={room} key={room.code} />
                  ))}
                </div>
                {visible.length > limit && (
                  <button
                    className="softLink loadMore"
                    type="button"
                    onClick={() => setLimit(limit + 12)}
                  >
                    Show more rooms
                  </button>
                )}
                {!visible.length && (
                  <div className="deskEmpty">
                    {active === "favorites" && !pinned.length
                      ? "No pinned rooms yet."
                      : "No matching rooms."}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}

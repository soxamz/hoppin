import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { Mark, Picture } from "../landing/elements";
import { dateLabel, Pin, useChange } from "./client";
import { Gallery, Retention } from "./gallery";
import { covers, type Detail, type Member, type Room } from "./model";

function Invite({ room }: { room: Room }) {
  const url = new URL(`/room?code=${room.code}`, location.origin).href;
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!status || status === "Copy the link below") return;
    const timer = setTimeout(() => setStatus(""), 2600);
    return () => clearTimeout(timer);
  }, [status]);
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(text === url ? "Link copied" : "Code copied");
    } catch {
      setStatus("Copy the link below");
    }
  }
  return (
    <aside className="inviteSlip">
      <div className="slipTop">
        <Mark />
        <span>Invitation</span>
      </div>
      <QRCodeSVG
        value={url}
        size={168}
        marginSize={4}
        level="M"
        title="Scan to request access"
        fgColor="#172956"
      />
      <button
        type="button"
        aria-label="Copy room code"
        className="roomCode"
        onClick={() => copy(room.code)}
      >
        {room.code}
      </button>
      <p>
        {room.locked ? "Send the PIN separately. " : ""}Only people you approve
        can enter.
      </p>
      <div className="ticketTear" />
      {["localhost", "127.0.0.1"].includes(location.hostname) && (
        <small className="localNotice">
          Local link · Use the code on other devices connected to this server.
        </small>
      )}
      <button className="btn" type="button" onClick={() => copy(url)}>
        Copy invite link
      </button>
      {typeof navigator.share === "function" && (
        <button
          type="button"
          onClick={() =>
            navigator.share({ title: room.name, url }).catch(() => {})
          }
        >
          Share invitation
        </button>
      )}
      <span aria-live="polite">{status}</span>
      {status === "Copy the link below" && (
        <input
          readOnly
          aria-label="Invitation URL"
          onFocus={(event) => event.target.select()}
          value={url}
        />
      )}
    </aside>
  );
}

function Person({ member, code }: { member: Member; code: string }) {
  const [confirm, setConfirm] = useState(false);
  const change = useChange();
  const pending = member.access === "pending";
  function access(role: "viewer" | "contributor" | "revoked") {
    if (!change.isPending)
      change.mutate({ action: "access", code, member: member.id, role });
  }
  return (
    <div className="personRow">
      <div className="who">
        <span className="userDot">{member.name[0].toUpperCase()}</span>
        <div>
          <strong>{member.name}</strong>
          <small>
            {pending ? "Requested " : "Joined "}
            {dateLabel(member.created)}
            {member.allowRetention ? " · Storage approved" : ""}
          </small>
        </div>
      </div>
      <div className="accessActions">
        {confirm ? (
          <>
            <button
              type="button"
              className="removePerson"
              disabled={change.isPending}
              onClick={() => access("revoked")}
            >
              {pending ? "Confirm decline" : "Confirm removal"}
            </button>
            <button type="button" onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </>
        ) : (
          <>
            {pending ? (
              <>
                <button
                  className="softLink"
                  type="button"
                  disabled={change.isPending}
                  onClick={() => access("viewer")}
                >
                  Allow viewer
                </button>
                <button
                  className="softLink"
                  type="button"
                  disabled={change.isPending}
                  onClick={() => access("contributor")}
                >
                  Allow contributor
                </button>
              </>
            ) : (
              <select
                aria-label={`Role for ${member.name}`}
                value={member.role}
                disabled={change.isPending}
                onChange={(event) =>
                  access(
                    event.target.value === "viewer" ? "viewer" : "contributor",
                  )
                }
              >
                <option value="viewer">Viewer</option>
                <option value="contributor">Contributor</option>
              </select>
            )}
            <button
              type="button"
              className="removePerson"
              disabled={change.isPending}
              onClick={() => setConfirm(true)}
            >
              {pending ? "Decline" : "Remove"}
            </button>
          </>
        )}
      </div>
      {change.error && <p role="alert">{change.error.message}</p>}
    </div>
  );
}

function EndRoom({ room, home }: { room: Room; home: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const change = useChange(() => location.replace(home));
  const label = room.owner ? "Close room" : "Leave room";
  return (
    <>
      <button
        type="button"
        className="removePerson"
        onClick={() => dialog.current?.showModal()}
      >
        {label}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="decision"
        onCancel={(event) => {
          if (change.isPending) event.preventDefault();
        }}
      >
        <h2 id="decision">
          {room.owner ? "Close" : "Leave"} <em>{room.name}?</em>
        </h2>
        <p>
          {room.owner
            ? "Everyone loses access immediately. The room and its contents will be deleted. This can’t be undone."
            : "You’ll lose access immediately. This invitation won’t let you back in."}
        </p>
        {change.error && <p role="alert">{change.error.message}</p>}
        <div className="accessActions">
          <button
            className="softLink"
            disabled={change.isPending}
            type="button"
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={change.isPending}
            className="btn"
            onClick={() =>
              change.mutate({
                action: room.owner ? "close" : "leave",
                code: room.code,
              })
            }
          >
            {change.isPending ? "Please wait…" : label}
          </button>
        </div>
      </dialog>
    </>
  );
}

export function Inside({
  data,
  home,
  guest,
  expiry,
}: {
  data: Extract<Detail, { state: "active" }>;
  home: string;
  guest: boolean;
  expiry: string;
}) {
  const { room, members, events } = data;
  const [tab, setTab] = useState("Files");
  const [sharing, setSharing] = useState(false);
  const [limit, setLimit] = useState(8);
  return (
    <div className="openedRoom" data-sharing={sharing} data-owner={room.owner}>
      <section className="roomBody">
        <div className="roomPanorama">
          <Picture id={covers[room.cover].id} large />
          <Pin room={room} />
          <div>
            <span>
              {room.owner
                ? "Host"
                : room.role === "viewer"
                  ? "Viewer"
                  : "Contributor"}{" "}
              · {expiry}
            </span>
            <h1>{room.name}</h1>
          </div>
        </div>
        {room.owner ? (
          <>
            <div className="liveTabs">
              {["Files", "People", "Activity"].map((label) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={tab === label}
                  onClick={() => {
                    setTab(label);
                    setLimit(8);
                  }}
                >
                  {label} {label === "People" && <span>{room.count}</span>}
                </button>
              ))}
              {room.requests > 0 && (
                <button
                  type="button"
                  className="inlineLink"
                  onClick={() => setTab("People")}
                >
                  {room.requests} waiting
                </button>
              )}
            </div>
            {tab === "People" ? (
              <>
                <div className="personRow">
                  <div className="who">
                    <span className="userDot">
                      <Mark />
                    </span>
                    <div>
                      You
                      <small>Host{guest ? " · This browser only" : ""}</small>
                    </div>
                  </div>
                </div>
                {members.slice(0, limit).map((member) => (
                  <Person key={member.id} member={member} code={room.code} />
                ))}
                {members.length === 0 ? (
                  <p>
                    Requests will appear here when someone opens your invitation
                    and asks to join.
                  </p>
                ) : (
                  <p>
                    Viewers can look inside. Contributors have permission to add
                    files.
                  </p>
                )}
              </>
            ) : (
              tab === "Activity" && (
                <div className="roomHistory">
                  {events.slice(0, limit).map((event) => (
                    <div key={event.id}>
                      {event.message}
                      <small>{dateLabel(event.created)}</small>
                    </div>
                  ))}
                </div>
              )
            )}
            {tab !== "Files" &&
              (tab === "People" ? members : events).length > limit && (
                <button
                  type="button"
                  className="inlineLink"
                  onClick={() => setLimit(limit + 8)}
                >
                  Show more
                </button>
              )}
          </>
        ) : (
          <div className="guestNote">
            <h2>
              You’re <em>in.</em>
            </h2>
            <p>
              You have {room.role} access.{" "}
              {guest
                ? "Guest access lasts up to seven days in this browser. "
                : ""}
              {room.role === "viewer"
                ? "You can preview and download files."
                : "You can add files and remove your own."}
            </p>
          </div>
        )}
        <Gallery
          key={room.code}
          room={room}
          visible={!room.owner || tab === "Files"}
        />
        <Retention room={room} guest={guest} />
        <EndRoom room={room} home={home} />
      </section>
      {room.owner && (
        <>
          <button
            type="button"
            aria-expanded={sharing}
            className="mobileInvite softLink"
            onClick={() => setSharing(!sharing)}
          >
            {sharing ? "Hide invitation" : "Share invitation"}
          </button>
          <Invite room={room} />
        </>
      )}
    </div>
  );
}

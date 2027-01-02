"use client";
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  LockPasswordIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { SessionStatus, useAccount } from "../auth/session";
import { Arrow, Mark, Picture } from "../landing/elements";
import { Brand, Frame, Theme } from "../workspace/frame";
import { dateLabel, Problem, read, useChange, useClock } from "./client";
import { Inside } from "./inside";
import {
  codeSchema,
  covers,
  type Detail,
  invitationCode,
  periods,
} from "./model";
import "../workspace/dashboard.css";
import "./studio.css";
import "./gallery.css";

type Person = { name: string; id: string } | null;
export function RoomPage({ mode }: { mode: "create" | "view" | "join" }) {
  const account = useAccount();
  const user = account.data ?? null;
  const home = user ? "/dashboard" : "/rooms";
  const [code, setCode] = useState("");
  useEffect(
    () => setCode(new URLSearchParams(location.search).get("code") ?? ""),
    [],
  );
  return (
    <Frame variant="workspace roomStudio">
      <header className="deskHead">
        <Brand />
        <div>
          <Theme />
          <a href={home} className="softLink">
            My rooms <Arrow />
          </a>
        </div>
      </header>
      <main>
        {account.isPending || account.isError ? (
          <SessionStatus
            failed={account.isError}
            retry={() => account.refetch()}
          />
        ) : (
          <div key={user?.id ?? "guest"}>
            {mode === "create" ? (
              <Create user={user} />
            ) : mode === "view" && codeSchema.safeParse(code).success ? (
              <View code={code.toLowerCase()} user={user} home={home} />
            ) : (
              <Join key={code} code={code} user={user} />
            )}
          </div>
        )}
      </main>
    </Frame>
  );
}
function Postcard({
  cover,
  name,
  caption,
  step,
}: {
  cover: number;
  name: string;
  caption: string;
  step?: (delta: number) => void;
}) {
  const photo = covers[cover] ?? covers[0];
  return (
    <div className="postScene">
      <Picture id={photo.id} className="sceneColor" key={photo.id} />
      <div className="souvenir">
        <div className="souvenirPicture">
          <Picture id={photo.id} large key={photo.id} />
          <span className="inkSeal">
            <Mark />
          </span>
        </div>
        <div className="souvenirLabel">
          <em>{name || "Your room"}</em>
          <span>{caption}</span>
        </div>
      </div>
      {step && (
        <div className="sceneControls">
          <button
            type="button"
            aria-label="Previous cover"
            onClick={() => step(-1)}
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={19} />
          </button>
          <span aria-live="polite">
            {photo.title} · {cover + 1} of {covers.length}
          </span>
          <button type="button" aria-label="Next cover" onClick={() => step(1)}>
            <HugeiconsIcon icon={ArrowRight01Icon} size={19} />
          </button>
        </div>
      )}
    </div>
  );
}
function Create({ user }: { user: Person }) {
  const [name, setName] = useState("");
  const [duration, setDuration] = useState(0);
  const [cover, setCover] = useState(0);
  const [lock, setLock] = useState(false);
  const [saving, setSaving] = useState(false);
  const key = `hoppin:draft:${user?.id}`;
  useEffect(() => {
    try {
      const draft = user?.id && sessionStorage.getItem(key);
      if (draft) {
        const settings = sessionStorage.getItem(`${key}:options`);
        if (settings && /^[0-4][01]$/.test(settings)) {
          setCover(Number(settings[0]));
          setLock(settings[1] === "1");
        }
        setName(draft);
        setDuration(3);
      }
    } catch {}
  }, [key, user?.id]);
  const change = useChange((code) => {
    try {
      if (user) {
        sessionStorage.removeItem(key);
        sessionStorage.removeItem(`${key}:options`);
      }
    } catch {}
    location.replace(`/room?code=${code}`);
  });
  const needsAuth = !user && duration === 3;
  return (
    <div className="makeRoom">
      <Postcard
        name={name.trim()}
        caption={periods[duration]}
        cover={cover}
        step={(d) => setCover((c) => (c + d + covers.length) % covers.length)}
      />
      <form
        className="roomFields"
        onSubmit={(event) => {
          event.preventDefault();
          if (change.isPending || saving || !name.trim()) return;
          if (needsAuth) {
            try {
              sessionStorage.setItem("hoppin-room-name", name.trim());
              sessionStorage.setItem(
                "hoppin-room-options",
                String(cover) + (lock ? "1" : "0"),
              );
            } catch {}
            location.assign("/sign-in?next=create");
            return;
          }
          setSaving(true);
          change.mutate(
            {
              action: "create",
              name,
              cover,
              duration,
              pin: String(new FormData(event.currentTarget).get("pin") ?? ""),
            },
            { onError: () => setSaving(false) },
          );
        }}
      >
        <h1>
          Make <em>a room.</em>
        </h1>
        <label>
          Room name
          <input
            required
            name="name"
            maxLength={60}
            placeholder="A weekend in July"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <fieldset>
          <legend>Keep it open for</legend>
          <div className="periodChoice">
            <span
              aria-hidden="true"
              style={{ transform: `translateX(${duration * 100}%)` }}
            />
            {periods.map((label, i) => (
              <button
                type="button"
                key={label}
                aria-pressed={duration === i}
                onClick={() => setDuration(i)}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          <button
            className="privacyLine"
            type="button"
            role="switch"
            aria-checked={lock}
            onClick={() => setLock(!lock)}
          >
            <HugeiconsIcon icon={LockPasswordIcon} size={19} />
            Require a PIN
            <i />
          </button>
          {lock && !needsAuth && (
            <label className="pinLine">
              Room PIN
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                name="pin"
                pattern="[0-9]{4,8}"
                placeholder="4 to 8 digits"
                required
                maxLength={8}
              />
            </label>
          )}
        </div>
        <p>
          {needsAuth
            ? "Sign in to keep this room permanently. You can set a PIN after signing in."
            : user
              ? "You approve each person who requests access."
              : "You approve each guest. Keep this browser’s cookies to manage your room."}{" "}
          {lock && !needsAuth ? "Send the PIN separately." : ""}
        </p>
        {change.error && <p role="alert">{change.error.message}</p>}
        <button
          className="btn"
          type="submit"
          disabled={!name.trim() || change.isPending || saving}
        >
          {needsAuth
            ? "Sign in to continue"
            : change.isPending || saving
              ? "Creating room…"
              : "Create room"}
          <Arrow />
        </button>
      </form>
    </div>
  );
}
function Join({ code, user }: { code: string; user: Person }) {
  const [error, setError] = useState("");
  const change = useChange((value) => location.replace(`/room?code=${value}`));
  return (
    <div className="makeRoom">
      <div className="postScene arrival">
        <Picture id="x75" large className="sceneColor" />
        <div className="letterPocket">
          <div className="entrySlip">
            <Mark />
            <em>For you</em>
            <span>{codeSchema.safeParse(code).data || "Hoppin"}</span>
          </div>
          <div className="letterFront">
            <Mark />
          </div>
        </div>
      </div>
      <form
        className="roomFields"
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const value = invitationCode(String(fields.get("code")));
          if (!value)
            return setError(
              "Enter an eight-character code or a Hoppin invitation link.",
            );
          setError("");
          if (!change.isPending)
            change.mutate({
              action: "join",
              code: value,
              name: String(fields.get("name")),
              pin: String(fields.get("pin") ?? ""),
            });
        }}
      >
        <h1>
          Come <em>inside.</em>
        </h1>
        <label>
          Code or invitation link
          <input
            name="code"
            defaultValue={code}
            required
            spellCheck={false}
            autoCapitalize="none"
            placeholder="Paste your invitation"
          />
        </label>
        <label>
          Your name
          <input
            name="name"
            defaultValue={user?.name}
            autoComplete="name"
            required
            maxLength={48}
            placeholder="How the host knows you"
          />
        </label>
        <label>
          PIN, if required
          <input
            type="password"
            inputMode="numeric"
            name="pin"
            autoComplete="off"
            pattern="[0-9]{4,8}"
            maxLength={8}
            placeholder="Leave blank if none"
          />
        </label>
        <p>
          The host will see your name and decide who can enter.
          {!user && " You can join without an account."}
        </p>
        {(error || change.error) && (
          <p role="alert">{error || change.error?.message}</p>
        )}
        <button className="btn" type="submit" disabled={change.isPending}>
          {change.isPending ? "Checking invitation…" : "Request access"}{" "}
          <Arrow />
        </button>
      </form>
    </div>
  );
}
function View({
  code,
  user,
  home,
}: {
  code: string;
  user: Person;
  home: string;
}) {
  const detail = useQuery({
    queryKey: ["rooms", user?.id ?? "guest", code],
    queryFn: ({ signal }) => read<Detail>(`?code=${code}`, signal),
    retry: false,
    gcTime: 0,
    refetchInterval: (q) =>
      q.state.data?.state === "pending"
        ? 3000
        : q.state.data?.state === "active"
          ? 10000
          : false,
  });
  const now = useClock(
    detail.data?.state === "active" ? [detail.data.room] : [],
  );
  if (detail.isError)
    return <Problem error={detail.error} retry={() => detail.refetch()} />;
  const data = detail.data;
  if (!data)
    return (
      <div className="deskEmpty" aria-live="polite">
        Opening room…
      </div>
    );
  if (data.state === "unknown") return <Join code={code} user={user} />;
  if (
    data.state === "active" &&
    (!data.room.expires || new Date(data.room.expires).getTime() > now)
  ) {
    return (
      <Inside
        data={data}
        home={home}
        guest={!user}
        expiry={
          data.room.expires
            ? `Closes ${dateLabel(data.room.expires)}`
            : "Permanent room"
        }
      />
    );
  }
  const pending = data.state === "pending";
  return (
    <div className="awaitRoom" aria-live="polite">
      <div className={pending ? "mailBeat" : ""}>
        <Mark />
      </div>
      <h1>
        {pending ? "Request " : data.state === "revoked" ? "Access " : "Room "}
        <em>
          {pending ? "sent." : data.state === "revoked" ? "ended." : "closed."}
        </em>
      </h1>
      <p>
        {pending
          ? "Waiting for the host to let you in. This page will open automatically."
          : data.state === "revoked"
            ? "You no longer have access to this room."
            : "The room has reached its deadline."}
      </p>
      {pending && (
        <button
          className="inlineLink"
          type="button"
          disabled={detail.isFetching}
          onClick={() => detail.refetch()}
        >
          Check again
        </button>
      )}
      <a className="softLink" href={home}>
        My rooms <Arrow />
      </a>
    </div>
  );
}

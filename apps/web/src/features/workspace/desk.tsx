import {
  Clock01Icon,
  FavouriteIcon,
  Folder01Icon,
  PinIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { Arrow } from "../landing/elements";
import { Brand, Theme } from "./frame";

const nav = [
  ["rooms", "My rooms", Folder01Icon],
  ["favorites", "Favorites", FavouriteIcon],
  ["activity", "Activity", Clock01Icon],
] as const;
export function animateWorkspace(change: () => void) {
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
export function useRoute() {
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

export function DeskHead({
  owner,
  live = false,
  active,
}: {
  owner?: string;
  live?: boolean;
  active: string;
}) {
  return (
    <header className="deskHead">
      <Brand />
      <nav aria-label="Workspace">
        {nav.map(([key, name, icon]) => (
          <a
            key={key}
            href={`#${key}`}
            aria-current={active === key ? "page" : undefined}
          >
            <HugeiconsIcon
              icon={live && key === "favorites" ? PinIcon : icon}
              size={18}
            />
            {live && key === "favorites" ? "Pinned" : name}
          </a>
        ))}
      </nav>
      <div>
        <Theme />
        {owner !== undefined ? (
          <a className="userDot" aria-label="Manage account" href="/account">
            {owner.trim().charAt(0).toUpperCase() || "?"}
          </a>
        ) : (
          <a className="softLink" href="/sign-in">
            Sign in <Arrow />
          </a>
        )}
      </div>
    </header>
  );
}
export function DeskHeading({ active }: { active: string }) {
  return active === "rooms" ? (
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
  );
}

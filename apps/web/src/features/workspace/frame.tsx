"use client";
import { Moon02Icon, Sun03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ReactNode, useEffect, useRef } from "react";
import { Mark } from "../landing/elements";
import "../landing/base.css";
import "./frame.css";

export function Frame({
  children,
  variant,
}: {
  children: ReactNode;
  variant: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === "hoppin-theme" || event.key === null)
        root.current?.classList.toggle("dark", event.newValue !== "light");
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  return (
    <div
      ref={root}
      className={`hoppin studio dark ${variant}`}
      suppressHydrationWarning
    >
      <script>{`try { if (localStorage.getItem("hoppin-theme") === "light") document.currentScript.parentElement.classList.remove("dark") } catch {}`}</script>
      {children}
    </div>
  );
}
export function Brand() {
  return (
    <a className="logo" href="/" aria-label="Hoppin home">
      <Mark />
      Hoppin
    </a>
  );
}
export function Theme() {
  return (
    <button
      className="round themeSwitch"
      type="button"
      aria-label="Switch theme"
      onClick={(event) => {
        const dark = event.currentTarget
          .closest(".studio")
          ?.classList.toggle("dark");
        try {
          localStorage.setItem("hoppin-theme", dark ? "dark" : "light");
        } catch {}
      }}
    >
      <HugeiconsIcon icon={Sun03Icon} size={19} />
      <HugeiconsIcon icon={Moon02Icon} size={18} />
    </button>
  );
}

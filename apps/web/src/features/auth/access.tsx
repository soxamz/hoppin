"use client";
import {
  Add01Icon,
  ArrowRight01Icon,
  Folder01Icon,
  QrCodeIcon,
  ViewIcon,
  ViewOffIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { authClient } from "@/lib/auth/client";
import { Arrow } from "../landing/elements";
import { Brand, Frame, Theme } from "../workspace/frame";
import { Prints } from "./prints";
import { readAccount, useAccount } from "./session";

import "./access.css";

const screens = {
  "sign-in": ["Welcome", "back.", "Sign in"],
  "sign-up": ["Make it", "yours.", "Create account"],
  "forgot-password": ["Lost your", "password?", "Send reset link"],
  "reset-password": ["A fresh", "start.", "Save password"],
  welcome: ["Where to", "first?", ""],
  account: ["Your", "account.", ""],
} as const;
type Mode = keyof typeof screens;
const emailSchema = z.email();
function value(data: FormData, key: string) {
  return String(data.get(key) ?? "");
}
async function submit(mode: Mode, data: FormData) {
  const email = value(data, "email").trim();
  const password = value(data, "password");
  const name = value(data, "name").trim();
  if (mode !== "reset-password" && !emailSchema.safeParse(email).success)
    return "Enter a valid email address.";
  if (mode === "forgot-password") {
    const result = await authClient.requestPasswordReset({
      email,
      redirectTo: new URL("/reset-password", location.origin).href,
    });
    return result.error
      ? "We couldn’t send the link. Try again later."
      : "sent";
  }
  if (
    mode !== "sign-in" &&
    !z.string().min(8).max(128).safeParse(password).success
  )
    return "Use 8 to 128 characters for your password.";
  if (mode === "reset-password") {
    const token = new URLSearchParams(location.search).get("token");
    if (!token) return "Request a new password link.";
    const result = await authClient.resetPassword({
      newPassword: password,
      token,
    });
    if (result.error) return "This link may have expired. Request a new one.";
    location.replace("/sign-in?reset=done");
    return "";
  }
  if (mode === "sign-up" && !name) return "Enter your name.";
  const result =
    mode === "sign-up"
      ? await authClient.signUp.email({ name, email, password })
      : await authClient.signIn.email({ email, password });
  if (result.error) {
    if (result.error.status === 429)
      return "Too many attempts. Please wait a moment.";
    if (result.error.status >= 500)
      return "Account service unavailable. Try again shortly.";
    return mode === "sign-up"
      ? "Couldn’t create the account. Check your details or try signing in."
      : "Check your email and password and try again.";
  }
  return "sync";
}
function Credentials({ mode }: { mode: Mode }) {
  const [resume, setResume] = useState(false);
  const [length, setLength] = useState(0);
  const [visible, setVisible] = useState(false);
  const [sync, setSync] = useState(false);
  const [reset, setReset] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const client = useQueryClient();
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setResume(params.get("next") === "create");
    setReset(params.get("reset") === "done");
    setInvalid(
      mode === "reset-password" &&
        (!params.get("token") || params.has("error")),
    );
  }, [mode]);
  const mutation = useMutation({
    mutationFn: async (data: FormData) => {
      let outcome = "sync";
      try {
        if (!sync) outcome = await submit(mode, data);
      } finally {
        data.delete("password");
      }

      if (outcome !== "sync") return outcome;
      setSync(true);
      client.removeQueries({ predicate: (q) => q.queryKey[0] !== "account" });
      const user = await readAccount("POST");
      if (!user) {
        setSync(false);
        return mode === "sign-up"
          ? "Check your inbox to verify your account, then sign in."
          : "Your session expired. Sign in again.";
      }
      if (mode === "sign-up")
        location.replace(resume ? "/welcome?next=create" : "/welcome");
      else location.replace(resume ? "/#resume" : "/dashboard");
      return "";
    },
    gcTime: 0,
    retry: false,
  });
  const signup = mode === "sign-up";
  const signin = mode === "sign-in";
  const recovery = mode === "reset-password";
  const error = mutation.isError
    ? sync
      ? "Your profile couldn’t sync. Retry without signing up again."
      : "Couldn’t reach Hoppin. Check your connection and retry."
    : mutation.data;
  if (invalid)
    return (
      <p>
        This link is invalid or expired.{" "}
        <a href="/forgot-password">Request another link</a>
      </p>
    );
  if (error === "sent")
    return (
      <div aria-live="polite">
        <p>
          If an account exists, a reset link is on its way. Check your inbox and
          spam folder.
        </p>
        <a href="/sign-in">Return to sign in</a>
      </div>
    );
  return (
    <form
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        if (!mutation.isPending) mutation.mutate(new FormData(e.currentTarget));
      }}
    >
      {reset && signin && (
        <p aria-live="polite">
          Password updated. Sign in with your new password.
        </p>
      )}
      {signup && (
        <label>
          Your name
          <input
            name="name"
            autoComplete="name"
            required
            maxLength={64}
            placeholder="Mira Chen"
          />
        </label>
      )}
      {!recovery && (
        <label>
          Email address
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
          />
        </label>
      )}
      {mode !== "forgot-password" && (
        <div>
          <label htmlFor="password">
            {recovery ? "New password" : "Password"}
          </label>
          <div className="passwordField">
            <input
              id="password"
              name="password"
              onChange={(e) => setLength(e.target.value.length)}
              type={visible ? "text" : "password"}
              required
              autoComplete={signin ? "current-password" : "new-password"}
              minLength={signin ? 1 : 8}
              maxLength={signin ? undefined : 128}
              placeholder={
                signin ? "Enter your password" : "At least 8 characters"
              }
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(!visible)}
            >
              <HugeiconsIcon
                icon={visible ? ViewOffIcon : ViewIcon}
                size={19}
              />
            </button>
          </div>
        </div>
      )}
      {(signup || recovery) && length > 0 && (
        <div className="passHint" data-ok={length >= 8}>
          <span>
            <i style={{ width: `${Math.min(100, length * 12.5)}%` }} />
          </span>
          {length >= 8 ? "Minimum length met" : `${8 - length} more to reach 8`}
        </div>
      )}
      {signin && (
        <a className="forgot" href="/forgot-password">
          Forgot password?
        </a>
      )}
      {recovery && <a href="/forgot-password">Request another link</a>}
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="btn" disabled={mutation.isPending}>
        {mutation.isPending
          ? "Please wait…"
          : sync
            ? "Retry profile sync"
            : screens[mode][2]}{" "}
        <Arrow />
      </button>
      <p>
        {signin ? "New to Hoppin? " : signup ? "Already have an account? " : ""}
        <a
          className="inlineLink"
          href={`${signin ? "/sign-up" : "/sign-in"}${resume ? "?next=create" : ""}`}
        >
          {signin ? "Create an account" : "Back to sign in"}
        </a>
      </p>
    </form>
  );
}
function Member({
  name,
  email,
  welcome,
}: {
  name: string;
  email: string;
  welcome: boolean;
}) {
  const client = useQueryClient();
  const [resume, setResume] = useState(false);
  useEffect(
    () =>
      setResume(new URLSearchParams(location.search).get("next") === "create"),
    [],
  );
  const logout = useMutation({
    mutationFn: async () => {
      const result = await authClient.signOut();
      if (result.error) throw new Error("Sign out failed");
      client.clear();
      location.replace("/");
    },
  });
  const create = {
    title: resume ? "Continue creating your room" : "Create a room",
    icon: Add01Icon,
    href: resume ? "/#resume" : "/dashboard#create",
  };
  const browse = { title: "My rooms", icon: Folder01Icon, href: "/dashboard" };
  const join = {
    title: "Join with a code",
    icon: QrCodeIcon,
    href: "/dashboard#join",
  };
  const choices = resume ? [create, browse, join] : [browse, create, join];
  return (
    <div className="member">
      <p>
        {welcome
          ? "Welcome, " +
            name +
            ". Explore the sample workspace or start a room on this device."
          : email}
      </p>
      {choices.map((choice) => (
        <a key={choice.href} href={choice.href}>
          <HugeiconsIcon icon={choice.icon} size={21} />
          <span>{choice.title}</span>
          <HugeiconsIcon icon={ArrowRight01Icon} size={18} />
        </a>
      ))}
      <button
        type="button"
        disabled={logout.isPending}
        onClick={() => logout.mutate()}
      >
        {logout.isPending ? "Signing out…" : "Sign out"}
      </button>
      {logout.isError && <p role="alert">Couldn’t sign out. Please retry.</p>}
    </div>
  );
}
export function Access({ mode }: { mode: Mode }) {
  const account = useAccount();
  const privatePage = mode === "welcome" || mode === "account";
  const member =
    !account.isError && mode !== "reset-password" ? account.data : null;
  const screen = member && mode !== "welcome" ? "account" : mode;
  const [title, accent] = screens[screen];
  return (
    <Frame variant="access">
      <header>
        <Brand />
        <div>
          <Theme />
          {member ? (
            <a className="softLink" href="/dashboard">
              My rooms <Arrow />
            </a>
          ) : (
            <a className="softLink" href="/#join">
              Join as a guest <Arrow />
            </a>
          )}
        </div>
      </header>
      <main>
        <Prints key={screen} mode={screen} />
        <section className="entryPanel" aria-label="Account access">
          {account.isPending ? (
            <p aria-live="polite">Checking your session…</p>
          ) : (
            <>
              <h1>
                {title} <em>{accent}</em>
              </h1>
              {member ? (
                <Member {...member} welcome={mode === "welcome"} />
              ) : privatePage ? (
                <div className="member">
                  <p>
                    {account.isError
                      ? "Account service unavailable."
                      : "Sign in to continue."}
                  </p>
                  <a href="/sign-in">
                    Sign in <Arrow />
                  </a>
                  <a href="/dashboard">
                    Explore sample rooms <Arrow />
                  </a>
                </div>
              ) : (
                <>
                  <Credentials mode={mode} />
                  {mode === "sign-in" && (
                    <a className="previewShortcut" href="/dashboard">
                      Explore the sample workspace <Arrow />
                    </a>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </main>
    </Frame>
  );
}

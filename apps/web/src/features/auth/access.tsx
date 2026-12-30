"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { authClient } from "@/lib/auth/client";
import { Arrow, Mark, Picture } from "../landing/elements";
import { readAccount, useAccount } from "./session";
import "../landing/base.css";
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
function Photo({ mode }: { mode: Mode }) {
  const [exposure, setExposure] = useState(78);
  const sunset = mode === "sign-up" || mode === "welcome";
  return (
    <figure className="lightTable">
      <div
        style={{
          filter: `brightness(${0.18 + exposure / 95}) saturate(${exposure / 70})`,
        }}
      >
        <Picture
          id={sunset ? "x97" : "x91"}
          large
          alt={
            sunset ? "Surfers riding a turquoise wave" : "Positano at sunset"
          }
        />
      </div>
      <figcaption>
        <span>{sunset ? "Surf club" : "Italian summer"}</span>
        <label>
          Exposure{" "}
          <input
            aria-label="Photo exposure"
            type="range"
            min="0"
            max="100"
            value={exposure}
            onChange={(e) => setExposure(e.target.valueAsNumber)}
          />
          <output>{exposure}%</output>
        </label>
      </figcaption>
    </figure>
  );
}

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
      else location.replace(resume ? "/#resume" : "/#desk");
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
              {visible ? "Hide" : "Show"}
            </button>
          </div>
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
        {signin ? "New to Hoppin? " : ""}
        <a
          href={`${signin ? "/sign-up" : "/sign-in"}${resume ? "?next=create" : ""}`}
        >
          {signin ? "Create an account" : "Back to sign in"}
        </a>
      </p>
    </form>
  );
}
function Member({ name, email }: { name: string; email: string }) {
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
  return (
    <div className="member">
      <p>
        {name} · {email}
      </p>
      <a href={resume ? "/#resume" : "/#create"}>
        <strong>
          {resume ? "Continue creating your room" : "Create a room"}
        </strong>{" "}
        <Arrow />
      </a>
      <a href="/#join">
        <strong>Join with a code</strong> <Arrow />
      </a>
      <a href="/#desk">
        <strong>Explore sample rooms</strong> <Arrow />
      </a>
      <p>Room creation and joining are previews. Your account is live.</p>
      <button
        type="button"
        disabled={logout.isPending}
        onClick={() => logout.mutate()}
      >
        Sign out
      </button>
      {logout.isError && <p role="alert">Couldn’t sign out. Please retry.</p>}
    </div>
  );
}
export function Access({ mode }: { mode: Mode }) {
  const account = useAccount();
  const privatePage = mode === "welcome" || mode === "account";
  const showMember =
    !account.isError && !!account.data && mode !== "reset-password";
  const screen = showMember && mode !== "welcome" ? "account" : mode;
  const [title, accent] = screens[screen];
  return (
    <div className="hoppin access dark" suppressHydrationWarning>
      <script>{`try { if (localStorage.getItem("hoppin-theme") === "light") document.currentScript.parentElement.classList.remove("dark") } catch {}`}</script>
      <header>
        <a className="logo" href="/">
          <Mark />
          Hoppin
        </a>
        {!showMember && (
          <a href="/#join">
            Join as a guest <Arrow />
          </a>
        )}
      </header>
      <main>
        <Photo mode={screen} />
        <section>
          {account.isPending ? (
            <p aria-live="polite">Checking your session…</p>
          ) : (
            <>
              <h1>
                {title} <em>{accent}</em>
              </h1>
              {showMember && account.data ? (
                <Member {...account.data} />
              ) : privatePage ? (
                <p>
                  {account.isError
                    ? "Account service unavailable."
                    : "Sign in to continue."}{" "}
                  <a href="/sign-in">Sign in</a>
                </p>
              ) : (
                <Credentials mode={mode} />
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}

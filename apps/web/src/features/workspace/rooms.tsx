"use client";

import { useEffect, useState } from "react";
import { SessionStatus, useMember } from "../auth/session";
import { Arrow, Mark } from "../landing/elements";
import { DeskHead, DeskHeading, useRoute } from "./desk";
import { Frame } from "./frame";
import "./dashboard.css";

export function Dashboard() {
  const account = useMember();
  return (
    <Frame variant="workspace">
      {account.isSuccess && account.data ? (
        <Rooms key={account.data.id} user={account.data} />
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

function Rooms({
  user,
}: {
  user: { name: string; email: string; id: string };
}) {
  const route = useRoute();
  const active =
    route === "favorites" || route === "activity" ? route : "rooms";
  const [draft, setDraft] = useState("");
  useEffect(() => {
    try {
      const key = `hoppin:draft:${user.id}`;
      if (new URLSearchParams(location.search).get("next") === "create") {
        const name = sessionStorage.getItem("hoppin-room-name");
        if (name) {
          sessionStorage.setItem(key, name.slice(0, 60));
          sessionStorage.removeItem("hoppin-room-name");
        }
      }
      setDraft(sessionStorage.getItem(key) ?? "");
    } catch {
      // A disabled storage API must not block access to the account.
    }
  }, [user.id]);
  return (
    <>
      <DeskHead active={active} owner={user.name || user.email} />
      <main>
        <div className="deskTitle">
          <div>
            <small>
              Welcome, {user.name.trim().split(" ")[0] || user.email}
            </small>
            <h1 tabIndex={-1}>
              <DeskHeading active={active} />
            </h1>
          </div>
        </div>
        {active === "rooms" ? (
          <div className="deskHighlights">
            <section className="pinnedShelf">
              <div className="sectionLine">
                <h2>Pinned rooms</h2>
                <small>0</small>
              </div>
              <div className="emptyShelf">
                <div className="folder" data-tone="0" aria-hidden="true">
                  <span className="folderBack" />
                  <span className="folderPocket">
                    <Mark />
                  </span>
                </div>
                <div>
                  {draft ? (
                    <>
                      <h3>{draft}</h3>
                      <p>Permanent room draft · Saved in this tab</p>
                      <button
                        type="button"
                        className="inlineLink"
                        onClick={() => {
                          try {
                            sessionStorage.removeItem(
                              `hoppin:draft:${user.id}`,
                            );
                          } catch {}
                          setDraft("");
                        }}
                      >
                        Discard draft
                      </button>
                    </>
                  ) : (
                    <h3>No rooms yet</h3>
                  )}
                  <p>Room creation and invitations are coming soon.</p>
                </div>
              </div>
            </section>
            <aside>
              <div className="sectionLine">
                <h2>Recent changes</h2>
              </div>
              <div className="changeFeed">
                <p>No room activity yet.</p>
              </div>
            </aside>
          </div>
        ) : (
          <div className="deskEmpty">
            <p>
              {active === "favorites"
                ? "You haven’t saved any files yet."
                : "No room activity yet."}
            </p>
            <a className="inlineLink" href="#rooms">
              Back to rooms <Arrow />
            </a>
          </div>
        )}
      </main>
    </>
  );
}

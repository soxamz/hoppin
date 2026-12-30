import {
  ArrowUp02Icon,
  Copy01Icon,
  GridViewIcon,
  Menu01Icon,
  Moon02Icon,
  QrCodeIcon,
  Sun03Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { CSSProperties } from "react";
import { Arrow, Badge, Create, Mark, Picture } from "./elements";
import {
  carousel,
  contributors,
  label,
  notes,
  sharedShots,
  tripClass,
  walks,
} from "./media";
export function Hero() {
  return (
    <div className="study orbit" id="home">
      <header className="labHead">
        <button type="button" data-act="top" className="logo">
          <Mark />
          Hoppin
        </button>
        <nav className="tourLinks">
          <button type="button" data-act="how">
            How it works
          </button>
          <button type="button" data-act="explore">
            Explore rooms
          </button>
          <button type="button" data-act="questions">
            Questions
          </button>
        </nav>
        <div>
          <button
            type="button"
            className="ico"
            data-act="theme"
            aria-label="Light theme"
          >
            <HugeiconsIcon icon={Sun03Icon} size={19} className="dayIcon" />
            <HugeiconsIcon icon={Moon02Icon} className="nightIcon" size={19} />
          </button>
          <button type="button" className="pill" data-act="desk">
            <Picture id={24} className="av" />
            My rooms <Arrow />
          </button>
          <button
            type="button"
            className="ico"
            data-act="tourMenu"
            aria-label="Menu"
          >
            <HugeiconsIcon icon={Menu01Icon} size={19} />
          </button>
        </div>
      </header>
      <main className="stage" id="main">
        <fieldset
          className="whirl"
          aria-label="Shared photos, films and files. Drag to rotate."
        >
          {carousel.map((id, i) => (
            <button
              key={id}
              type="button"
              data-act={`see:${i}`}
              className={`leaf${tripClass(id)}`}
              aria-label={label(id, i)}
            >
              <Badge id={id} />
            </button>
          ))}
        </fieldset>
        <div className="story">
          <h1>
            Every angle,
            <br />
            <em>in one room.</em>
          </h1>
          <p>
            Gather everyone’s photos, videos and files in one private room.
            Guests just need a link.
          </p>
          <div>
            <Create />
            <button className="btn soft" type="button" data-act="join">
              <HugeiconsIcon icon={QrCodeIcon} size={18} />
              Join with code
            </button>
          </div>
        </div>
      </main>
      <div className="guide">
        <button type="button" data-act="walk:sea729">
          Open sample room <Arrow />
        </button>
      </div>
    </div>
  );
}

export function Invitation() {
  return (
    <section id="how" className="postStep tourIn">
      <div className="intro">
        <h2>
          Send a little
          <br />
          <em>invitation.</em>
        </h2>
        <p>
          Give your room a name, choose who can add files and share a link.
          Friends can join without an account.
        </p>
        <div className="tryCode">
          <button type="button" data-act="useCode">
            <HugeiconsIcon icon={QrCodeIcon} size={18} />
            Try the code <strong>sea729</strong>
            <Arrow />
          </button>
          <button
            type="button"
            data-act="copyCode"
            className="ico"
            aria-label="Copy sample room code"
          >
            <HugeiconsIcon icon={Copy01Icon} size={18} />
          </button>
        </div>
      </div>
      <div className="letterArea">
        <div className="mailArt packed">
          <div className="letter closed">
            <div className="flap">
              <div />
            </div>
            <div className="prints">
              {notes.map(([id, name], i) => (
                <button
                  key={id}
                  type="button"
                  data-act={`print:${i}`}
                  className={`print${tripClass(id)}`}
                  aria-label={name}
                >
                  <Picture id={id} large className="scene" />
                  <Badge id={id} />
                  <span>{name}</span>
                </button>
              ))}
            </div>
            <div className="paperFront" />
            <div className="postmark">
              <svg aria-hidden="true" viewBox="0 0 145 105">
                <defs>
                  <path
                    id="circlepost"
                    d="M53 52m-36 0a36 36 0 1 1 72 0a36 36 0 1 1 -72 0"
                  />
                </defs>
                <circle r="46" cx="53" cy="52" />
                <circle r="28" cx="53" cy="52" />
                <text dy="3">
                  <textPath href="#circlepost" textLength="221">
                    Italian summer ✳ Positano ✳{" "}
                  </textPath>
                </text>
                <text x="53" y="57" textAnchor="middle">
                  12.07
                </text>
                {[37, 49, 61].map((y) => (
                  <path key={y} d={`M89 ${y}q14 -8 27 0t26 0`} />
                ))}
              </svg>
            </div>
            <button
              type="button"
              className="seal"
              data-act="pack"
              aria-label="Open the invitation"
            >
              <Mark />
            </button>
            <div className="address">
              For you<span>Italian summer</span>
            </div>
          </div>
          <div className="gestureNote">
            <svg viewBox="0 0 560 500" fill="none" aria-hidden="true">
              <path
                className="towardPrint"
                d="M 446 25 Q 440 59 374 39 M 384 36 L 373 39 L 380 48"
              />
              <defs>
                <linearGradient id="seal-ink" x1="0" y1="0" x2="0" y2="1">
                  <stop offset=".24" stopColor="currentColor" />
                  <stop offset=".3" stopColor="#fff9eb" />
                </linearGradient>
              </defs>
              <path
                className="towardSeal"
                d="M 418 69 C 472 136 400 239 295 279 M 301 265 L 294 279 L 310 282"
              />
            </svg>
            <em>break the seal</em>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Gallery() {
  return (
    <section id="gallery" className="gather tourIn">
      <div className="captionBand">
        <h2>
          Different phones.
          <br />
          <em>One shared view.</em>
        </h2>
        <p>Pick a friend to see the photos, videos and files they shared.</p>
      </div>
      <div className="photoTable">
        <div className="tileStage">
          {sharedShots.map((id, i) => (
            <button
              type="button"
              key={id}
              data-act={`fullPic:${i}`}
              className={`squarePic${tripClass(id)}`}
              aria-label={`${label(id, i)} by ${contributors[i % 3]}`}
            >
              <Picture id={id} />
              <Badge id={id} />
              <Picture id={24 + (i % 3)} className="av" />
            </button>
          ))}
        </div>
        <fieldset className="filters" aria-label="Show contributions from">
          {["Everyone", ...contributors].map((name, i) => (
            <button type="button" key={name} data-act={`showPerson:${i - 1}`}>
              <span className="portrait">
                {i ? (
                  <Picture id={23 + i} className="av" />
                ) : (
                  <HugeiconsIcon icon={GridViewIcon} size={18} />
                )}
              </span>
              {name}
            </button>
          ))}
        </fieldset>
      </div>
    </section>
  );
}

export function Explore() {
  return (
    <>
      <section id="explore" className="atlas tourIn">
        <div className="discover">
          <h2>
            A world
            <br />
            <em>of rooms.</em>
          </h2>
          <p>Spin the globe and tap a photo to find the room it belongs to.</p>
          <div className="globePick" aria-live="polite">
            <button
              type="button"
              data-act="walk:sea729"
              className="locationCard"
            >
              <Picture id={7} />
              <span className="label">
                <strong>Italian summer</strong>
                <small>Open sample room</small>
              </span>
              <Arrow />
            </button>
          </div>
        </div>
        <div className="sphere">
          <div className="world">
            <canvas
              tabIndex={0}
              aria-label="Photo globe. Drag to turn, Enter to select a room, space to pause."
            />
          </div>
        </div>
      </section>
      <section id="examples" className="findRooms tourIn">
        <h2>
          Step <em>inside.</em>
        </h2>
        <p>Explore a few sample rooms.</p>
        <div className="doors">
          {walks.map(([code, name, id, line], i) => (
            <article className="door" key={code}>
              <div className="slat">
                <Picture id={id} large className="scene" />
              </div>
              <button
                type="button"
                className="knob"
                data-act={`door:${i}`}
                aria-label={`Preview ${name}`}
              >
                <span>0{i + 1}</span>
                <strong>{name}</strong>
              </button>
              <div className="openRoom" data-name={name}>
                <em>{line}</em>
                <button type="button" data-act={`walk:${code}`}>
                  Open room <Arrow />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

const faq = [
  [
    "Do guests need an account?",
    "Guests can join temporary rooms with an invitation. Try the sample invitation to see how it works.",
    "useCode",
    "Try joining a room",
  ],
  [
    "What happens when a room closes?",
    "Access stops at the deadline. People keep any copies they downloaded earlier.",
    "lifetime",
    "Choose a closing time",
  ],
  [
    "Who can see my files?",
    "The owner controls who can enter. This preview uses sample files and doesn’t upload personal media.",
    "privacy",
    "Read the privacy guide",
  ],
  [
    "Can I keep a temporary room?",
    "An owner can keep a room if contributors agree and every upload has finished.",
    "create",
    "Preview room creation",
  ],
];
export function Closing() {
  return (
    <>
      <section id="questions" className="questions tourIn">
        <h2>
          Good to <em>know.</em>
        </h2>
        <div>
          {faq.map(([q, a, act, link], i) => (
            <div key={q} className="qa">
              <h3>
                <button
                  type="button"
                  className="ask"
                  id={`question-${i}`}
                  data-act={`faq:${i}`}
                  aria-controls={`answer-${i}`}
                  aria-expanded="false"
                >
                  {q}
                  <span aria-hidden="true" />
                </button>
              </h3>
              <div className="answer" id={`answer-${i}`} inert>
                <div>
                  <p>{a}</p>
                  <button type="button" data-act={act}>
                    {link}
                    <Arrow />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
      <footer className="closing">
        <div className="endPage tourIn">
          <div className="footLayout">
            <div className="footInvite">
              <h2>
                Make it <em>yours.</em>
              </h2>
              <Create />
            </div>
            <nav aria-label="Rooms">
              <h3>Rooms</h3>
              <button type="button" data-act="desk">
                My rooms
              </button>
              <button type="button" data-act="join">
                Join with code
              </button>
            </nav>
            <nav aria-label="Information">
              <h3>Information</h3>
              <button type="button" data-act="privacy">
                Privacy guide
              </button>
              <button type="button" data-act="about">
                About this preview
              </button>
            </nav>
          </div>
          <button
            type="button"
            className="bigWord"
            data-act="top"
            aria-label="Hoppin, back to top"
          >
            {Array.from("Hoppin", (c, i) => (
              <span key={c + String(i)} style={{ "--n": i } as CSSProperties}>
                {c}
              </span>
            ))}
            <b>
              <HugeiconsIcon icon={ArrowUp02Icon} size={26} />
            </b>
          </button>
        </div>
      </footer>
    </>
  );
}

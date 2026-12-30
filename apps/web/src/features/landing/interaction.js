import { $, all, motion, saveData } from "./dom";
import { mountDuration } from "./duration";
import { sharedShots, times } from "./media";
import { mountPlanet } from "./planet";
import { initArt } from "./prints";

function mountFilmStrips(on, signal) {
  // One small contact sheet per film. No video decoders run in the grid.
  for (const tile of all(".squarePic.movie")) {
    const id = $("img", tile).dataset.pic;
    let strip,
      ready = false,
      hovering = false,
      bounds;
    const frame = document.createElement("div");
    frame.className = "scrubFrames";
    $("img", tile).after(frame);
    signal.addEventListener("abort", () => frame.remove(), { once: true });
    function seek(x) {
      const position = Math.max(
        0,
        Math.min(1, (x - bounds.left) / bounds.width),
      );
      frame.style.backgroundPosition = `${(Math.min(11, Math.floor(position * 12)) * 100) / 11}% center`;
      tile.style.setProperty("--through", position);
    }
    on(tile, "pointerenter", (event) => {
      if (event.pointerType !== "mouse" || !motion() || saveData()) return;
      hovering = true;
      bounds = tile.getBoundingClientRect();
      seek(event.clientX);
      if (ready) frame.classList.add("scrubbing");
      if (strip) return;
      strip = new Image();
      strip.src = `/landing/trip/${id}-strip.webp`;
      strip
        .decode()
        .then(() => {
          if (!tile.isConnected) return;
          frame.style.backgroundImage = `url("${strip.src}")`;
          ready = true;
          if (hovering) frame.classList.add("scrubbing");
        })
        .catch(() => {
          strip = null;
        });
    });
    on(tile, "pointermove", (event) => {
      if (hovering && !event.buttons) seek(event.clientX);
    });
    const reset = () => {
      hovering = false;
      frame.classList.remove("scrubbing");
    };
    on(tile, "pointerleave", reset);
    on(tile, "pointerdown", reset);
  }
}
export function mountJourney({ openAlbum, action, pickRoom }) {
  const day = 86400000;
  const full = (t) =>
    new Date(t).toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });

  const orbit = initArt("orbit", $(".study"), openAlbum),
    letter = initArt("postcard", $(".letterArea"), openAlbum);
  const tiles = all(".squarePic"),
    sky = $(".skyTime"),
    timer = $("#timeRange"),
    doors = all(".door");
  let person = -1,
    which = 2,
    resizeFrame;
  const ctrl = new AbortController(),
    on = (el, type, fn) =>
      el.addEventListener(type, fn, { signal: ctrl.signal });
  for (const [target, controller] of [
    [$(".whirl"), orbit],
    [$(".letterArea"), letter],
  ]) {
    target.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        controller.respond("advance", e.key === "ArrowLeft" ? -1 : 1);
      },
      { signal: ctrl.signal },
    );
  }
  const globe = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      globe.disconnect();
      const world = $(".world");
      mountPlanet($("canvas", world), pickRoom, ctrl.signal).catch(() => {
        if (ctrl.signal.aborted || !world.isConnected) return;
        world.classList.add("staticPhoto");
        $(".atlas .discover p").textContent =
          "Open the sample room to explore the trip.";
      });
    },
    { rootMargin: "100% 0px" },
  );
  globe.observe($(".world"));
  mountFilmStrips(on, ctrl.signal);
  const updateClock = setInterval(() => {
    if (sky.isConnected) setTime(which);
  }, 60000);
  const reveal = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) {
          target.classList.add("arrived");
          reveal.unobserve(target);
          if (target.classList.contains("gather") && motion())
            arrange(person, true, true);
        }
      }
    },
    { threshold: 0.13 },
  );
  all(".tourIn").forEach((e) => {
    reveal.observe(e);
  });
  const gallery = $(".photoTable"),
    picker = $(".filters"),
    faces = all("button", picker);
  const tileStage = $(".tileStage");
  function arrange(n, anim = true, entrance = false) {
    const direction = n > person ? 1 : -1;
    const previous = person;
    person = n;
    const w = tileStage.clientWidth,
      h = tileStage.clientHeight;
    const sm = innerWidth < 740 && innerHeight >= 500;
    const cols = n < 0 ? (sm ? 3 : 6) : sm ? 2 : 4;
    const rows = n < 0 ? (sm ? 4 : 2) : sm ? 2 : 1;
    const cw = w / cols,
      ch = h / rows,
      gap = sm ? 6 : 13;
    const animate = anim && motion();
    // Snapshot all moving tiles together so a quick second choice can pick up
    // mid-transition without forcing a layout for every photograph.
    const before =
      animate && !entrance
        ? tiles.map((el) => {
            const s = getComputedStyle(el);
            return {
              transform: s.transform,
              width: s.width,
              height: s.height,
              opacity: s.opacity,
            };
          })
        : [];
    let at = 0;
    tiles.forEach((el, i) => {
      const show = n < 0 || i % 3 === n;
      const wasShown = previous < 0 || i % 3 === previous;
      el.getAnimations().forEach((a) => {
        a.cancel();
      });
      el.tabIndex = show ? 0 : -1;
      el.setAttribute("aria-hidden", !show);
      el.style.pointerEvents = show ? "auto" : "none";
      el.style.zIndex = show ? 1 : 0;
      const from = before[i];
      if (!show) {
        el.style.opacity = 0;
        if (animate && wasShown)
          el.animate([from, { opacity: 0 }], {
            duration: 150,
            easing: "ease-out",
          });
        return;
      }
      const x = (at % cols) * cw + gap / 2,
        y = Math.floor(at / cols) * ch + gap / 2;
      const target = {
        transform: `translate3d(${x}px,${y}px,0)`,
        width: `${cw - gap}px`,
        height: `${ch - gap}px`,
        opacity: 1,
      };
      Object.assign(el.style, target);
      if (animate) {
        const start =
          !entrance && wasShown
            ? from
            : {
                ...target,
                opacity: 0,
                transform: `translate3d(${x + (entrance ? 0 : direction * 16)}px,${y + (entrance ? 18 : 0)}px,0)`,
              };
        el.animate([start, target], {
          duration: entrance ? 410 : 350,
          delay: entrance ? at * 22 : wasShown ? 0 : 55 + at * 12,
          easing: "cubic-bezier(.22,.75,.22,1)",
          fill: "backwards",
        });
      }
      at++;
    });
    picker.style.setProperty("--choice", n + 1);
    faces.forEach((el, i) => {
      el.setAttribute("aria-pressed", i === n + 1);
    });
  }
  on(picker, "keydown", (e) => {
    const i = faces.indexOf(e.target);
    if (i < 0) return;
    const next = {
      ArrowLeft: (i + 3) % 4,
      ArrowRight: (i + 1) % 4,
      Home: 0,
      End: 3,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    faces[next].focus({ preventScroll: true });
    if (person !== next - 1) arrange(next - 1);
  });
  let gesture,
    suppressClick = false;
  on(gallery, "pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    suppressClick = false;
    gesture = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      select: picker.contains(e.target),
    };
  });
  on(gallery, "pointermove", (e) => {
    if (gesture?.id !== e.pointerId) return;
    const dx = e.clientX - gesture.x,
      dy = e.clientY - gesture.y;
    if (!suppressClick && Math.abs(dx) > Math.max(10, Math.abs(dy) * 1.4)) {
      suppressClick = true;
      gallery.setPointerCapture(e.pointerId);
    }
    if (suppressClick && gesture.select) {
      const box = picker.getBoundingClientRect();
      const next =
        Math.min(
          3,
          Math.max(0, Math.floor((4 * (e.clientX - box.left)) / box.width)),
        ) - 1;
      if (next !== person) arrange(next);
    }
  });
  on(window, "pointerup", (e) => {
    if (gesture?.id !== e.pointerId) return;
    const dx = e.clientX - gesture.x;
    if (suppressClick && !gesture.select && Math.abs(dx) > 40)
      arrange(((person + 1 + (dx < 0 ? 1 : 3)) % 4) - 1);
    gesture = null;
  });
  on(window, "pointercancel", () => {
    gesture = null;
    suppressClick = false;
  });
  gallery.addEventListener(
    "click",
    (e) => {
      if (suppressClick && e.detail) e.stopPropagation();
      suppressClick = false;
    },
    { capture: true, signal: ctrl.signal },
  );
  const size = new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => arrange(person, false));
  });
  size.observe($(".tileStage"));
  arrange(-1, false);
  const durationControl = mountDuration(timer, on, setTime);
  const options = all(".duration button", sky),
    closing = $(".scheduled", sky),
    createTimed = $(".dialset .heroBtn", sky);

  function setTime(i) {
    which = i;
    timer.value = i;
    timer.setAttribute("aria-valuetext", times[i]);
    sky.dataset.time = i;
    durationControl.sync(i);
    options.forEach((el, n) => {
      if (el.getAttribute("aria-pressed") !== String(i === n))
        el.setAttribute("aria-pressed", i === n);
    });
    closing.textContent =
      i === 3
        ? "Stays open until you delete it. Guest access still expires."
        : "Closes " +
          full(Date.now() + [1, 3, 7][i] * day) +
          " if created now.";
    createTimed.querySelector("span").textContent =
      i === 3
        ? "Create a permanent room"
        : `Create a ${[24, 3, 7][i]}${i === 0 ? "-hour" : "-day"} room`;
  }
  setTime(which);
  function expand(i) {
    doors.forEach((d, n) => {
      const selected = i === n;
      d.classList.toggle("openNow", selected);
      $(".knob", d).setAttribute("aria-expanded", selected);
      $(".openRoom button", d).tabIndex = selected ? 0 : -1;
    });
  }
  expand(0);
  doors.forEach((d, i) => {
    on($(".knob", d), "keydown", (e) => {
      if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        const k =
          (4 + i + (["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1)) % 4;
        expand(k);
        $(".knob", doors[k]).focus();
      }
    });
  });
  const word = $(".bigWord");
  const letters = all("span", word);
  on(word, "pointermove", (e) => {
    if (!motion()) return;
    const rect = word.getBoundingClientRect();
    letters.forEach((s, i) => {
      const d = Math.abs(
        ((e.clientX - rect.x) / (rect.width * 0.87)) * 6 - i - 0.5,
      );
      s.style.setProperty("--stretch", 1 + Math.max(0, 1.65 - d) * 0.085);
    });
  });
  on(word, "pointerleave", () =>
    letters.forEach((s) => {
      s.style.removeProperty("--stretch");
    }),
  );
  on($(".hoppin"), "click", (event) => {
    const trigger = event.target.closest("[data-act]");
    if (!trigger) return;
    const [a, id] = trigger.dataset.act.split(":");
    switch (a) {
      case "faq": {
        const next = $(`#question-${id}`);
        const open = next.getAttribute("aria-expanded") !== "true";
        all(".ask").forEach((button) => {
          const active = open && button === next;
          button.setAttribute("aria-expanded", active);
          document.getElementById(button.getAttribute("aria-controls")).inert =
            !active;
        });
        break;
      }
      case "showPerson":
        if (person !== +id) arrange(+id);
        break;
      case "fullPic": {
        const selection = sharedShots.filter(
          (_, i) => person < 0 || i % 3 === person,
        );
        openAlbum(selection, selection.indexOf(sharedShots[id]));
        break;
      }
      case "setTime":
        durationControl.choose(+id);
        break;
      case "makeTimed":
        action("create", String(which));
        break;
      case "door":
        expand(+id);
        break;
      case "pack":
      case "print":
        letter.respond(a, id);
        break;
      case "see":
        orbit.respond(a, id);
        break;
      default:
        action(a, id);
    }
  });
  return () => {
    clearInterval(updateClock);
    durationControl.dispose();
    orbit.dispose();
    letter.dispose();
    reveal.disconnect();
    globe.disconnect();
    size.disconnect();
    cancelAnimationFrame(resizeFrame);
    ctrl.abort();
  };
}

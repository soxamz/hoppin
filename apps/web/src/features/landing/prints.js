import { $, all, motion } from "./dom";
import { carousel, notes, previewSrc } from "./media";
export function initArt(variant, box, openAlbum) {
  const viewer = $("#viewer"),
    sheet = $("#sheet");
  if (variant === "postcard" && !motion()) {
    $(".letter", box).classList.remove("closed");
    $(".mailArt", box).classList.remove("packed");
    $(".gestureNote em", box).textContent = "pull a print";
    $(".seal", box).setAttribute("aria-label", "Close the invitation");
  }
  const stage = variant === "postcard" ? box : $(".stage", box);
  const ctrl = new AbortController(),
    on = (el, key, fn, opts = {}) =>
      el.addEventListener(key, fn, { signal: ctrl.signal, ...opts });
  let paused = !motion(),
    birth = 0,
    visible = variant === "orbit",
    last = 0,
    raf = 0,
    time = 0,
    down = null,
    ignore = false,
    grab = null;
  let suspend = () => {},
    advance = (_direction) => {},
    render = (_dt, _now) => false,
    special = (_action, _index) => false,
    drag = (_event, _dx, _dy, _dt) => {},
    release = (_event) => {},
    resize = () => {},
    moved = false;
  const canPlay = () => !paused && !down && !box.classList.contains("watching");
  const mod = (x, n) => ((x % n) + n) % n,
    cycle = (x, n) => mod(x + n / 2, n) - n / 2;
  const open = (k) => {
    const photoSet = variant === "postcard" ? notes.map((n) => n[0]) : carousel;
    openAlbum(photoSet, photoSet.indexOf(k));
  };
  function wake() {
    if (!visible || document.hidden || sheet.open || viewer.open)
      return suspend();
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function loop(now) {
    raf = 0;
    if (
      !box.isConnected ||
      !visible ||
      document.hidden ||
      sheet.open ||
      viewer.open
    )
      return suspend();
    if (!birth) birth = now;
    const dt = Math.min(48, now - last);
    last = now;
    time = now - birth;
    if (render(dt, now)) wake();
  }

  if (variant === "orbit") {
    grab = $(".whirl");
    const leaves = all(".leaf", grab);
    const strip = new Image();
    strip.fetchPriority = "high";
    strip.src = "/landing/pics/sorbit.webp";
    grab.style.setProperty("--orbit-sheet", `url("${strip.src}")`);
    leaves.forEach((el, i) => {
      el.style.backgroundPosition = `${(i % 6) * 20}% ${(Math.floor(i / 6) * 100) / 3}%`;
    });
    strip
      .decode()
      .then(() => {
        if (!ctrl.signal.aborted) grab.classList.add("loaded");
      })
      .catch(() => {
        if (ctrl.signal.aborted) return;
        leaves.forEach((el, i) => {
          el.style.backgroundImage = `url("${previewSrc(carousel[i])}")`;
          el.style.backgroundPosition = "center";
          el.style.backgroundSize = "cover";
        });
        grab.classList.add("loaded");
      });
    let phase = 0.1,
      goal = phase,
      vel = 0,
      over = false,
      ww,
      hh,
      sz,
      count;
    let rotations = [],
      playing = false,
      lastDepth = -Infinity,
      elapsed = 0,
      center;
    const speed = 0.00031,
      tau = Math.PI * 2;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const jitter = leaves.map((_, i) => Math.sin(i * 18.22) * 8);
    function clearRotations() {
      rotations.forEach((anim) => {
        anim.cancel();
      });
      rotations = [];
      playing = false;
    }
    ctrl.signal.addEventListener("abort", clearRotations, { once: true });
    resize = () => {
      const oldCount = count;
      if (ww === grab.clientWidth && hh === grab.clientHeight) return;
      ww = grab.clientWidth;
      hh = grab.clientHeight;
      if (!ww || !hh) return;
      const compact = innerWidth < 740;
      count = compact ? 16 : 24;
      if (oldCount) phase = goal = (phase * count) / oldCount;
      const rx = compact ? innerWidth * 0.694 : ww * 0.42,
        ry = hh * (compact ? 0.352 : 0.39);
      sz = Math.min(
        ww * (compact ? 0.294 : 0.12),
        hh * (compact ? 0.175 : 0.239),
      );
      clearRotations();
      // Sample the original orbit once per layout. The browser interpolates the
      // same perspective, tilt and apparent depth on its own animation timeline.
      const path = Array.from({ length: 97 }, (_, n) => {
        const angle = (n * tau) / 96,
          x = Math.sin(angle),
          y = -Math.cos(angle);
        const z = 0.5 + 0.5 * Math.sin(3 * angle + 1.6),
          r = 0.975 + z * 0.05;
        return {
          prefix:
            "translate3d(" +
            (x * rx * r).toFixed(2) +
            "px," +
            (y * ry * r).toFixed(2) +
            "px,0) perspective(850px) rotateZ(",
          tilt: x * (9 - 48 * y),
          suffix:
            "deg) rotateY(" +
            (-32 * x).toFixed(2) +
            "deg) rotateX(" +
            (23 * y).toFixed(2) +
            "deg) scale(" +
            (0.75 + 0.22 * z).toFixed(4) +
            ")",
        };
      });
      leaves.forEach((el, i) => {
        el.hidden = i >= count;
        if (el.hidden) return;
        el.style.width = `${sz}px`;
        const height = sz * (i % 4 === 0 ? 0.94 : 0.77);
        el.style.height = `${height}px`;
        el.style.marginLeft = `${-sz / 2}px`;
        el.style.marginTop = `${-height / 2}px`;
        const frames = path.map(
          (f) => f.prefix + (f.tilt + jitter[i]).toFixed(2) + f.suffix,
        );
        const a = el.animate(
          { transform: frames },
          { duration: count / speed, iterations: Infinity, fill: "both" },
        );
        a.pause();
        rotations.push(a);
      });
      seek(phase);
      depth();
      wake();
    };
    function seek(value) {
      for (let i = 0; i < rotations.length; i++)
        rotations[i].currentTime = mod(i + value, count) / speed;
    }
    function depth() {
      for (let i = 0; i < count; i++) {
        const level = String(
          Math.round(10 + 10 * Math.sin(((i + phase) * tau * 3) / count + 1.6)),
        );
        if (leaves[i].style.zIndex !== level) leaves[i].style.zIndex = level;
      }
    }
    function freeze() {
      if (!playing) return;
      phase = goal = rotations[0].currentTime * speed;
      rotations.forEach((anim) => {
        anim.pause();
      });
      playing = false;
    }
    on(preference, "change", () => {
      paused = preference.matches;
      freeze();
      wake();
    });
    // Only deliberate pointer motion can stop the orbit. Moving pictures
    // passing under a parked cursor must not toggle their own hover state.
    on(grab, "pointermove", (e) => {
      if (down || e.pointerType !== "mouse") return;
      const aimed = !!e.target.closest(".leaf");
      if (aimed === over) return;
      over = aimed;
      if (over) freeze();
      wake();
    });
    on(grab, "pointerleave", () => {
      over = false;
      wake();
    });
    on(grab, "pointerdown", () => {
      freeze();
      center = grab.getBoundingClientRect().top + hh / 2;
    });
    advance = (n) => {
      freeze();
      goal += n;
      vel = 0;
      wake();
    };
    drag = (_e, dx, dy, dt) => {
      const s = down.y < center ? 1 : -1;
      const a = (dx * s + dy * (down.x > ww / 2 ? 1 : -1)) / sz;
      vel = vel * 0.55 + (0.45 * a) / dt;
      goal += a;
      wake();
    };
    release = () => {
      if (moved) over = false;
      if (moved && motion()) goal += Math.max(-4, Math.min(4, vel * 195));
      vel = 0;
      wake();
    };
    special = (a, i) => {
      if (a !== "see") return false;
      open(carousel[i]);
      return true;
    };
    render = (dt, now) => {
      if (!rotations.length) return false;
      const alive = canPlay() && !over;
      if (!paused && time < 840) {
        const remainder = (1 - time / 840) ** 4;
        elapsed = remainder;
        seek(phase - (0.58 * remainder * count) / tau);

        grab.style.transform = `scale(${1 + 0.19 * remainder})`;
        return true;
      }
      if (elapsed) {
        grab.style.transform = "";
        elapsed = 0;
        seek(phase);
      }
      if (!alive) freeze();
      if (!playing && Math.abs(goal - phase) > 0.0005) {
        phase +=
          (goal - phase) * (paused ? 1 : 1 - Math.exp(-dt / (down ? 32 : 135)));
        seek(phase);
        depth();
        return true;
      }
      if (alive && !playing) {
        rotations.forEach((a) => {
          a.play();
        });
        playing = true;
      }
      if (playing && now - lastDepth > 90) {
        phase = goal = rotations[0].currentTime * speed;
        depth();
        lastDepth = now;
      }
      return playing;
    };
    suspend = freeze;
  }
  if (variant === "postcard") {
    grab = $(".prints");
    const prints = all(".print", grab),
      letter = $(".letter", stage),
      art = $(".mailArt", stage),
      seal = $(".seal", stage),
      hint = $(".gestureNote em", stage),
      preference = matchMedia("(prefers-reduced-motion: reduce)");
    let active = 0,
      folded = letter.classList.contains("closed"),
      x = 0,
      y = 0;
    let alarm,
      settling,
      held = null,
      manualUntil = 0,
      turns = 0,
      flight,
      viewerAnchor;

    // A single pending step owns the loop. Manual input can cancel even the
    // interval between the simulated press and the moment the flap moves.
    function allowed() {
      return (
        visible &&
        !ctrl.signal.aborted &&
        !document.hidden &&
        box.isConnected &&
        !preference.matches &&
        held === null &&
        !down &&
        !sheet.open &&
        !viewer.open &&
        !stage.querySelector(":focus-visible")
      );
    }
    function stopLoop() {
      clearTimeout(alarm);
      alarm = undefined;
      seal.classList.remove("pressCue");
    }
    function later(fn, delay) {
      clearTimeout(alarm);
      alarm = setTimeout(() => {
        alarm = undefined;
        if (allowed()) fn();
        else stopLoop();
      }, delay);
    }
    function step() {
      if (!folded && turns < 2) {
        toss(1);
        turns++;
        later(step, 1040);
        return;
      }
      seal.classList.add("pressCue");
      later(() => {
        fold(true);
        turns = 0;
        later(step, folded ? 1060 : 1320);
      }, 155);
    }
    function resume() {
      if (!allowed()) return stopLoop();
      if (alarm === undefined)
        later(
          step,
          Math.max(folded ? 390 : 1130, manualUntil - performance.now()),
        );
    }
    function takeOver() {
      stopLoop();
      turns = 0;
      manualUntil = performance.now() + 3200;
    }
    suspend = stopLoop;
    render = () => {
      resume();
      return false;
    };
    on(preference, "change", resume);
    on(stage, "focusin", resume);
    on(stage, "focusout", wake);
    on(viewer, "close", () => {
      if (!viewerAnchor) return;
      // Escape can restore a keyboard focus ring to a pointer-opened photo.
      // Preserve focus for people who opened the viewer with the keyboard.
      if (viewerAnchor.pointer && document.activeElement === viewerAnchor.el)
        viewerAnchor.el.blur();
      viewerAnchor = null;
      takeOver();
      wake();
    });
    on(
      stage,
      "pointerdown",
      (e) => {
        if (!e.isPrimary || e.button !== 0) return;
        held = e.pointerId;
        takeOver();
      },
      { capture: true },
    );
    // Give the pointer time to reach a print before the next automatic toss.
    on(grab, "pointermove", (e) => {
      if (
        e.pointerType !== "mouse" ||
        down ||
        folded ||
        manualUntil - performance.now() > 2600
      )
        return;
      takeOver();
      wake();
    });
    const unhold = (e) => {
      if (e.pointerId !== held) return;
      held = null;
      takeOver();
      wake();
    };
    on(window, "pointerup", unhold);
    on(window, "pointercancel", unhold);
    on(window, "blur", () => {
      held = null;
      stopLoop();
    });
    on(window, "focus", wake);
    ctrl.signal.addEventListener(
      "abort",
      () => {
        stopLoop();
        clearTimeout(settling);
        flight?.cancel();
      },
      { once: true },
    );
    function position() {
      prints.forEach((el, i) => {
        let n = cycle(i - active, prints.length);
        if (prints.length === 4 && n === -2) n = -1.65;
        else if (prints.length === 4 && n !== 0) n = n < 0 ? -0.84 : 1.42;
        el.style.setProperty("--shift", n);
        el.style.setProperty("--deep", Math.abs(n));
        el.style.zIndex = 5 - Math.ceil(Math.abs(n));
        el.tabIndex = folded ? -1 : 0;
        el.setAttribute("aria-hidden", folded);
        el.classList.toggle("front", n === 0);
      });
    }
    position();
    function flutter(automatic) {
      if (!motion()) return;
      const spread = Math.min(1, art.clientWidth / 560);
      for (let i = 0; i < (automatic ? 8 : 14); i++) {
        const spark = document.createElement("i"),
          angle = i * 2.399,
          dy = -(90 + i * 14) * spread,
          dx = Math.sin(angle) * 200 * spread;
        spark.className = "confetti";
        spark.style.background = [
          "#ffca59",
          "#ff9170",
          "#9abfea",
          "#fffceb",
          "#3e61ff",
        ][i % 5];
        letter.appendChild(spark);
        spark
          .animate(
            [
              { transform: "translate(0,0) scale(.3)", opacity: 0 },
              { opacity: 1, offset: 0.1 },
              {
                transform: `translate(${dx * 0.74}px,${dy}px) rotate(${i * 52}deg)`,
                opacity: 1,
                offset: 0.56,
              },
              {
                transform: `translate(${dx}px,${dy + 94}px) rotate(${i * 73}deg) scale(.4)`,
                opacity: 0,
              },
            ],
            { duration: 550 + i * 20, easing: "cubic-bezier(.2,.55,.36,1)" },
          )
          .finished.finally(() => spark.remove())
          .catch(() => {});
      }
    }
    const fold = (automatic = false) => {
      flight?.cancel();
      letter.style.transform = "";
      if (folded) flutter(automatic);
      clearTimeout(settling);
      letter.classList.add("folding");
      settling = setTimeout(() => {
        letter.classList.remove("folding");
        seal.classList.remove("pressCue");
      }, 650);
      folded = !folded;
      letter.classList.toggle("closed", folded);
      art.classList.toggle("packed", folded);
      seal.ariaLabel = folded ? "Open the invitation" : "Close the invitation";
      seal.setAttribute("aria-expanded", String(!folded));
      hint.textContent = folded ? "break the seal" : "pull a print";
      position();
    };
    seal.setAttribute("aria-expanded", String(!folded));
    function toss(dir) {
      if (folded) return fold();
      flight?.cancel();
      const el = prints[active];
      const start = getComputedStyle(el).transform;
      active = mod(active + dir, prints.length);
      el.style.transition = "none";
      el.style.transform = "";
      position();
      const end = getComputedStyle(el).transform;
      if (motion()) {
        // Lift the outgoing print clear of the stack before slipping it behind.
        const distance = innerWidth < 740 ? 43 : 59;
        const lift = `translate(${-dir * distance}%,-19%) rotate(${6 - dir * 19}deg)`;
        flight = el.animate(
          [
            {
              transform: start,
              zIndex: 6,
              easing: "cubic-bezier(.21,.8,.35,1)",
            },
            { transform: lift, zIndex: 6, offset: 0.43 },
            {
              transform: lift,
              zIndex: 4,
              offset: 0.45,
              easing: "cubic-bezier(.31,0,.18,1)",
            },
            { transform: end, zIndex: 4 },
          ],
          { duration: 445 },
        );
      }
      el.style.transition = "";
    }
    advance = (dir) => {
      if (held !== null) return;
      takeOver();
      toss(dir);
      wake();
    };
    special = (a, id) => {
      if (a !== "pack" && a !== "print") return false;
      takeOver();
      if (a === "pack") fold();
      else if (!folded) {
        if (active === +id) {
          const el = prints[active];
          viewerAnchor = { el, pointer: !el.matches(":focus-visible") };
          open(notes[active][0]);
        } else {
          flight?.cancel();
          active = +id;
          position();
        }
      }
      wake();
      return true;
    };
    drag = (e) => {
      if (folded) return;
      flight?.cancel();
      const p = prints[active];
      p.style.transition = "none";
      x = e.clientX - down.x;
      y = e.clientY - down.y;
      p.style.transform = `translate(${x}px,${y}px) rotate(${6 + x * 0.07}deg)`;
    };
    release = (event) => {
      const p = prints[active];
      if (
        !folded &&
        moved &&
        event.type !== "pointercancel" &&
        Math.hypot(x, y) > 32
      ) {
        toss(x > 0 ? -1 : 1);
      } else {
        p.style.transition = "";
        p.style.transform = "";
      }
      x = y = 0;
    };
  }
  const listen = grab;
  on(listen, "pointerdown", (e) => {
    if (e.button !== 0) return;
    ignore = moved = false;
    down = {
      x: e.clientX,
      y: e.clientY,
      prevX: e.clientX,
      prevY: e.clientY,
      t: e.timeStamp,
      id: e.pointerId,
    };
  });
  on(listen, "pointermove", (e) => {
    if (!down || down.id !== e.pointerId) return;
    if (!moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5)
      return;
    if (!moved) {
      listen.setPointerCapture(e.pointerId);
      listen.classList.add("grabbing");
    }
    moved = true;
    drag(
      e,
      e.clientX - down.prevX,
      e.clientY - down.prevY,
      Math.max(8, e.timeStamp - down.t),
    );
    down.prevX = e.clientX;
    down.prevY = e.clientY;
    down.t = e.timeStamp;
  });
  const finish = (e) => {
    if (!down || e.pointerId !== down.id) return;
    ignore = moved;
    release(e);
    down = null;
    listen.classList.remove("grabbing");
    wake();
  };
  on(window, "pointerup", finish);
  on(window, "pointercancel", finish);
  on(
    listen,
    "click",
    (e) => {
      if (ignore && e.detail) {
        e.stopPropagation();
        ignore = false;
      }
    },
    { capture: true },
  );
  const respond = (a, id) => {
    if (a === "advance") advance(+id);
    else return special(a, id);
    return true;
  };
  on(document, "visibilitychange", wake);
  const io = new IntersectionObserver(
    ([e]) => {
      visible =
        e.isIntersecting &&
        e.intersectionRatio >= (variant === "orbit" ? 0.18 : 0.48);
      wake();
    },
    { threshold: [0, variant === "orbit" ? 0.18 : 0.48] },
  );
  io.observe(box);
  const ro = new ResizeObserver(resize);
  ro.observe(variant === "orbit" ? grab : stage);
  const mo = new MutationObserver(wake);
  for (const dialog of [sheet, viewer])
    mo.observe(dialog, { attributes: true, attributeFilter: ["open"] });
  resize();
  wake();
  return {
    respond,
    dispose: () => {
      ctrl.abort();
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
    },
  };
}

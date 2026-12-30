import { $ } from "./dom";
// Four points on the quadratic horizon. Drag tracks the finger exactly, only the release eases.
export function mountDuration(timer, on, select) {
  const sheet = $("#sheet"),
    viewer = $("#viewer");
  const rail = timer.parentElement,
    sky = rail.closest(".skyTime"),
    marker = rail.querySelector(".dayTraveler");
  const cta = sky.querySelector(".heroBtn"),
    preference = matchMedia("(prefers-reduced-motion: reduce)");
  let pos = +timer.value,
    from = pos,
    target = pos,
    startTime,
    frame = 0,
    direction = 1;
  let pointer = null,
    bounds,
    start,
    downX,
    moved,
    manual = false,
    visible = false,
    overAction = false,
    timeout;
  function place(value) {
    pos = value;
    const t = (value + 0.5) / 4;
    marker.style.transform = `translate3d(${100 * t}%,${43 - 128 * t * (1 - t)}px,0)`;
  }
  function animate(now) {
    const t = Math.min(1, Math.max(0, (now - startTime) / 390));
    place(from + (target - from) * (1 - (1 - t) ** 3));
    frame = t < 1 ? requestAnimationFrame(animate) : 0;
  }
  function sync(i) {
    if (pointer !== null || (target === i && frame && !preference.matches))
      return;
    cancelAnimationFrame(frame);
    frame = 0;
    target = i;
    if (!visible || preference.matches || Math.abs(pos - i) < 0.001)
      return place(i);
    from = pos;
    startTime = performance.now();
    frame = requestAnimationFrame(animate);
  }
  function schedule() {
    clearTimeout(timeout);
    if (
      !visible ||
      manual ||
      document.hidden ||
      preference.matches ||
      overAction ||
      sheet.open ||
      viewer.open
    )
      return;
    timeout = setTimeout(() => {
      const value = +timer.value;
      if (value === 0 || value === 3) direction = value === 0 ? 1 : -1;
      select(value + direction);
      schedule();
    }, 1000);
  }
  function lock() {
    manual = true;
    clearTimeout(timeout);
    sky.querySelector(".scheduled").setAttribute("aria-live", "polite");
  }
  function choose(value) {
    lock();
    select(value);
  }
  const toValue = (e) =>
    Math.min(
      3,
      Math.max(0, (4 * (e.clientX - bounds.left)) / bounds.width - 0.5),
    );
  function scrub(e) {
    if (!moved && Math.abs(e.clientX - downX) < 3) return;
    moved = true;
    const value = toValue(e);
    place(value);
    if (+timer.value !== Math.round(value)) select(Math.round(value));
  }
  function release(e) {
    if (pointer !== e.pointerId) return;
    if (e.type === "pointerup") {
      if (moved) scrub(e);
      else select(Math.round(toValue(e)));
    } else if (+timer.value !== start) select(start);
    pointer = null;
    rail.classList.remove("scrubbing");
    sync(+timer.value);
  }
  on(rail, "pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0 || pointer !== null) return;
    e.preventDefault();
    lock();
    cancelAnimationFrame(frame);
    frame = 0;
    pointer = e.pointerId;
    bounds = rail.getBoundingClientRect();
    start = +timer.value;
    moved = false;
    downX = e.clientX;
    rail.setPointerCapture(pointer);
    rail.classList.add("scrubbing", "pointerFocus");
    timer.focus({ preventScroll: true });
  });
  on(rail, "pointermove", (e) => {
    if (e.pointerId === pointer) scrub(e);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    on(rail, type, release);
  for (const type of ["keydown", "blur"])
    on(timer, type, () => rail.classList.remove("pointerFocus"));
  on(timer, "input", () => choose(+timer.value));
  on(timer, "focus", lock);
  on(cta, "focus", lock);
  on(cta, "pointerdown", lock);
  on(cta, "pointerenter", () => {
    overAction = true;
    schedule();
  });
  on(cta, "pointerleave", () => {
    overAction = false;
    schedule();
  });
  const io = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.45;
      sky.classList.toggle("inView", visible);
      if (!visible) {
        cancelAnimationFrame(frame);
        frame = 0;
        place(+timer.value);
      }
      schedule();
    },
    { threshold: 0.45 },
  );
  io.observe(sky);
  const mo = new MutationObserver(schedule);
  for (const el of [sheet, viewer])
    mo.observe(el, { attributes: true, attributeFilter: ["open"] });
  on(document, "visibilitychange", schedule);
  on(preference, "change", () => {
    sync(+timer.value);
    schedule();
  });
  place(pos);
  return {
    sync,
    choose,
    dispose() {
      mo.disconnect();
      io.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
    },
  };
}

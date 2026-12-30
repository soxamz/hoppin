export const $ = (selector, root = document) => root.querySelector(selector);
export const all = (selector, root = document) =>
  Array.from(root.querySelectorAll(selector));
export const motion = () =>
  !matchMedia("(prefers-reduced-motion: reduce)").matches;

export const saveData = () => {
  const browser =
    /** @type {Navigator & {connection?: {saveData?: boolean}}} */ (navigator);
  return browser.connection?.saveData === true;
};

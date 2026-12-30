import collection from "./collection.json";
import rooms from "./rooms.json";
export type Item = string | number;
export type Album = { items: Item[]; index: number };
export interface MediaFile {
  name: string;
  label: string;
  type: string;
  format: string;
  poster?: string;
  entries?: string[][];
}
export const keepsakes: Record<string, MediaFile> = collection.keepsakes;
export const { carousel, sharedShots, notes, walks } = collection;
export const times = ["24 hours", "3 days", "7 days", "Permanent"];
export const contributors = ["Mira", "Eli", "Ana"];
export { rooms };
export function previewSrc(id: Item, full = false) {
  const pic = keepsakes[id]?.poster ?? id;
  const small = !full && !keepsakes[pic];
  return `/landing/pics/${small ? "s" : ""}${pic}.webp`;
}
export function tripClass(id: Item) {
  const file = keepsakes[id];
  return file ? ` tripCard ${file.type} media-${id}` : "";
}
export function label(id: Item, i: number) {
  const file = keepsakes[id];
  return file
    ? `${file.type === "movie" ? "Play" : "Open"} ${file.label} · ${file.format}`
    : `Open photo ${i + 1}`;
}

import { z } from "zod";
import { type Item, keepsakes, rooms } from "../landing/media";

const roomSchema = z.object({
  code: z.string(),
  name: z.string().max(60),
  until: z.number().nullable(),
  created: z.number(),
  tone: z.number(),
  items: z.array(z.union([z.string(), z.number()])),
  cover: z.union([z.string(), z.number()]).nullable(),
});
export type Room = z.infer<typeof roomSchema>;
const recordSchema = z.object({
  rooms: z.array(roomSchema),
  pins: z.array(z.string()),
  stars: z.array(z.string()),
  events: z.array(
    z.object({
      code: z.string(),
      action: z.string(),
      at: z.number(),
      avatar: z.number().optional(),
    }),
  ),
  list: z.boolean(),
});
export type Library = z.infer<typeof recordSchema>;
const samples = [
  {
    cover: "x91",
    tone: 0,
    days: 0,
    extras: ["guide", "sail", "split", "menu"],
    update: "Mira added a travel guide",
    avatar: 24,
  },
  {
    cover: 3,
    tone: 1,
    days: 5,
    extras: ["peaks", "packlist", "diary"],
    update: "Eli shared a trail film",
    avatar: 25,
  },
  {
    cover: "x93",
    tone: 2,
    days: 0,
    extras: ["ceremony", "contact"],
    update: "Ana added wedding photos",
    avatar: 26,
  },
  {
    cover: "x65",
    tone: 3,
    days: 2,
    extras: ["dusk", "preset"],
    update: "Eli added 3 photos",
    avatar: 25,
  },
  {
    cover: 17,
    tone: 4,
    days: 0,
    extras: ["palette", "bloom", "paper"],
    update: "Mira shared a palette",
    avatar: 24,
  },
  {
    cover: "x97",
    tone: 5,
    days: 7,
    extras: ["reef", "stickers"],
    update: "Ana shared a surf film",
    avatar: 26,
  },
  {
    cover: "x75",
    tone: 6,
    days: 0,
    extras: ["kyoto"],
    update: "Eli added a city guide",
    avatar: 25,
  },
];
export function seed(): Library {
  const now = Date.now();
  const items = rooms.map((room, i) => {
    const sample = samples[i];
    const photos = room.photos.map(
      (photo) =>
        Object.keys(keepsakes).find((key) => keepsakes[key].poster === photo) ??
        photo,
    );
    return {
      name: room.name,
      code: room.code,
      cover: sample.cover,
      tone: sample.tone,
      created: now - (i + 1) * 86400000,
      until: sample.days ? now + sample.days * 86400000 : null,
      items: [
        sample.cover,
        ...sample.extras,
        ...photos.filter((item) => item !== sample.cover),
      ],
    };
  });
  return {
    rooms: items,
    pins: ["sea729", "neon55", "hike56"],
    stars: [],
    list: false,
    events: items.map((room, i) => ({
      code: room.code,
      action: samples[i].update,
      at: now - [4, 22, 68, 211, 700, 1570, 2500][i] * 60000,
      avatar: samples[i].avatar,
    })),
  };
}
export function restore(raw: string | null) {
  if (!raw) return null;
  try {
    return recordSchema.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}
export function stamp(time: number, now: number) {
  const difference = Math.abs(time - now);
  if (difference < 60000) return time > now ? "under a minute" : "just now";
  const mins =
    time > now ? Math.ceil(difference / 60000) : Math.floor(difference / 60000);

  if (mins < 60) return `${mins}m`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h`;
  return `${Math.floor(mins / 1440)}d`;
}
export function fileType(id: Item) {
  const type = keepsakes[id]?.type;
  if (!type) return "Photos";
  if (type === "movie") return "Videos";
  if (type === "book") return "PDFs";
  return "Files";
}
export function fileName(room: Room, id: Item) {
  return keepsakes[id]?.name ?? `${room.name} · ${room.items.indexOf(id) + 1}`;
}
export function toggle<T>(values: T[], key: T) {
  return values.includes(key)
    ? values.filter((value) => value !== key)
    : [key, ...values];
}
export function changed(
  state: Library,
  room: Room,
  action: string,
  patch: Partial<Library>,
) {
  return {
    ...state,
    ...patch,
    events: [
      { code: room.code, action, at: Date.now() },
      ...state.events,
    ].slice(0, 100),
  };
}

import { z } from "zod";

export const covers = [
  { id: "x91", title: "Amalfi" },
  { id: "x75", title: "Tokyo" },
  { id: 3, title: "Alps" },
  { id: "x97", title: "Surf" },
  { id: "x93", title: "Sunset" },
] as const;
export const periods = ["24 hours", "3 days", "7 days", "Permanent"];
export const codeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]{8}$/);
const alias = z.string().trim().min(1).max(48);
const pin = z.string().regex(/^([0-9]{4,8})?$/);
const code = codeSchema;
export const command = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    name: z.string().trim().min(1).max(60),
    cover: z
      .int()
      .min(0)
      .max(covers.length - 1),
    duration: z.int().min(0).max(3),
    pin,
  }),
  z.object({ action: z.literal("join"), code, name: alias, pin }),
  z.object({ action: z.literal("pin"), code, pinned: z.boolean() }),
  z.object({
    action: z.literal("access"),
    code,
    member: z.uuid(),
    role: z.enum(["viewer", "contributor", "revoked"]),
  }),
  z.object({ action: z.literal("keep"), code }),
  z.object({ action: z.literal("retention"), allow: z.boolean(), code }),
  z.object({ action: z.literal("close"), code }),
  z.object({ action: z.literal("leave"), code }),
]);
export type Command = z.infer<typeof command>;
export type Room = {
  code: string;
  name: string;
  cover: number;
  expires: string | null;
  owner: boolean;
  role: string;
  allowRetention: boolean;
  pinned: boolean;
  locked: boolean;
  count: number;
  requests: number;
  created: string;
};
export type Member = {
  id: string;
  name: string;
  role: string;
  allowRetention: boolean;
  access: string;
  created: string;
};
export type Change = {
  id: string;
  code: string;
  message: string;
  created: string;
};
export type Library = { rooms: Room[]; events: Change[]; pending: string[] };
export type Detail =
  | { state: "active"; room: Room; members: Member[]; events: Change[] }
  | { state: "pending" | "unknown" | "revoked" };
export function invitationCode(value: string) {
  let input = value.trim();
  try {
    const url = new URL(input);
    if (
      url.origin !== location.origin ||
      !["/room", "/join"].includes(url.pathname)
    )
      return "";
    input = url.searchParams.get("code") ?? "";
  } catch {}
  return codeSchema.safeParse(input).data ?? "";
}

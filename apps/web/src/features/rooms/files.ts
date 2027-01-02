import { z } from "zod";
import { codeSchema as code } from "./model";

export const formats: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
  webm: "video/webm",
  pdf: "application/pdf",
  txt: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
};
export const fileLimit = 32 * 1024 * 1024;
export const capacity = 512 * 1024 * 1024;
export function fileMime(name: string) {
  const ext = name.split(".").pop()?.toLowerCase();
  return ext && name.includes(".") && Object.hasOwn(formats, ext)
    ? formats[ext]
    : null;
}
export const mediaCommand = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("reserve"),
    code,
    name: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .refine(
        (n) =>
          !/[\\/]/.test(n) && !Array.from(n).some((c) => c.charCodeAt(0) < 32),
      ),
    size: z.int().positive().max(fileLimit),
  }),
  z.object({
    action: z.enum(["finish", "cancel", "remove", "review"]),
    code,
    id: z.uuid(),
  }),
]);
export type MediaCommand = z.infer<typeof mediaCommand>;
export type Asset = {
  id: string;
  name: string;
  size: number;
  mime: string;
  by: string;
  mine: boolean;
  created: string;
  status: string;
  reviewed: boolean;
  match: string | null;
  reason: string | null;
  thumbnail: boolean;
};
export type Collection = { files: Asset[]; used: number };
export function formatSize(bytes: number) {
  return bytes < 1024
    ? `${bytes} B`
    : bytes < 1048576
      ? `${Math.ceil(bytes / 1024)} KB`
      : `${(bytes / 1048576).toFixed(1)} MB`;
}

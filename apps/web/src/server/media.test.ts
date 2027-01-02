import { expect, test } from "vitest";
import { fileLimit, fileMime, mediaCommand } from "../features/rooms/files";
import { matchesType } from "./file-signature";

test("reservations reject unsafe names and invalid sizes", () => {
  const input = {
    action: "reserve",
    code: "12345678",
    name: "food.JPG",
    size: fileLimit,
  };
  expect(fileMime(input.name)).toBe("image/jpeg");
  expect(mediaCommand.safeParse(input).success).toBe(true);
  for (const name of ["../test.png", "file\r.txt", "", "a".repeat(161)])
    expect(mediaCommand.safeParse({ ...input, name }).success).toBe(false);
  for (const size of [0, -1, 10.5, fileLimit + 1])
    expect(mediaCommand.safeParse({ ...input, size }).success).toBe(false);
  expect(fileMime("toString")).toBeNull();
  expect(fileMime("file.html")).toBeNull();
});
test("extension alone does not determine content", () => {
  const txt = Buffer.from("Hello there.");
  for (const name of ["png", "jpg", "webp", "pdf", "mp4", "webm"])
    expect(matchesType(fileMime(`a.${name}`) ?? "text/plain", txt)).toBe(false);
  expect(matchesType("text/plain", txt)).toBe(true);
  expect(matchesType("text/plain", Buffer.from([255]))).toBe(false);
  expect(matchesType("text/plain", Buffer.from([0]))).toBe(false);
  expect(matchesType("application/pdf", Buffer.from("%PDF-1.7"))).toBe(true);
  expect(matchesType("video/mp4", Buffer.from("0000ftypisom"))).toBe(true);
});

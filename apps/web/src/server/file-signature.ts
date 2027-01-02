export function matchesType(mime: string, bytes: Uint8Array) {
  const head = Buffer.from(bytes);
  const sig = head.toString("hex", 0, 12);
  if (mime === "image/png")
    return (
      sig.startsWith("89504e470d0a1a0a") &&
      head.toString("ascii", 12, 16) === "IHDR"
    );
  if (mime === "image/jpeg") return sig.startsWith("ffd8ff");
  if (mime === "image/webp")
    return (
      head.toString("ascii", 0, 4) === "RIFF" &&
      head.toString("ascii", 8, 15).startsWith("WEBPVP8")
    );
  if (mime === "application/pdf")
    return head.toString("ascii", 0, 5) === "%PDF-";
  if (mime === "video/mp4")
    return (
      head.toString("ascii", 4, 8) === "ftyp" &&
      /^(isom|iso[2-9]|mp4[12]|avc1|M4V |dash)/.test(
        head.toString("ascii", 8, 12),
      )
    );
  if (mime === "video/webm")
    return sig.startsWith("1a45dfa3") && head.subarray(0, 512).includes("webm");
  if (!mime.startsWith("text/") || head.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Image from "next/image";
import { type Item, keepsakes, previewSrc } from "./media";
export function Picture({
  id,
  large = false,
  className = "",
  alt = "",
}: {
  id: Item;
  large?: boolean;
  className?: string;
  alt?: string;
}) {
  return (
    <Image
      data-pic={id}
      src={previewSrc(id, large)}
      width={600}
      height={480}
      className={className}
      alt={alt}
      draggable={false}
      unoptimized
    />
  );
}
export function Badge({ id }: { id: Item }) {
  const file = keepsakes[id];
  if (!file) return null;
  return file.type === "movie" ? (
    <div aria-hidden="true" className="clipMark">
      <i />
      <b>0:10</b>
    </div>
  ) : (
    <div aria-hidden="true" className="fileMark">
      {file.format}
    </div>
  );
}
export function Mark() {
  return (
    <svg
      aria-hidden="true"
      width="38"
      height="36"
      viewBox="-1 0 50 40"
      fill="none"
    >
      <g stroke="currentColor" strokeWidth="3.5">
        {[8, 18, 28].map((x) => (
          <ellipse
            key={x}
            cx={x + 6}
            cy={20}
            rx={8.3}
            ry={16}
            transform={`rotate(28 ${x + 6} 20)`}
          />
        ))}
      </g>
    </svg>
  );
}
export function Arrow() {
  return <HugeiconsIcon icon={ArrowUpRight01Icon} size={18} />;
}
export function Create({ timed = false }: { timed?: boolean }) {
  return (
    <button
      type="button"
      data-act={timed ? "makeTimed" : "create"}
      className="btn heroBtn"
    >
      <span>Create a room</span>
      <Arrow />
    </button>
  );
}

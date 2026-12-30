import { preload } from "react-dom";
import { Landing } from "@/features/landing/landing";
import { Duration } from "@/features/landing/scenery";
import {
  Closing,
  Explore,
  Gallery,
  Hero,
  Invitation,
} from "@/features/landing/sections";
import "@/features/landing/base.css";
import "@/features/landing/art.css";
import "@/features/landing/viewer.css";
import "@/features/landing/shell.css";

export default function Home() {
  preload("/landing/pics/sorbit.webp", { as: "image", fetchPriority: "high" });
  return (
    <Landing>
      <Hero />
      <Invitation />
      <Gallery />
      <Duration />
      <Explore />
      <Closing />
    </Landing>
  );
}

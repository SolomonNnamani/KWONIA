import Play from "./Play";
import { Metadata } from "next"


export const metadata: Metadata = {
  title: "Play — KAOWN",
  description: "Choose your format, pick your stakes, and find a match.",
}

export default function HomePage() {
  return (
    <div className="mb-180">
      <Play />
    </div>
  );
}

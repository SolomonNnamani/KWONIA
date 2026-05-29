import Home from "./Home";
import { Metadata } from "next"


export const metadata: Metadata = {
  title: "Forgot Password — KAOWN",
  description: "Reset your KAOWN password. Enter your email and we'll send you a reset link.",
}

export default function HomePage() {
  return (
    <div>
      <Home />
    </div>
  );
}

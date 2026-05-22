import ForgotPassword from "./ForgotPassword";
import { Metadata } from "next"
export const metadata: Metadata = {
  title: "Forgot Password — KAOWN",
  description: "Reset your KAOWN password. Enter your email and we'll send you a reset link.",
}

export default function ForgotPasswordPage() {
  return (
    <div>
      <ForgotPassword />
    </div>
  );
}

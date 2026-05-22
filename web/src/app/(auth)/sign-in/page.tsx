import SignIn from "./Sign-in";
import { Metadata } from "next"
export const metadata: Metadata = {
  title: "Sign In — KAOWN",
  description: "Welcome back. Sign in to your KAOWN account and get back to winning.",
}

export default function SignInPage() {
  return (
    <div className="">
      <SignIn />
    </div>
  );
}

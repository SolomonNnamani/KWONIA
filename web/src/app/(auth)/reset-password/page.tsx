import ResetPassword from "./ResetPassword";
import {Suspense} from 'react'


import { Metadata } from "next"
export const metadata: Metadata = {
  title: "Reset Password — KAOWN",
  description: "Create a new password for your KAOWN account and get back to the game.",
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPassword />
    </Suspense>
  );
}

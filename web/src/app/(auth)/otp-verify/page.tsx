import { Suspense } from "react";
import OTPVerify from "./OtpVerify";

import { Metadata } from "next"
export const metadata: Metadata = {
  title: "Verify Email — KAOWN",
  description: "Enter the 6-digit code sent to your email to verify your KAOWN account.",
}

export default function OtpPage() {
  return (
   <Suspense>
      <OTPVerify />
    </Suspense>
  );
}

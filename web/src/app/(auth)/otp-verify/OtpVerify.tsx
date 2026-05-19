"use client";

import { useState, useRef } from "react";
import { toast } from "sonner";
import Logo from "@/components/Logo";
import axios from "axios";
import AuthWallpaper from "@/components/AuthWallpaper";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useRouter } from "next/navigation";

export default function OTPVerify() {
  const [otp, setOtp] = useState<string[]>(["", "", "", "", "", ""])
  const [loading, setLoading] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([])
  const router = useRouter();

  const handleChange = (value: string, index: number) => {
    if (!/^\d*$/.test(value)) return // numbers only

    const newOtp = [...otp]
    newOtp[index] = value.slice(-1) // only last character
    setOtp(newOtp)

    // auto move to next input
    if (value && index < 5) {
      inputs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    // move back on backspace
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputs.current[index - 1]?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData("text").slice(0, 6).split("")
    if (pasted.some(char => !/^\d$/.test(char))) return // numbers only
    const newOtp = [...otp]
    pasted.forEach((char, i) => { newOtp[i] = char })
    setOtp(newOtp)
    inputs.current[Math.min(pasted.length, 5)]?.focus()
  }

  const onSubmit = async () => {
    const code = otp.join("")
    if (code.length < 6) {
      toast.error("Enter the complete 6-digit code")
      return
    }

    setLoading(true)
    try {
      await axios.post("/api/auth/verify-otp", { otp: code })
      toast.success("Email verified! Welcome to KAOWN 🎉")
      router.push("/onboarding")
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const message = error.response?.data?.message || "Invalid code"
        toast.error(message)
      } else {
        toast.error("Something went wrong")
      }
    } finally {
      setLoading(false)
    }
  }

  const onResend = async () => {
    try {
      await axios.post("/api/auth/resend-otp")
      toast.success("Code resent! Check your inbox 📬")
    } catch {
      toast.error("Could not resend code")
    }
  }

  return (
    <div className="flex flex-col lg:flex-row h-screen bg-white dark:bg-[#0B1120]">
      <LoadingSpinner loading={loading} />

      {/* Desktop wallpaper */}
      <div className="hidden lg:block lg:w-1/2">
        <AuthWallpaper
          caption="VERIFY YOUR EMAIL"
          subText="One last step. Enter the code we sent to your email and you're in."
        />
      </div>

      {/* Form side */}
      <div className="flex flex-col overflow-y-auto lg:w-1/2 px-6 py-10 lg:px-16">

        {/* Logo — mobile only */}
        <div className="flex justify-center mb-6 lg:hidden">
          <Logo className="text-xl" />
        </div>

        <h1 className="text-xl font-bold text-center mb-2 dark:text-white">
          Verify Your Email
        </h1>

        <p className="text-center text-sm text-gray-400 tracking-wide mb-8">
          We sent a 6-digit code to your email. Enter it below.
        </p>

        {/* OTP inputs */}
        <div className="flex justify-center gap-3 mb-8" onPaste={handlePaste}>
          {otp.map((digit, index) => (
            <input
              key={index}
              ref={(el) => { inputs.current[index] = el }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(e.target.value, index)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={`w-12 h-14 text-center text-xl font-bold border-2 rounded-xl outline-none transition-colors dark:bg-transparent dark:text-white
                ${digit ? "border-purple-600" : "border-gray-300 dark:border-gray-700"}
                focus:border-purple-500`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={onSubmit}
          disabled={loading}
          className="w-full kaown-gradient disabled:opacity-50 text-white font-bold tracking-widest py-4 rounded-xl transition-colors"
        >
          VERIFY
        </button>

        {/* Resend */}
        <p className="text-center text-sm text-gray-500 mt-6">
          Didn't get the code?{" "}
          <button
            type="button"
            onClick={onResend}
            className="text-purple-600 font-medium hover:underline"
          >
            Resend
          </button>
        </p>

      </div>
    </div>
  );
}
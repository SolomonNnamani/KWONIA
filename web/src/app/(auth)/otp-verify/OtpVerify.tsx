"use client";

import { useState, useRef, useEffect } from "react";
import { toast } from "sonner";
import Logo from "@/components/Logo";
import axios from "axios";
import AuthWallpaper from "@/components/AuthWallpaper";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
import { useUserStore } from "@/store/useUserStore";
import api from "@/lib/axios"

export default function OTPVerify() {
  const [otp, setOtp] = useState<string[]>(["", "", "", "", "", ""])
  const [loading, setLoading] = useState(false);
  const searchParams = useSearchParams();
  const setUser = useUserStore((state) => state.setUser); //  grab setUser
  
  const inputs = useRef<(HTMLInputElement | null)[]>([])
  const router = useRouter();
  const email = searchParams.get("email") || ""
  const [cooldown, setCooldown] = useState(0);
  const hasSentOTP = useRef(false)

  //Send OTP immediately page loads
 useEffect(() => {
  if (email && !hasSentOTP.current) {
    hasSentOTP.current = true
    api.post(`/api/auth/send-otp`, { email })
    .catch((error) => {
      if(axios.isAxiosError(error) && error.response?.status === 429){
        toast.error("Too many attempts. Please wait 10 minutes.")
      }
    })
  }
}, [email])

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
    const response = await api.post(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/verify-otp`, { otp: code, email })

    // 3. backend now logs the user in on successful verify — fill the store right away
    setUser(response.data.data)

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
    if (cooldown > 0) return
    try {
    await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/resend-otp`, { email })
    toast.success("Code resent! Check your inbox 📬")
    setCooldown(60)

    const interval = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(interval)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    } catch {
      toast.error("Could not resend code")
    }
  }

  return (
    <div className="flex flex-col lg:flex-row h-screen ">
      <LoadingSpinner loading={loading} />

      {/* Desktop wallpaper */}
      <div className="hidden lg:block lg:w-1/2">
        <AuthWallpaper
          caption="VERIFY YOUR EMAIL"
          subText="One last step. Enter the code we sent to your email and you're in."
        />
      </div>

      {/* Form side */}
      <div className="flex flex-col justify-center h-full overflow-y-auto lg:w-1/2 px-6 py-10 lg:px-16">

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
        <div className="flex justify-center gap-3 mb-8 mx-5 " onPaste={handlePaste}>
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
              className={`w-10 h-10 lg:w-12 lg:h-14  text-center text-xl font-bold border-2 rounded-xl outline-none transition-colors dark:bg-transparent dark:text-white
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
            disabled={cooldown > 0}
            className="text-purple-600 font-medium hover:underline disabled:opacity-50 disabled:no-underline"
          >
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend"}
          </button>
        </p>

      </div>
    </div>
  );
}
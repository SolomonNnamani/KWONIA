"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";
import FormInput from "@/components/Inputs";
import Logo from "@/components/Logo";
import Link from "next/link";
import axios from "axios";
import api from "@/lib/axios"
import AuthWallpaper from "@/components/AuthWallpaper";
import LoadingSpinner from "@/components/LoadingSpinner";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
});

type FormData = z.infer<typeof schema>;

export default function ForgotPassword() {
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });
  const [submitted, setSubmitted] = useState(false)
const [cooldown, setCooldown] = useState(0)

 const onSubmit = async (data: FormData) => {
  setLoading(true)
  try {
    await api.post("/api/auth/forgot-password", {
      email: data.email,
    })
    toast.success("If that email is registered with us, you'll get a reset link shortly. Check your inbox.")
    setSubmitted(true)
    setCooldown(60)

    const interval = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(interval)
          setSubmitted(false)
          return 0
        }
        return prev - 1
      })
    }, 1000)

  } catch (error) {
    if (axios.isAxiosError(error)) {
      const message = error.response?.data?.message || "Something went wrong"
      toast.error(message)
    } else {
      toast.error("Something went wrong")
    }
  } finally {
    setLoading(false)
  }
}

  return (
    <div className="flex flex-col lg:flex-row h-screen ">
      <LoadingSpinner loading={loading} />

      {/* Desktop wallpaper */}
      <div className="hidden lg:block lg:w-1/2">
        <AuthWallpaper
          caption="FORGOT YOUR PASSWORD?"
          subText="No worries. It happens to the best of us. Enter your email and we'll sort you out."
        />
      </div>

      {/* Form side */}
      <div className="flex flex-col justify-center h-full overflow-y-auto lg:w-1/2 px-6 py-10 lg:px-16">

        {/* Logo — mobile only */}
        <div className="flex justify-center mb-6 lg:hidden">
          <Logo className="text-xl" />
        </div>

        <h1 className="text-xl font-bold text-center mb-2 dark:text-white">
          Forgot Password
        </h1>

        <p className="text-center text-sm text-gray-400 tracking-wide mb-8">
          Enter your email and we'll send you a reset link.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FormInput
            label="EMAIL"
            type="email"
            placeholder="youremail@example.com"
            registration={register("email")}
            error={errors.email?.message}
          />

         <button
  type="submit"
  disabled={loading || submitted}
  className="w-full kaown-gradient disabled:opacity-50 text-white font-bold tracking-widest py-4 rounded-xl transition-colors mt-2"
>
  {cooldown > 0 ? `Try again in ${cooldown}s` : "SEND RESET LINK"}
</button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-6">
          Remembered it?{" "}
          <Link href="/sign-in" className="text-purple-600 font-medium">
            Back to sign in
          </Link>
        </p>

      </div>
    </div>
  );
}
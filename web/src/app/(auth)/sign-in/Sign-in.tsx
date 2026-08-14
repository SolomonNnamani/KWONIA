"use client";
import { useState,useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";
import FormInput from "@/components/Inputs";
import Logo from "@/components/Logo";
import Link from "next/link";
import axios from "axios";
import AuthWallpaper from "@/components/AuthWallpaper";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useRouter,useSearchParams } from "next/navigation";
import api from '@/lib/axios'
import { useUserStore } from "@/store/useUserStore";


const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

type FormData = z.infer<typeof schema>;

export default function SignIn() {
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });
  const router = useRouter();
  const searchParams = useSearchParams()
  const setUser = useUserStore((state) => state.setUser);
  
  

  useEffect(() => {
  const error = searchParams.get("error")
  if (error === "email_exists") {
    toast.error("This email is registered with a password. Sign in with your password or reset it.")
  }
  if (error === "google_failed") {
    toast.error("Google sign in failed. Please try again.")
  }
}, [])

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const response = await api.post( `/api/auth/sign-in`, {
        email: data.email,
        password: data.password,
      });
      const user = response.data.data

       // 3. fill the store immediately — no need to wait for AuthInitializer's /me
      // call on next page load, since we already have the data right here
      setUser(user);
      
        if (!user.isVerified) {
      router.push(`/otp-verify?email=${encodeURIComponent(data.email)}`)
    } else if (!user.onboardingCompleted) {
      router.push("/onboarding")
    } else {
      router.push("/home")
    }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const message = error.response?.data?.message || "Something went wrong";
        toast.error(message);
      } else {
        toast.error("Something went wrong");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-screen ">
      <LoadingSpinner loading={loading} />

      {/* Desktop wallpaper */}
      <div className="hidden lg:block lg:w-1/2">
        <AuthWallpaper
          caption="WELCOME BACK"
          subText="Your next win is one game away. Jump back in and show them what you know."
        />
      </div>

      {/* Form side */}
      <div className="flex flex-col overflow-y-auto lg:w-1/2 px-6 py-10 lg:px-16">
        {/* Logo — mobile only */}
        <div className="flex justify-center mb-6 lg:hidden">
          <Logo className="text-xl" />
        </div>

        <h1 className="text-xl font-bold text-center mb-2 dark:text-white">
          Welcome Back
        </h1>

        <p className="text-center text-sm text-gray-400 tracking-wide mb-8">
          Good to see you again. Let's get you in.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FormInput
            label="EMAIL"
            type="email"
            placeholder="youremail@example.com"
            registration={register("email")}
            error={errors.email?.message}
          />

          <FormInput
            label="PASSWORD"
            type="password"
            placeholder="********"
            registration={register("password")}
            error={errors.password?.message}
          />

          {/* Forgot password */}
          <div className="flex justify-end -mt-2">
            <Link
              href="/forgot-password"
              className="text-xs text-purple-600 hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full kaown-gradient disabled:opacity-50 text-white font-bold tracking-widest py-4 rounded-xl transition-colors mt-2"
          >
            CONTINUE
          </button>
        </form>

        <div className="flex items-center gap-3 my-5">
          <hr className="flex-1 border-gray-200" />
          <p className="text-sm text-gray-400">OR</p>
          <hr className="flex-1 border-gray-200" />
        </div>

        <button
          type="button"
          onClick={() => window.location.href = `${process.env.NEXT_PUBLIC_API_URL}/api/auth/google`}
          className="w-full flex items-center justify-center gap-3 border border-gray-200 dark:border-gray-700 rounded-xl py-4 text-sm font-semibold tracking-widest text-gray-600 dark:text-gray-400 hover:border-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
        >
          <img
            width="20"
            height="20"
            src="https://img.icons8.com/color/48/google-logo.png"
            alt="google"
          />
          CONTINUE WITH GOOGLE
        </button>

        <p className="text-center text-sm text-gray-500 mt-6">
          Don't have an account?{" "}
          <Link href="/sign-up" className="text-purple-600 font-medium">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}

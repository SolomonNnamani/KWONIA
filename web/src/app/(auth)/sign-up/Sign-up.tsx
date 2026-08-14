"use client";

import { useState,useEffect} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";
import { Controller } from "react-hook-form";
import FormInput from "@/components/Inputs";
import Logo from "@/components/Logo";
import Link from "next/link";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import axios from "axios";
import api from '@/lib/axios'
import AuthWallpaper from "@/components/AuthWallpaper";
import { MdLock } from "react-icons/md";
import LoadingSpinner from "@/components/LoadingSpinner"

export const schema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(50, "Name is too long")
      .regex(/^[A-Za-z]+(?: [A-Za-z]+)+$/, "Enter a valid full name"),
    username: z
      .string()
      .trim()
      .min(3, "Username must be at least 3 characters")
      .max(20, "Username is too long")
      .regex(
        /^[a-zA-Z0-9_]+$/,
        "Username can only contain letters, numbers and underscores",
      ),
    email: z.string().trim().email("Enter a valid email address").toLowerCase(),
    phone: z.string().optional(),
    referralCode: z.string().optional(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Password must contain at least 1 uppercase letter")
      .regex(/[a-z]/, "Password must contain at least 1 lowercase letter")
      .regex(/[0-9]/, "Password must contain at least 1 number")
      .regex(
        /[^A-Za-z0-9]/,
        "Password must contain at least 1 special character",
      ),
    confirmPassword: z.string(),
    agreedToTerms: z
      .boolean()
      .refine((val) => val === true, "You must accept the terms"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type FormData = z.infer<typeof schema>;

export default function SignUp() {
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });
  const router = useRouter();
  const searchParams = useSearchParams()

  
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
      await api.post(
        `/api/auth/sign-up`,
        {
          fullName: data.fullName,
          username: data.username,
          email: data.email,
          phone: data.phone,
          referralCode: data.referralCode,
          password: data.password,
        },
      );
toast.success("Account created! Check your email for your OTP.");
    router.push(`/otp-verify?email=${encodeURIComponent(data.email)}`);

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
      {/**Animation spinner */}
    <LoadingSpinner loading={loading} />

      {/**Flex 1 for desktop*/}
      <div className="hidden  lg:block lg:w-1/2">
        <AuthWallpaper />
      </div>

      {/**Flex 2*/}
      <div className="flex flex-col overflow-y-auto lg:w-1/2 px-6 py-10 lg:px-16">
        {/**Logo */}
        <div className="flex justify-center mb-6 lg:hidden">
          <Logo className="text-xl" />
        </div>

        <h1 className="text-xl font-bold text-center mb-2 dark:text-white">
          Create Account
        </h1>
        {/**Step indicator */}
        <div className="flex items-center gap-3 bg-purple-50 rounded-full px-4 py-2 w-fit mx-auto mb-3">
          <span className="text-purple-600 text-sm font-medium">
            Step 1 of 2
          </span>
          <div className="w-20 h-1.5 bg-purple-100 rounded-full overflow-hidden">
            <div className="w-1/2 h-full bg-purple-600 rounded-full" />
          </div>
        </div>

        <p className="text-center text-sm text-gray-400 tracking-wide mb-1 lg:mb-8">
          Show your worth. Earn from what you know.
        </p>
        <p className="text-center text-xs text-gray-400 flex items-center justify-center gap-1 lg:hidden mb-8">
          <MdLock size={12} /> Play with confidence · Paystack secured
        </p>

        {/**Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FormInput
            label="FULL NAME"
            placeholder="Lookman Solomon"
            registration={register("fullName")}
            error={errors.fullName?.message}
          />

          <FormInput
            label="USERNAME"
            placeholder="Choose a unique username"
            registration={register("username")}
            error={errors.username?.message}
          />

          <FormInput
            label="EMAIL"
            type="email"
            placeholder="youremail@example.com"
            registration={register("email")}
            error={errors.email?.message}
          />

          {/**Phone number */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold tracking-widest text-gray-500">
              PHONE NUMBER (OPTIONAL)
            </label>
            <Controller
              name="phone"
              control={control}
              render={({ field }) => (
                <PhoneInput
                  defaultCountry="NG"
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          </div>

          <FormInput
            label="INVITE CODE (OPTIONAL)"
            placeholder="Enter invitation code"
            registration={register("referralCode")}
            error={errors.referralCode?.message}
          />

          <FormInput
            label="PASSWORD"
            type="password"
            placeholder="********"
            registration={register("password")}
            error={errors.password?.message}
          />

          <FormInput
            label="CONFIRM PASSWORD"
            type="password"
            placeholder="********"
            registration={register("confirmPassword")}
            error={errors.confirmPassword?.message}
          />

          {/**Terms checkbox */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="terms"
                {...register("agreedToTerms")}
                className="w-4 h-4 accent-purple-600"
              />
              <label htmlFor="terms" className="text-sm text-gray-600">
                I agree to the{" "}
                <Link href="/terms" className="text-purple-600 underline">
                  Terms and Conditions
                </Link>
              </label>
            </div>
            {errors.agreedToTerms && (
              <span className="text-red-500 text-xs">
                {errors.agreedToTerms.message}
              </span>
            )}
          </div>

          {/**Submit btn */}
          <button
            type="submit"
            disabled={loading}
            className="w-full kaown-gradient hover:bg-purple-700 disabled:opacity-50 text-white font-bold tracking-widest py-4 rounded-xl transition-colors mt-2"
          >
            CONTINUE
          </button>
        </form>

        {/**OR divider */}
        <div className="flex items-center gap-3 my-5">
          <hr className="flex-1 border-gray-200" />
          <p className="text-sm text-gray-400 dark:text-gray-600">OR</p>
          <hr className="flex-1 border-gray-200" />
        </div>

        {/**Google */}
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
          SIGN UP WITH GOOGLE
        </button>

        {/**Sign-in */}
        <p className="text-center text-sm text-gray-500 mt-6">
          Already have an account?{" "}
          <Link href="/sign-in" className="text-purple-600 font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

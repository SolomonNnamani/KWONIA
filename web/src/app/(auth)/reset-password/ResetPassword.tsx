"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";
import FormInput from "@/components/Inputs";
import Logo from "@/components/Logo";
import axios from "axios";
import AuthWallpaper from "@/components/AuthWallpaper";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useRouter } from "next/navigation";

const schema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Must contain at least 1 uppercase letter")
      .regex(/[a-z]/, "Must contain at least 1 lowercase letter")
      .regex(/[0-9]/, "Must contain at least 1 number")
      .regex(/[^A-Za-z0-9]/, "Must contain at least 1 special character"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type FormData = z.infer<typeof schema>;

export default function ResetPassword() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      await axios.post("/api/auth/reset-password", {
        password: data.password,
        // token will come from URL params when backend is ready
      });
      toast.success("Password reset successful! 🎉");
      router.push("/sign-in");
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
    <div className="flex flex-col lg:flex-row h-screen bg-white dark:bg-[#0B1120]">
      <LoadingSpinner loading={loading} />

      {/* Desktop wallpaper */}
      <div className="hidden lg:block lg:w-1/2">
        <AuthWallpaper
          caption="RESET YOUR ACCESS"
          subText="Create a new password and get back to winning. Make it strong this time."
        />
      </div>

      {/* Form side */}
      <div className="flex flex-col justify-center  overflow-y-auto lg:w-1/2 px-6 py-10 lg:px-16">

        {/* Logo — mobile only */}
        <div className="flex justify-center mb-6 lg:hidden">
          <Logo className="text-xl" />
        </div>

        <h1 className="text-xl font-bold text-center mb-2 dark:text-white">
          Reset Password
        </h1>

        <p className="text-center text-sm text-gray-400 tracking-wide mb-8">
          Choose a new password for your account.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">

          <FormInput
            label="NEW PASSWORD"
            type="password"
            placeholder="********"
            registration={register("password")}
            error={errors.password?.message}
          />

          <FormInput
            label="CONFIRM NEW PASSWORD"
            type="password"
            placeholder="********"
            registration={register("confirmPassword")}
            error={errors.confirmPassword?.message}
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full kaown-gradient disabled:opacity-50 text-white font-bold tracking-widest py-4 rounded-xl transition-colors mt-2"
          >
            RESET PASSWORD
          </button>

        </form>

      </div>
    </div>
  );
}
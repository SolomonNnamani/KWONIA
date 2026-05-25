"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import api from "@/lib/axios"
import axios from "axios"
import FormInput from "@/components/Inputs"
import Logo from "@/components/Logo"
import LoadingSpinner from "@/components/LoadingSpinner"
import AuthWallpaper from "@/components/AuthWallpaper"

const schema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username is too long")
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers and underscores"),
})

type FormData = z.infer<typeof schema>

export default function ChooseUsername() {
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (data: FormData) => {
    setLoading(true)
    try {
      await api.post("/api/auth/set-username", {
        username: data.username,
      })
      toast.success("Username set!")
      router.push("/onboarding")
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
    <div className="flex flex-col lg:flex-row h-screen">
      <LoadingSpinner loading={loading} />

      {/* Desktop wallpaper */}
      <div className="hidden lg:block lg:w-1/2">
        <AuthWallpaper
          caption="CHOOSE YOUR HANDLE"
          subText="This is how other players will know you. Make it yours."
        />
      </div>

      {/* Form side */}
      <div className="flex flex-col justify-center h-full overflow-y-auto lg:w-1/2 px-6 py-10 lg:px-16">

        {/* Logo — mobile only */}
        <div className="flex justify-center mb-6 lg:hidden">
          <Logo className="text-xl" />
        </div>

        <h1 className="text-xl font-bold text-center mb-2 dark:text-white">
          Choose Your Username
        </h1>

        <p className="text-center text-sm text-gray-400 tracking-wide mb-8">
          This is how other players will know you. Make it yours.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FormInput
            label="USERNAME"
            placeholder="e.g. king_solomon"
            registration={register("username")}
            error={errors.username?.message}
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full kaown-gradient disabled:opacity-50 text-white font-bold tracking-widest py-4 rounded-xl transition-colors mt-2"
          >
            CONTINUE
          </button>
        </form>
      </div>
    </div>
  )
}
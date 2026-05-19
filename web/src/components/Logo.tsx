import { FaCrown } from "react-icons/fa";
import { useAppStore } from "@/store/appStore";

interface LogoProps {
  className?: string
  variant?: "colored" | "white"
}

export default function Logo({ className, variant = "colored" }: LogoProps) {
  const { logo } = useAppStore((state) => state.config)

  const imageUrl = variant === "white" ? logo.imageUrlWhite : logo.imageUrlColored
  const colorClass = variant === "white" ? "text-white" : "text-purple-700"

  return (
    <div className={`flex items-center font-bold text-2xl ${colorClass} ${className}`}>
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={logo.name}
          className="h-8 w-auto object-contain"
          onError={(e) => { e.currentTarget.style.display = "none" }}
        />
      ) : (
        <>
          <FaCrown />
          <span className="mt-1">{logo.name}</span>
        </>
      )}
    </div>
  )
}
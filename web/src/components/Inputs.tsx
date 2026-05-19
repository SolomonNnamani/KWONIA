import { useState } from "react";
import { UseFormRegisterReturn } from "react-hook-form";
import { FaEye, FaEyeSlash } from "react-icons/fa";

interface FormInputProps {
  label?: string;
  placeholder?: string;
  type?: string;
  registration: UseFormRegisterReturn;
  error?: string;
  icon?: React.ReactNode;
}

export default function FormInput({
  label, placeholder, type = "text", registration, error, icon,
}: FormInputProps) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === "password";
  const inputType = isPassword ? (showPassword ? "text" : "password") : type;

  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label className="text-xs font-semibold tracking-widest text-gray-500 dark:text-gray-400">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2">{icon}</span>
        )}
        <input
          type={inputType}
          placeholder={placeholder}
          {...registration}
          className={`w-full border rounded-lg px-4 py-3 text-sm outline-none transition-colors
  bg-white dark:bg-[#111827] text-gray-900 dark:text-white
  placeholder:text-gray-400 dark:placeholder:text-gray-600
  ${error ? "border-red-400" : "border-gray-300 dark:border-gray-700 focus:border-purple-500"}`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            {showPassword ? <FaEyeSlash size={16} /> : <FaEye size={16} />}
          </button>
        )}
      </div>
      {error && <span className="text-red-500 text-xs">{error}</span>}
    </div>
  );
}
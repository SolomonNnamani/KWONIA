import type { Metadata } from "next";

import "./globals.css";
import { Toaster } from "sonner"
import { Poppins, Epilogue, Work_Sans, Orbitron, Rajdhani } from "next/font/google"


export const metadata: Metadata = {
  title: "KAOWN — Show Your Worth",
  description: "The ultimate competitive trivia platform for Nigerians. Play, win, and withdraw real naira instantly.",
};

const poppins = Poppins({
  subsets: ["latin"],
  variable: "--font-poppins",
  weight: ["300", "400", "500", "600"]
})

const epilogue = Epilogue({
  subsets: ["latin"],
  variable: "--font-epilogue",
  weight: ["600", "700", "800"]
})

const workSans = Work_Sans({
  subsets: ["latin"],
  variable: "--font-work-sans",
  weight: ["500", "600", "700"]
})

const orbitron = Orbitron({
  subsets: ["latin"],
  variable: "--font-orbitron",
  weight: ["400","500", "600", "700","900"]
})
const rajdhani = Rajdhani({
  subsets: ["latin"],
  variable: "--font-rajdhani",
  weight: ["300","400","500", "600", "700"]
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${poppins.variable} ${epilogue.variable} ${workSans.variable} ${orbitron.variable} ${rajdhani.variable}`}>
      <body className=" overflow-hidden dark:bg-[#0B1120] dark:text-white ">{children}
       <Toaster
  position="top-center"
  richColors
  toastOptions={{
    className: "kaown-toast",
    style: {
      fontFamily: "DM Sans, sans-serif",
      borderRadius: "12px",
      fontWeight: "500",
    },
    classNames: {
      success: "border-l-4 border-green-500",
      error: "border-l-4 border-red-500",
      info: "border-l-4 border-purple-500",
    },
  }}
/>
      </body>
    </html>
  );
}

import { MdLock } from "react-icons/md"; 
import { BsLightningChargeFill } from "react-icons/bs"; 
import { GiTrophy } from "react-icons/gi";
import { useAppStore } from "@/store/appStore";
import Logo from "./Logo";

const iconMap = {
  lock: <MdLock size={16} />,
  lightning: <BsLightningChargeFill size={16} />,
  trophy: <GiTrophy size={16} />,
}

interface AuthWallpaperProps {
  caption?: string;
  subText?: string;
}

export default function AuthWallpaper({
  caption = "SHOW YOUR WORTH",
  subText = "Join thousands of Nigerians earning from what they know. The ultimate stage for intellectual dominance.",
}: AuthWallpaperProps) {
  const { wallpaper } = useAppStore((state) => state.config)

  return (
    <div className="kaown-gradient h-full text-white pb-5 px-7 pt-5 flex flex-col justify-between">
      
      {/* Logo top */}
      <Logo variant="white" />

      {/* Caption center */}
      <div className="flex flex-col gap-3">
        <h2 className="text-5xl font-bold leading-tight">{caption}</h2>
        <p className="text-sm text-white/70 max-w-sm">{subText}</p>
      </div>

      {/* Trust signals — footer, 3 columns */}
      <div className="  pt-6 grid grid-cols-3 gap-4">
        {wallpaper.trustSignals.map((signal) => (
          <div key={signal.id} className="flex flex-col items-center gap-2 text-center">
            <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center">
              {iconMap[signal.icon as keyof typeof iconMap]}
            </div>
            <p className="text-xs text-white/60 leading-tight">{signal.text}</p>
          </div>
        ))}
      </div>

    </div>
  );
}
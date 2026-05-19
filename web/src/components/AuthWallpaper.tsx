import { FaCrown } from "react-icons/fa";
import { MdLock } from "react-icons/md"; 
import { BsLightningChargeFill } from "react-icons/bs"; 
import { GiTrophy } from "react-icons/gi";
import { useAppStore } from "@/store/appStore";
import Logo from "./Logo";


const iconMap = {
  lock: <MdLock size={18} />,
  lightning: <BsLightningChargeFill size={18} />,
  trophy: <GiTrophy size={18} />,
}

interface AuthWallpaperProps {
  caption?: string;
  subText?: string;
}

export default function AuthWallpaper({
  caption = "SHOW YOUR WORTH",
  subText = "Join thousands of Nigerians earning from what they know. The ultimate stage for intellectual dominance.",
}: AuthWallpaperProps) {
  const {wallpaper} = useAppStore((state) => state.config)
  return (
    <div className="kaown-gradient h-full text-white p-5 flex flex-col justify-between">
      <div className="flex items-center  font-bold text-2xl">
        <Logo variant="white" />
      </div>

      <div className="flex flex-col gap-1">
        <h2 className="text-5xl font-bold leading-tight">{caption}</h2>
        <p className="text-xs text-white/70 max-w-sm">{subText}</p>

        {/* Trust signals */}
          <div className="flex flex-col gap-4 mt-6">
          {wallpaper.trustSignals.map((signal) => (
            <div key={signal.id} className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center">
                {iconMap[signal.icon as keyof typeof iconMap]}
              </div>
              <p className="text-sm text-white/80">{signal.text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* bottom spacer */}
      <div />
    </div>
  );
}

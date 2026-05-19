import {create} from "zustand"
import {appConfig} from "@/config/appConfig"

interface TrustSignal {
  id: number
  text: string
  icon: string
}

interface AppConfig {
  logo: {
    imageUrlColored: string | null
  imageUrlWhite: string | null
  name: string
  }
 
  wallpaper: {
    trustSignals: TrustSignal[]
  }
}

interface AppStore{
    config:AppConfig
    isConfigLoaded:boolean
    setConfig: (config: AppConfig) => void
}

export const useAppStore = create<AppStore>((set)=> ({
    config: appConfig,
    isConfigLoaded:false,
    setConfig: (config) => set({config, isConfigLoaded:true})

}))





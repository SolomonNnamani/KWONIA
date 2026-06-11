// utils/connection.ts
import { GrWifi, GrWifiMedium, GrWifiLow, GrWifiNone } from "react-icons/gr"

export const getConnectionQuality = (ms: number | null) => {
  if (ms === null) return { label: "No Signal", color: "gray", icon: <GrWifiNone /> }
  if (ms < 100) return { label: "Excellent", color: "lightgreen", icon: <GrWifi /> }
  if (ms < 250) return { label: "Fair", color: "yellow", icon: <GrWifiMedium /> }
  return { label: "Poor", color: "red", icon: <GrWifiLow /> }
}
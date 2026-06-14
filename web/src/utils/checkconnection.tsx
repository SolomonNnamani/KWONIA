// utils/connection.ts
import { GrWifi, GrWifiMedium, GrWifiLow, GrWifiNone } from "react-icons/gr"

export const getConnectionQuality = (ms: number | null) => {
  if (ms === null) return {  color: "gray", icon: <GrWifiNone /> }
  if (ms < 100) return {  color: "green", icon: <GrWifi /> }
  if (ms < 250) return {  color: "yellow", icon: <GrWifiMedium /> }
  return { label: "Poor", color: "red", icon: <GrWifiLow /> }
}
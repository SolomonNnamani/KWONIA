import { useEffect, useRef } from "react";
import api from "@/lib/axios";
import { useQueueStore } from "@/store/play/queueStore";


const HEARTBEAT_INTERVAL_MS = 15000

// useHeartbeat keeps the player's presence alive while they're actively
// matchmaking, preventing temporary disconnects from leaving ghost players
// in the queue.


export function useHeartbeat(){
    const queueActive = useQueueStore((state) => state.queueActive)
    const matchStatus = useQueueStore((state) => state.currentMatch?.status);

// Continue sending heartbeats while searching or waiting for match confirmation.
  const shouldPing = queueActive || matchStatus === "waiting_confirmation"
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (!shouldPing){
        if(intervalRef.current){
            clearInterval(intervalRef.current);
            intervalRef.current = null

    }
    return;
    }

    const ping = () => {
        api.post("/api/queue/heartbeat").catch((err) => {
             // Ignore temporary network failures until the backend presence timeout expires.
        console.error("heartbeat failed:", err);
        })
    }
    

     // Send the first heartbeat immediately instead of waiting for the first interval.
     ping()

     intervalRef.current = setInterval(ping, HEARTBEAT_INTERVAL_MS);

     return () => {
        if (intervalRef.current){
            clearInterval(intervalRef.current);
            intervalRef.current = null
        }
     }



  }, [shouldPing])






}




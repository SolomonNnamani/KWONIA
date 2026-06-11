import { useState, useEffect } from "react";
import { getConnectionQuality } from "@/utils/checkconnection";
import api from "@/lib/axios";

export const usePing = () => {
  const [ms, setMs] = useState<number | null>(null);

  useEffect(() => {
    const ping = async () => {
      const start = Date.now();
      try {
        await api.get("/api/ping");
        setMs(Date.now() - start);
      } catch {
        setMs(null);
      }
    };

    ping(); // run immediately
    const interval = setInterval(ping, 5000); //then every 5s
    return () => clearInterval(interval);
  }, []);

  const quality = getConnectionQuality(ms);
  return { ms,quality };
};

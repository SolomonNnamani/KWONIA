"use client";
import { useEffect } from "react";
import api from "@/lib/axios";
import { useUserStore } from "@/store/useUserStore";


export default function AuthInitializer(){
    const setUser = useUserStore((state)=> state.setUser)

    useEffect(()=> {
          // 1. Ask backend who's logged in, based on cookies present
          api.get("/api/auth/me")
          .then((res)=> setUser(res.data.data))
          // 2. Interceptor already tried refresh on a 401 — failing here means truly logged out
          .catch(() => {})

    },[setUser])


return null;  // renders nothing, just runs the effect

}


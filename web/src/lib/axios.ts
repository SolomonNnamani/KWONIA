import axios from "axios";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  withCredentials: true,
});

// 1. Holds the in-flight refresh call so concurrent 401s share one request
// instead of each triggering its own — important now that refresh tokens rotate,
// since a second call using the already-rotated-out old token would just fail.

let refreshPromise: Promise<any> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;

    // if 401 and we haven't retried yet
 if (
  error.response?.status === 401 &&
  !original._retry &&
  !original.url?.includes("/api/auth/me")
) {
  console.log("[AUTH DEBUG] 401 from:", original.url);
      original._retry = true;

      try {
        //3. if a refresh is already running, reuse it instead of starting a new one

        if (!refreshPromise) {
          console.log("[AUTH DEBUG] Starting refresh request");
          refreshPromise = axios
            .post(
              `${process.env.NEXT_PUBLIC_API_URL}/api/auth/refresh`,
              {},
              { withCredentials: true },
            )
            .finally(() => {
              //4. Clear it once done so the next 401 (later) can trigger a fresh refresh
              refreshPromise = null;
            });
        }

        await refreshPromise;
        console.log("[AUTH DEBUG] Refresh succeeded");
        //5. Retry the original request now that a new access token is set
        return api(original);
      } catch(refreshError:any) {
        // 6. Refresh itself failed — refresh token is dead, force re-login
           console.error("[AUTH DEBUG] Refresh FAILED:", refreshError);

  alert(
    `[AUTH DEBUG] Refresh failed.\n` +
    `Original: ${original.url}\n` +
   `Refresh status: ${refreshError?.response?.status ?? "network/error"}\n` +
`Message: ${refreshError?.response?.data?.message ?? "No message"}`
  );

        window.location.href = "/sign-in";
      }
    }

    return Promise.reject(error);
  },
);

export default api;

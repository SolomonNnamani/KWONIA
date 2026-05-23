import axios from "axios"

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  withCredentials: true,
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config

    // if 401 and we haven't retried yet
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true

      try {
        // try to refresh
        await axios.post(
          `${process.env.NEXT_PUBLIC_API_URL}/api/auth/refresh`,
          {},
          { withCredentials: true }
        )
        // retry original request
        return api(original)
      } catch {
        // refresh failed — send to login
        window.location.href = "/sign-in"
      }
    }

    return Promise.reject(error)
  }
)

export default api
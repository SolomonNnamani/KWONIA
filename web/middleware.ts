import { NextRequest, NextResponse } from "next/server"

const publicRoutes = [
  "/sign-in",
  "/sign-up",
  "/otp-verify",
  "/forgot-password",
  "/reset-password",
  "/choose-username"
]

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const accessToken = request.cookies.get("access_token")?.value
  const refreshToken = request.cookies.get("refresh_token")?.value

  const isPublicRoute = publicRoutes.some(route => pathname.startsWith(route))

  // logged in user trying to access auth pages
  if (isPublicRoute && (accessToken || refreshToken)) {
    return NextResponse.redirect(new URL("/home", request.url))
  }

  // logged out user trying to access protected pages
  if (!isPublicRoute && !accessToken && !refreshToken) {
    return NextResponse.redirect(new URL("/sign-in", request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|public).*)",
  ],
}
import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { perfLog, perfRoute } from "@/lib/perf-log" // PERF-TEMP

export async function proxy(request: NextRequest) {
  const t0 = performance.now() // PERF-TEMP
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refresh session — required for Server Components to stay in sync
  const tAuth = performance.now() // PERF-TEMP
  const { data: { user } } = await supabase.auth.getUser()
  const authMs = performance.now() - tAuth // PERF-TEMP

  const { pathname } = request.nextUrl
  // PERF-TEMP
  perfLog("proxy", {
    route: perfRoute(pathname),
    kind: pathname.startsWith("/api/") ? "api" : request.headers.get("next-router-prefetch") ? "prefetch" : request.headers.get("rsc") ? "rsc" : "doc",
    getUserMs: authMs,
    totalMs: performance.now() - t0,
  })

  // If user is not logged in and trying to access dashboard → redirect to login
  if (!user && pathname.startsWith("/dashboard")) {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = "/login"
    return NextResponse.redirect(loginUrl)
  }

  // If user is already logged in and hits login page → redirect to dashboard
  if (user && pathname === "/login") {
    const dashboardUrl = request.nextUrl.clone()
    dashboardUrl.pathname = "/dashboard/overview"
    return NextResponse.redirect(dashboardUrl)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    // Run middleware on all routes except static files, PWA files, and Next.js internals
    "/((?!_next/static|_next/image|favicon.ico|manifest\\.json|sw\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
import { auth } from "@/auth"
import { NextResponse } from "next/server"

function getFirstAllowedWorkerRoute(perms: Record<string, boolean>): string {
  if (perms.can_sell) return "/dashboard/worker"
  if (perms.can_manage_orders) return "/dashboard/worker/pending"
  if (perms.view_own_transactions || perms.view_all_transactions) return "/dashboard/worker/transactions"
  if (perms.can_add_inventory || perms.can_update_stock) return "/dashboard/worker/inventory"
  if (perms.can_see_clients) return "/dashboard/worker/clients"
  if (perms.can_manage_expenses) return "/dashboard/worker/expenses"
  if (perms.can_sms_own_branch || perms.can_sms_all_branches) return "/dashboard/worker/broadcast"
  if (perms.can_view_own_branch_report || perms.can_view_all_reports) return "/dashboard/admin/reports"
  if (perms.can_add_categories) return "/dashboard/admin/categories"
  if (perms.can_add_others) return "/dashboard/admin/workers"
  if (perms.can_manage_branches) return "/dashboard/admin/branches"
  return "/dashboard/unauthorized"
}

export default auth((req) => {
  const isAuthenticated = !!req.auth
  const { pathname } = req.nextUrl
  const isPublicReceiptPage = /^\/receipts\/[^/]+$/.test(pathname)
  const isMaintenancePage = pathname === "/maintenance"
  const role = req.auth?.user?.worker_role

  if (isMaintenancePage) {
    return NextResponse.next()
  }

  if (!isAuthenticated && pathname !== "/login" && !isPublicReceiptPage) {
    return NextResponse.redirect(new URL("/login", req.url))
  }

  if (isAuthenticated && pathname === "/login") {
    // If redirected because session expired, allow viewing /login and clear stale cookies immediately
    if (req.nextUrl.searchParams.get("expired") === "true") {
      const res = NextResponse.next()
      res.cookies.delete("authjs.session-token")
      res.cookies.delete("__Secure-authjs.session-token")
      res.cookies.delete("next-auth.session-token")
      res.cookies.delete("__Secure-next-auth.session-token")
      return res
    }
    return NextResponse.redirect(new URL("/", req.url))
  }

  if (pathname === "/dashboard/unauthorized") {
    return NextResponse.next()
  }

  const isAdminRole = ["admin", "super_admin", "owner", "manager"].includes(role || "")
  const perms = ((req.auth?.user?.permissions as unknown) || {}) as Record<string, boolean>

  // Block non-admin staff from admin routes unless explicitly permitted
  if (pathname.startsWith("/dashboard/admin") && !isAdminRole) {
    const isAllowedAdminRoute =
      (pathname.startsWith("/dashboard/admin/reports") && (perms.can_view_own_branch_report || perms.can_view_all_reports)) ||
      (pathname.startsWith("/dashboard/admin/categories") && perms.can_add_categories) ||
      (pathname.startsWith("/dashboard/admin/workers") && perms.can_add_others) ||
      (pathname.startsWith("/dashboard/admin/branches") && perms.can_manage_branches)

    if (!isAllowedAdminRoute) {
      return NextResponse.redirect(new URL(getFirstAllowedWorkerRoute(perms), req.url))
    }
  }

  // Block non-super_admin from super_admin-only routes
  const superAdminOnlyRoutes = ["/dashboard/admin/register", "/dashboard/admin/shops"]
  if (superAdminOnlyRoutes.some((r) => pathname.startsWith(r)) && role !== "super_admin") {
    return NextResponse.redirect(new URL("/dashboard/admin", req.url))
  }

  // Granular worker permission guards
  if (pathname.startsWith("/dashboard/worker") && !isAdminRole) {
    // 1. Inventory route
    if (pathname.startsWith("/dashboard/worker/inventory")) {
      if (!perms.can_add_inventory && !perms.can_update_stock) {
        return NextResponse.redirect(new URL(getFirstAllowedWorkerRoute(perms), req.url))
      }
    }
    // 2. Pending orders route
    else if (pathname.startsWith("/dashboard/worker/pending")) {
      if (!perms.can_manage_orders) {
        return NextResponse.redirect(new URL(getFirstAllowedWorkerRoute(perms), req.url))
      }
    }
    // 3. Transactions route
    else if (pathname.startsWith("/dashboard/worker/transactions")) {
      if (!perms.view_own_transactions && !perms.view_all_transactions) {
        return NextResponse.redirect(new URL(getFirstAllowedWorkerRoute(perms), req.url))
      }
    }
    // 4. Clients route
    else if (pathname.startsWith("/dashboard/worker/clients")) {
      if (!perms.can_see_clients) {
        return NextResponse.redirect(new URL(getFirstAllowedWorkerRoute(perms), req.url))
      }
    }
    // 5. Broadcast (SMS) route
    else if (pathname.startsWith("/dashboard/worker/broadcast")) {
      if (!perms.can_sms_own_branch && !perms.can_sms_all_branches) {
        return NextResponse.redirect(new URL(getFirstAllowedWorkerRoute(perms), req.url))
      }
    }
    // 6. Expenses route
    else if (pathname.startsWith("/dashboard/worker/expenses")) {
      if (!perms.can_manage_expenses) {
        return NextResponse.redirect(new URL(getFirstAllowedWorkerRoute(perms), req.url))
      }
    }
    // 6. POS / New Transaction route
    else if (pathname === "/dashboard/worker" || pathname === "/dashboard/worker/") {
      if (!perms.can_sell) {
        const target = getFirstAllowedWorkerRoute(perms)
        if (target !== "/dashboard/worker") {
          return NextResponse.redirect(new URL(target, req.url))
        }
      }
    }
  }
})

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
}

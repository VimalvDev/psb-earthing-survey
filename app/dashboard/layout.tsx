"use client"

import { useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import {
  ClipboardList,
  Download,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  SquarePen,
  X,
  type LucideIcon,
} from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { createClient } from "@/lib/supabase/client"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

import { useCurrentUser } from "@/lib/hooks/use-current-user"
import { usePwaInstall } from "@/components/app/pwa-provider"

type NavItem = { href: string; label: string; icon: LucideIcon }

const MAIN_NAV_ITEMS: NavItem[] = [
  { href: "/dashboard/overview", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/survey", label: "Survey", icon: SquarePen },
  { href: "/dashboard/records", label: "Records", icon: ClipboardList },
]

const ADMIN_NAV_ITEM: NavItem = { href: "/dashboard/admin", label: "Admin", icon: ShieldCheck }
const SETTINGS_NAV_ITEM: NavItem = { href: "/dashboard/settings", label: "Settings", icon: Settings }

const ICON_PROPS = { className: "size-[18px] shrink-0", strokeWidth: 1.5 } as const

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("")
}

// Shared row style: 36px rows, white surface step + top hairline highlight when active
const navRowClass = (isActive: boolean) =>
  cn(
    "flex h-9 items-center gap-3 rounded-md px-3 text-sm transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
    isActive
      ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]"
      : "text-sidebar-foreground/80 hover:bg-white/10 hover:text-sidebar-foreground"
  )

function NavLink({
  item,
  isActive,
  onNavigate,
}: {
  item: NavItem
  isActive: boolean
  onNavigate?: (href: string) => void
}) {
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      onClick={(e) => {
        // A plain click highlights at once; a new-tab click leaves this page as it is
        if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) onNavigate?.(item.href)
      }}
      aria-current={isActive ? "page" : undefined}
      className={navRowClass(isActive)}
    >
      <Icon {...ICON_PROPS} />
      {item.label}
    </Link>
  )
}

function NavGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="mb-2 px-3 text-xs font-medium text-sidebar-foreground/60">{label}</span>
      {children}
    </div>
  )
}

function Brand({ size = 24 }: { size?: number }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Image
        src="/structureindia.png"
        alt="Structure India"
        width={size}
        height={size}
        className="shrink-0 object-contain brightness-0 invert"
      />
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-base leading-5 font-medium text-sidebar-foreground">PSB Earthing</span>
        <span className="truncate text-xs leading-4 text-sidebar-foreground/70">Pan-India inspection</span>
      </div>
    </div>
  )
}

function Avatar({ initials }: { initials: string }) {
  return (
    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-medium text-sidebar-foreground">
      {initials}
    </div>
  )
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  const queryClient = useQueryClient()

  const { data: user, isLoading: userLoading } = useCurrentUser()
  const { canInstall, promptInstall } = usePwaInstall()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  async function handleLogout() {
    await supabase.auth.signOut()
    // Drop every cached query so the next user on this device never sees this user's data/role
    queryClient.clear()
    router.push("/login")
  }

  const displayName = user?.name ?? (userLoading ? null : "Unknown user")
  const empId = user?.emp_id ?? ""
  const initials = user?.name ? getInitials(user.name) : "--"
  const isAdmin = user?.role === "admin"
  const isVisitor = user?.role === "visitor"

  const filteredMainNav = isVisitor
    ? MAIN_NAV_ITEMS.filter(item => item.label !== "Survey")
    : MAIN_NAV_ITEMS

  const secondaryNavItems = isAdmin ? [ADMIN_NAV_ITEM, SETTINGS_NAV_ITEM] : [SETTINGS_NAV_ITEM]

  // Same nav for the desktop sidebar and the mobile sheet
  // The clicked item lights up before the next page arrives; once the URL changes it follows the URL again
  const [clickedHref, setClickedHref] = useState<string | null>(null)
  const [shownPath, setShownPath] = useState(pathname)
  if (shownPath !== pathname) {
    setShownPath(pathname)
    setClickedHref(null)
  }
  const isCurrent = (href: string, exact: boolean) =>
    clickedHref ? clickedHref === href : exact ? pathname === href || pathname.startsWith(href + "/") : pathname.startsWith(href)

  const renderNav = (onNavigate?: () => void) => {
    const navigate = (href: string) => {
      if (!isCurrent(href, false)) setClickedHref(href)
      onNavigate?.()
    }
    return (
      <nav aria-label="Main" className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-6">
        <NavGroup label="Main">
          {filteredMainNav.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              isActive={isCurrent(item.href, false)}
              onNavigate={navigate}
            />
          ))}
        </NavGroup>
        <NavGroup label="Account">
          {secondaryNavItems.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              isActive={isCurrent(item.href, true)}
              onNavigate={navigate}
            />
          ))}
          {canInstall && (
            <button
              type="button"
              onClick={() => {
                onNavigate?.()
                promptInstall()
              }}
              className={cn(navRowClass(false), "text-left")}
            >
              <Download {...ICON_PROPS} />
              Install app
            </button>
          )}
        </NavGroup>
      </nav>
    )
  }

  const userFooter = (

      <div className="flex shrink-0 items-center gap-3 border-t border-sidebar-border px-4 py-4">
        <Avatar initials={initials} />
        <div className="flex min-w-0 flex-1 flex-col">
          {displayName ? (
            <span className="truncate text-sm font-medium text-sidebar-foreground">{displayName}</span>
          ) : (
            <span aria-label="Loading" className="h-4 w-28 animate-pulse rounded bg-white/15" />
          )}
          {empId && (
            <span className="truncate font-mono text-xs text-sidebar-foreground/70 tabular-nums">{empId}</span>
          )}
        </div>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Log out"
          title="Log out"
          className="flex size-9 shrink-0 items-center justify-center rounded-md text-sidebar-foreground/70 transition-colors duration-150 outline-none hover:bg-white/10 hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <LogOut className="size-4" strokeWidth={1.5} />
        </button>
      </div>
  )

  return (
    <div className="min-h-screen bg-background">

      {/* ── Mobile top bar (below lg) ─────────────────────────────── */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between bg-sidebar px-2 lg:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Open menu"
            className="flex size-10 items-center justify-center rounded-md text-sidebar-foreground transition-colors duration-150 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <Menu className="size-5" strokeWidth={1.5} />
          </button>
          <Brand size={20} />
        </div>
        <div className="px-2">
          <Avatar initials={initials} />
        </div>
      </header>

      {/* ── Mobile menu ───────────────────────────────────────────── */}
      <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-72 max-w-[85vw] gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground lg:hidden"
        >
          <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-sidebar-border px-4">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <Brand />
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-label="Close menu"
              className="flex size-10 items-center justify-center rounded-md text-sidebar-foreground/70 transition-colors duration-150 outline-none hover:bg-white/10 hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            >
              <X className="size-5" strokeWidth={1.5} />
            </button>
          </div>
          {renderNav(() => setIsMobileMenuOpen(false))}
          {userFooter}
        </SheetContent>
      </Sheet>

      {/* ── Desktop sidebar (lg+) ─────────────────────────────────── */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex">
        <div className="flex h-16 shrink-0 items-center border-b border-sidebar-border px-4">
          <Brand />
        </div>
        {renderNav()}
        {userFooter}
      </aside>

      {/* ── Main content ──────────────────────────────────────────── */}
      <main className="flex min-h-screen flex-col pt-14 lg:ml-64 lg:pt-0">
        <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>

    </div>
  )
}

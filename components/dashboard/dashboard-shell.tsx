"use client";

import { useState, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Session } from "next-auth";
import {
  Menu,
  ReceiptText,
  ClipboardList,
  LogOut,
  LayoutDashboard,
  Users,
  Package,
  ShieldCheck,
  Tags,
  Contact,
  Clock,
  Megaphone,
  TrendingUp,
  Wallet,
  Store,
  Settings,
  KeyRound,
  User,
  AlertTriangle,
  ChevronDown,
  Check,
  Building2,
  ArrowLeftRight,
  Loader2,
} from "lucide-react";
import { WorkerProfileModal } from "@/components/shared/worker-profile-modal";
import { signOut } from "next-auth/react";
import { safeSignOut } from "@/lib/auth-client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/axios";
import { cn, getErrorMessage } from "@/lib/utils";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ChangePasswordModal } from "@/components/shared/change-password-modal";
import { TutorialsHubModal, GuidedTourOverlay, TOUR_STEPS } from "@/components/shared/tutorial-tour";
import { Sparkles } from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

export interface BranchOption {
  id: string;
  branch_name: string;
  is_main: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getNavItems(session: Session["user"]): NavItem[] {
  const role = session.worker_role;
  const perms = (session.permissions || {}) as unknown as Record<string, boolean>;

  if (role === "super_admin") {
    return [
      { label: "Expenses", href: "/dashboard/admin/expenses", icon: Wallet },
      { label: "Financial Reports", href: "/dashboard/admin/reports", icon: TrendingUp },
      { label: "Categories", href: "/dashboard/admin/categories", icon: Tags },
      { label: "Clients", href: "/dashboard/admin/clients", icon: Contact },
      { label: "Send SMS", href: "/dashboard/admin/broadcast", icon: Megaphone },
      { label: "Branches", href: "/dashboard/admin/branches", icon: Store },
      { label: "Workers", href: "/dashboard/admin/workers", icon: Users },
      { label: "Shops", href: "/dashboard/admin/shops", icon: LayoutDashboard },
      { label: "Admin", href: "/dashboard/admin/register", icon: ShieldCheck },
      { label: "Settings", href: "/dashboard/admin/settings", icon: Settings },
    ];
  }

  if (role === "admin") {
    return [
      { label: "Overview", href: "/dashboard/admin", icon: LayoutDashboard },
      { label: "Transactions", href: "/dashboard/admin/new", icon: ReceiptText },
      { label: "Pending Orders", href: "/dashboard/admin/pending", icon: Clock },
      { label: "Inventory", href: "/dashboard/admin/inventory", icon: Package },
      { label: "View Transactions", href: "/dashboard/admin/transactions", icon: ClipboardList },
      { label: "Expenses", href: "/dashboard/admin/expenses", icon: Wallet },
      { label: "Financial Reports", href: "/dashboard/admin/reports", icon: TrendingUp },
      { label: "Categories", href: "/dashboard/admin/categories", icon: Tags },
      { label: "Clients", href: "/dashboard/admin/clients", icon: Contact },
      { label: "Send SMS", href: "/dashboard/admin/broadcast", icon: Megaphone },
      { label: "Branches", href: "/dashboard/admin/branches", icon: Store },
      { label: "Workers", href: "/dashboard/admin/workers", icon: Users },
      { label: "Settings", href: "/dashboard/admin/settings", icon: Settings },
    ];
  }

  // Workers: permission-gated nav
  const items: NavItem[] = [];

  if (perms.can_sell) {
    items.push({ label: "New Transaction", href: "/dashboard/worker", icon: ReceiptText });
  }
  if (perms.can_manage_orders) {
    items.push({ label: "Pending Orders", href: "/dashboard/worker/pending", icon: Clock });
  }
  if (perms.view_own_transactions || perms.view_all_transactions) {
    items.push({ label: "Transactions", href: "/dashboard/worker/transactions", icon: ClipboardList });
  }
  if (perms.can_add_inventory || perms.can_update_stock) {
    items.push({ label: "Inventory", href: "/dashboard/worker/inventory", icon: Package });
  }
  if (perms.can_see_clients) {
    items.push({ label: "Clients", href: "/dashboard/worker/clients", icon: Contact });
  }
  if (perms.can_manage_expenses) {
    items.push({ label: "Expenses", href: "/dashboard/worker/expenses", icon: Wallet });
  }
  if (perms.can_sms_own_branch || perms.can_sms_all_branches) {
    items.push({ label: "Send SMS", href: "/dashboard/worker/broadcast", icon: Megaphone });
  }
  if (perms.can_manage_branches) {
    items.push({ label: "Branches", href: "/dashboard/admin/branches", icon: Store });
  }
  if (perms.can_add_categories) {
    items.push({ label: "Categories", href: "/dashboard/admin/categories", icon: Tags });
  }
  if (perms.can_view_own_branch_report || perms.can_view_all_reports) {
    items.push({ label: "Financial Reports", href: "/dashboard/admin/reports", icon: TrendingUp });
  }
  if (perms.can_add_others) {
    items.push({ label: "Workers", href: "/dashboard/admin/workers", icon: Users });
  }

  return items;
}

function nameToHue(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash) % 360;
}

function BranchSwitcher({
  activeBranch,
  branches,
  canSwitch,
  isPending,
  onSwitch,
}: {
  activeBranch: string;
  branches: BranchOption[];
  canSwitch: boolean;
  isPending: boolean;
  onSwitch: (branchName: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  if (!canSwitch || branches.length <= 1) {
    return (
      <div data-tour="branch-switcher">
        <p className="text-[11px] text-green-200/80 tracking-wide font-medium flex items-center gap-1.5 mt-0.5">
          <Store className="h-3 w-3 shrink-0 text-green-300/80" />
          <span className="truncate">{activeBranch}</span>
        </p>
      </div>
    );
  }

  return (
    <div data-tour="branch-switcher" className="relative mt-1" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={isPending}
        className="group flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-black/25 hover:bg-black/40 text-white/90 hover:text-white transition-all text-[11px] font-medium border border-white/10 hover:border-white/25 cursor-pointer max-w-full"
        title="Click to switch operating branch"
      >
        {isPending ? (
          <Loader2 className="h-3 w-3 text-green-300 animate-spin shrink-0" />
        ) : (
          <Store className="h-3 w-3 text-green-300 shrink-0" />
        )}
        <span className="truncate max-w-[120px] font-semibold">
          {isPending ? "Switching..." : activeBranch}
        </span>
        <ChevronDown
          className={cn("h-3 w-3 text-green-200/70 shrink-0 transition-transform duration-200", open && "rotate-180")}
        />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 w-60 rounded-xl bg-white text-zinc-900 shadow-2xl border border-zinc-200 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="px-3 py-1.5 border-b border-zinc-100 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Switch Operating Branch</span>
            <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200/60">
              Live Context
            </span>
          </div>

          <div className="max-h-64 overflow-y-auto py-1 divide-y divide-zinc-50">
            {branches.map((b) => {
              const isSelected = activeBranch.trim().toLowerCase() === b.branch_name.trim().toLowerCase();
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onSwitch(b.branch_name);
                  }}
                  className={cn(
                    "w-full flex items-center justify-between px-3 py-2 text-left text-xs transition-colors cursor-pointer",
                    isSelected ? "bg-emerald-50/80 text-emerald-900 font-semibold" : "hover:bg-zinc-50 text-zinc-700"
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Building2 className={cn("h-3.5 w-3.5 shrink-0", isSelected ? "text-emerald-700" : "text-zinc-400")} />
                    <span className="truncate">{b.branch_name}</span>
                    {b.is_main && (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 border border-amber-200/60 shrink-0">
                        Main
                      </span>
                    )}
                  </div>
                  {isSelected && <Check className="h-3.5 w-3.5 text-emerald-700 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function ShopIdentity({
  session,
  activeBranch,
  branches,
  canSwitch,
  isPending,
  onSwitch,
}: {
  session: Session;
  activeBranch: string;
  branches: BranchOption[];
  canSwitch: boolean;
  isPending: boolean;
  onSwitch: (branchName: string | null) => void;
}) {
  const shopName = (session.user.worker_shop_name || "Shop").replace(/_/g, " ");
  const shopImage = session.user.worker_shop_image;
  const hue = nameToHue(shopName);
  const initial = shopName.trim().charAt(0).toUpperCase();

  return (
    <div data-tour="shop-brand" className="px-4 py-3.5 bg-gradient-to-br from-green-800 to-green-950 text-white">
      <div className="flex items-center gap-3 min-w-0">
        {shopImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shopImage}
            alt={shopName}
            className="h-9 w-9 rounded-lg object-cover shrink-0 ring-2 ring-white/15"
          />
        ) : (
          <div
            className="h-9 w-9 rounded-lg shrink-0 flex items-center justify-center font-heading font-bold text-sm text-white ring-2 ring-white/15"
            style={{ backgroundColor: `hsl(${hue}, 55%, 40%)` }}
          >
            {initial}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-heading font-bold text-sm leading-tight truncate capitalize">
            {shopName}
          </p>
          <BranchSwitcher
            activeBranch={activeBranch}
            branches={branches}
            canSwitch={canSwitch}
            isPending={isPending}
            onSwitch={onSwitch}
          />
        </div>
      </div>
    </div>
  );
}

function SidebarContent({
  session,
  navItems,
  pathname,
  pendingResetsCount = 0,
  isPhoneMissing = false,
  activeBranch,
  branches,
  canSwitchBranch,
  isSwitchingBranch,
  onSwitchBranch,
  onOpenProfile,
  onOpenChangePassword,
  onOpenTutorials,
  onNavigate,
  pendingNavHref,
  onNavigateStart,
}: {
  session: Session;
  navItems: NavItem[];
  pathname: string;
  pendingResetsCount?: number;
  isPhoneMissing?: boolean;
  activeBranch: string;
  branches: BranchOption[];
  canSwitchBranch: boolean;
  isSwitchingBranch: boolean;
  onSwitchBranch: (branchName: string | null) => void;
  onOpenProfile?: () => void;
  onOpenChangePassword?: () => void;
  onOpenTutorials?: () => void;
  onNavigate?: () => void;
  pendingNavHref?: string | null;
  onNavigateStart?: (href: string) => void;
}) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleSignOut = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    await safeSignOut("/login");
  };

  return (
    <div className="flex h-full flex-col">
      <ShopIdentity
        session={session}
        activeBranch={activeBranch}
        branches={branches}
        canSwitch={canSwitchBranch}
        isPending={isSwitchingBranch}
        onSwitch={onSwitchBranch}
      />

      <nav className="flex-1 min-h-0 overflow-y-auto space-y-0.5 px-2.5 py-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          const isWorkers = item.label === "Workers";
          const showBadge = isWorkers && pendingResetsCount > 0;

          const tourId =
            item.label === "Transactions" || item.label === "New Transaction"
              ? "nav-transaction"
              : item.label === "Inventory"
              ? "nav-inventory"
              : item.label === "View Transactions"
              ? "nav-transactions-list"
              : item.label === "Send SMS"
              ? "nav-broadcast"
              : item.label === "Financial Reports" || item.label === "Overview"
              ? "nav-reports"
              : item.label === "Workers"
              ? "nav-workers"
              : item.label === "Branches"
              ? "nav-branches"
              : undefined;

          const isNavPending = pendingNavHref === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              data-tour={tourId}
              onClick={() => {
                if (pathname !== item.href) {
                  onNavigateStart?.(item.href);
                }
                onNavigate?.();
              }}
              className={cn(
                "flex items-center gap-2.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                isActive
                  ? "bg-green-50 text-green-800 font-semibold"
                  : isNavPending
                  ? "bg-green-50/60 text-green-800"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
              )}
            >
              <Icon
                className={cn("h-4 w-4 shrink-0", isActive ? "text-green-700" : "text-zinc-400")}
              />
              <span className="truncate">{item.label}</span>
              {isNavPending ? (
                <Loader2 className="ml-auto h-3.5 w-3.5 animate-spin text-green-700 shrink-0" />
              ) : showBadge ? (
                <span className="ml-auto inline-flex items-center justify-center px-2 py-0.5 text-[10px] font-bold leading-none text-white bg-red-500 rounded-full animate-pulse shadow-xs">
                  {pendingResetsCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <Separator />

      <div className="px-3 py-2 space-y-0.5">
        <div className="px-2.5 mb-1">
          <p className="text-xs font-semibold text-zinc-900 truncate">
            {session.user.worker_name}
          </p>
          <p className="text-[11px] text-zinc-500 capitalize">
            {(session.user as { role_label?: string }).role_label || session.user.worker_role?.replace("_", " ")}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenTutorials}
          className="flex w-full items-center justify-between rounded-full px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200/60 shadow-xs transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-emerald-600 group-hover:rotate-12 transition-transform" />
            <span>Tutorials & Tour</span>
          </div>
          <span className="text-[9px] font-bold uppercase tracking-wider bg-emerald-200 text-emerald-800 px-1.5 py-0.5 rounded-full">
            Guide
          </span>
        </button>

        <button
          onClick={onOpenProfile}
          className="flex w-full items-center justify-between rounded-full px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <User className="h-3.5 w-3.5 text-zinc-400" />
            <span>My Profile</span>
          </div>
          {isPhoneMissing && (
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" title="Phone number missing" />
          )}
        </button>

        <button
          onClick={onOpenChangePassword}
          className="flex w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 transition-colors cursor-pointer"
        >
          <KeyRound className="h-3.5 w-3.5 text-zinc-400" />
          Change Password
        </button>

        <button
          onClick={handleSignOut}
          disabled={isLoggingOut}
          className="flex w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoggingOut ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-red-600" />
          ) : (
            <LogOut className="h-3.5 w-3.5" />
          )}
          <span>{isLoggingOut ? "Signing out..." : "Sign out"}</span>
        </button>
        <p className="px-2.5 pt-0.5 text-[9px] text-zinc-300">Powered by FJ Pay</p>
      </div>
    </div>
  );
}

function MandatoryMainBranchModal({ shopName }: { shopName: string }) {
  const queryClient = useQueryClient();
  const [branchName, setBranchName] = useState("");
  const [location, setLocation] = useState("");
  const [phone, setPhone] = useState("");
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleSignOut = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    await safeSignOut("/login");
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<BranchOption>("/api/v1/branches", {
        branch_name: branchName.trim(),
        location: location.trim() || undefined,
        phone: phone.trim() || undefined,
        is_main: true,
      });
      return data;
    },
    onSuccess: (createdBranch) => {
      toast.success("Main branch established successfully!");
      if (createdBranch?.id) {
        queryClient.setQueryData<BranchOption[]>(["branches"], (old) => {
          if (!Array.isArray(old) || old.length === 0) {
            return [createdBranch];
          }
          return old.some((b) => b.id === createdBranch.id) ? old : [createdBranch, ...old];
        });
      }
      queryClient.invalidateQueries({ queryKey: ["branches"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-profile"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Failed to create main branch"));
    },
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="my-auto bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-md w-full p-5 sm:p-6 animate-in fade-in zoom-in-95 duration-200 space-y-5">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-green-100 flex items-center justify-center text-green-700 shrink-0">
            <Building2 className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-zinc-900 leading-tight truncate">Welcome to {shopName}!</h2>
            <p className="text-xs text-zinc-500 mt-0.5">Setup your first branch to get started</p>
          </div>
        </div>

        {/* Friendly notification card styled after reference UI */}
        <div className="flex items-start gap-3.5 rounded-2xl bg-gradient-to-r from-amber-50/90 via-amber-50/50 to-orange-50/30 border border-amber-200/60 p-4 shadow-xs">
          <div className="h-9 w-9 rounded-full bg-white shadow-xs border border-amber-100 flex items-center justify-center shrink-0">
            <span className="h-5 w-5 rounded-full bg-amber-400 text-white flex items-center justify-center text-xs font-bold leading-none select-none">
              !
            </span>
          </div>
          <div className="space-y-1 pt-0.5">
            <h4 className="text-sm font-semibold text-zinc-900 leading-tight">
              Branch setup required
            </h4>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Every shop is required to create at least one branch to get started. Set up your main branch below to start adding inventory, recording sales, and inviting your team.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (branchName.trim() && !createMutation.isPending) {
              createMutation.mutate();
            }
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700 flex items-center gap-1">
              Main Branch Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Main Branch, Central Store, HQ"
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
              className="w-full h-11 rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-600/10"
              required
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">Location / Address (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Osu Oxford Street, Accra"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full h-11 rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-600/10"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">Branch Phone (Optional)</label>
            <input
              type="text"
              placeholder="e.g. 0244123456"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-11 rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-600/10"
            />
          </div>

          <button
            type="submit"
            disabled={!branchName.trim() || createMutation.isPending || isLoggingOut}
            className="w-full min-h-[44px] h-11 rounded-lg bg-green-700 hover:bg-green-800 text-white font-semibold text-sm transition shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {createMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Creating Branch...</span>
              </>
            ) : (
              <span>Establish Main Branch & Begin</span>
            )}
          </button>
        </form>

        <div className="pt-2 border-t border-zinc-100">
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isLoggingOut || createMutation.isPending}
            className="w-full min-h-[44px] rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-zinc-600 font-medium text-sm transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isLoggingOut ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-red-600" />
                <span>Signing out...</span>
              </>
            ) : (
              <>
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export function DashboardShell({
  session,
  children,
}: {
  session: Session;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [tutorialsOpen, setTutorialsOpen] = useState(false);
  const [tourActive, setTourActive] = useState(false);

  // Friendly first-time prompt for new users
  useEffect(() => {
    try {
      const seen = localStorage.getItem("nsesa_tour_seen");
      if (!seen) {
        const timer = setTimeout(() => {
          toast("👋 Welcome to your Shop Portal!", {
            description: "Want a quick 1-minute guided tour of your core features?",
            action: {
              label: "Start Tour",
              onClick: () => setTourActive(true),
            },
            duration: 9000,
          });
          localStorage.setItem("nsesa_tour_seen", "prompted");
        }, 1200);
        return () => clearTimeout(timer);
      }
    } catch {}
  }, []);
  const navItems = getNavItems(session.user);
  const shopName = (session.user.worker_shop_name || "Shop").replace(/_/g, " ");

  const role = session.user.worker_role;
  const perms = (session.user.permissions || {}) as unknown as Record<string, boolean>;
  const canManageWorkers = role === "admin" || role === "super_admin" || !!perms.can_add_others;
  const canSwitchBranch = role === "admin" || role === "super_admin" || !!perms.can_manage_branches || !!perms.is_global;

  // Poll for pending password reset requests if user has permissions to view them
  const { data: pendingResets = [] } = useQuery({
    queryKey: ["pending-password-resets-count"],
    queryFn: async () => {
      const { data } = await api.get("/api/v1/admin/password-resets");
      return data;
    },
    enabled: canManageWorkers,
    refetchInterval: 20000,
    staleTime: 10000,
  });

  const pendingResetsCount = Array.isArray(pendingResets)
    ? pendingResets.length
    : (pendingResets as any)?.count ?? (pendingResets as any)?.requests?.length ?? 0;

  // Fetch current user's profile to get live branch & phone info
  const { data: profile } = useQuery<{ worker_phone?: string | null; worker_branch_name?: string | null }>({
    queryKey: ["dashboard-profile"],
    queryFn: async () => {
      const { data } = await api.get("/api/v1/profile");
      return data;
    },
    staleTime: 10000,
  });

  // Fetch shop branches
  const {
    data: branches = [],
    isLoading: isBranchesLoading,
    isSuccess: isBranchesSuccess,
    isError: isBranchesError,
  } = useQuery<BranchOption[]>({
    queryKey: ["branches"],
    queryFn: async () => {
      const { data } = await api.get("/api/v1/branches");
      return data;
    },
    staleTime: 60000,
  });

  // Only shop admins are required to establish the main branch during onboarding.
  // Workers and super admins are never forced or blocked by branch creation.
  // Guard against false positives: only trigger if the API call actually SUCCEEDED and returned 0 branches.
  const isBranchSetupRequired =
    role === "admin" &&
    isBranchesSuccess &&
    !isBranchesLoading &&
    !isBranchesError &&
    Array.isArray(branches) &&
    branches.length === 0;

  const isPhoneMissing = profile !== undefined && (!profile?.worker_phone || profile.worker_phone.trim() === "");

  // Determine current active operating branch
  const activeBranch = profile?.worker_branch_name || session.user.worker_branch_name || "Main Branch";

  // Main branch detection
  const mainBranchRecord = branches.find((b) => b.is_main);
  const mainBranchName = mainBranchRecord ? mainBranchRecord.branch_name : "Main Branch";

  // User is considered operating in a switched/alternate branch if not on the main branch
  const isSwitchedBranch =
    canSwitchBranch &&
    branches.length > 1 &&
    activeBranch.trim().toLowerCase() !== mainBranchName.trim().toLowerCase();

  const switchBranchMutation = useMutation({
    mutationFn: async (branchName: string | null) => {
      const { data } = await api.post("/api/v1/branches/switch", { branch_name: branchName });
      return data;
    },
    onSuccess: (data, branchName) => {
      queryClient.invalidateQueries({ queryKey: ["dashboard-profile"] });
      queryClient.invalidateQueries({ queryKey: ["branches"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      toast.success(branchName ? `Operating as: ${branchName}` : `Switched to ${mainBranchName}`);
    },
    onError: (err) => {
      toast.error(getErrorMessage(err));
    },
  });

  const mainRef = useRef<HTMLElement>(null);
  const [pendingNavHref, setPendingNavHref] = useState<string | null>(null);

  // Reset scroll and close mobile navigation when changing tabs/pages
  useEffect(() => {
    setPendingNavHref(null);
    setMobileOpen(false);
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  }, [pathname]);

  // Mobile viewport lock safeguard: prevent mobile Safari/Chrome from displacing window scroll
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleScroll = () => {
      if (window.scrollY !== 0 || document.documentElement.scrollTop !== 0) {
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Safety fallback: if navigation stalls or does not trigger route change within 4s, clear pending state
  useEffect(() => {
    if (!pendingNavHref) return;
    const timer = setTimeout(() => {
      setPendingNavHref(null);
    }, 4000);
    return () => clearTimeout(timer);
  }, [pendingNavHref]);

  const isGlobalLoading = switchBranchMutation.isPending || !!pendingNavHref;

  return (
    <div className="flex h-screen h-[100dvh] w-full overflow-hidden bg-gradient-to-br from-zinc-50 to-zinc-100/60 relative">
      {/* Sleek top loading progress bar for page navigation and branch switching */}
      {isGlobalLoading && (
        <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-emerald-100 overflow-hidden">
          <div className="h-full w-full bg-gradient-to-r from-emerald-600 via-teal-400 to-green-500 animate-pulse" />
        </div>
      )}
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-zinc-200 bg-white shadow-sm">
        <SidebarContent
          session={session}
          navItems={navItems}
          pathname={pathname}
          pendingResetsCount={pendingResetsCount}
          isPhoneMissing={isPhoneMissing}
          activeBranch={activeBranch}
          branches={branches}
          canSwitchBranch={canSwitchBranch}
          isSwitchingBranch={switchBranchMutation.isPending}
          onSwitchBranch={(name) => switchBranchMutation.mutate(name)}
          onOpenProfile={() => setProfileModalOpen(true)}
          onOpenChangePassword={() => setPasswordModalOpen(true)}
          onOpenTutorials={() => setTutorialsOpen(true)}
          pendingNavHref={pendingNavHref}
          onNavigateStart={(href) => setPendingNavHref(href)}
        />
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden min-w-0 w-full h-full relative">
        {/* Mobile top bar */}
        <header className="flex md:hidden items-center justify-between border-b border-zinc-200 bg-white px-4 py-3 shrink-0 sticky top-0 z-30 w-full min-h-[56px]">
          <div className="flex items-center gap-3 min-w-0">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="relative">
                  <Menu className="h-5 w-5" />
                  {pendingResetsCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent>
                <SidebarContent
                  session={session}
                  navItems={navItems}
                  pathname={pathname}
                  pendingResetsCount={pendingResetsCount}
                  isPhoneMissing={isPhoneMissing}
                  activeBranch={activeBranch}
                  branches={branches}
                  canSwitchBranch={canSwitchBranch}
                  isSwitchingBranch={switchBranchMutation.isPending}
                  onSwitchBranch={(name) => {
                    switchBranchMutation.mutate(name);
                    setMobileOpen(false);
                  }}
                  onOpenProfile={() => {
                    setMobileOpen(false);
                    setProfileModalOpen(true);
                  }}
                  onOpenChangePassword={() => {
                    setMobileOpen(false);
                    setPasswordModalOpen(true);
                  }}
                  onOpenTutorials={() => {
                    setMobileOpen(false);
                    setTutorialsOpen(true);
                  }}
                  onNavigate={() => setMobileOpen(false)}
                  pendingNavHref={pendingNavHref}
                  onNavigateStart={(href) => setPendingNavHref(href)}
                />
              </SheetContent>
            </Sheet>
            <span className="font-heading font-bold text-zinc-900 capitalize truncate">
              {shopName}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setTutorialsOpen(true)}
              className="h-8 px-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg gap-1"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              <span>Tour</span>
            </Button>
            {canSwitchBranch && branches.length > 1 && (
              <BranchSwitcher
                activeBranch={activeBranch}
                branches={branches}
                canSwitch={canSwitchBranch}
                isPending={switchBranchMutation.isPending}
                onSwitch={(name) => switchBranchMutation.mutate(name)}
              />
            )}
          </div>
        </header>

        <main ref={mainRef} className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-28 sm:pb-32 md:pb-36 overscroll-contain">
          {/* Switched Branch Notification Banner */}
          {isSwitchedBranch && (
            <div className="mb-5 bg-gradient-to-r from-emerald-900 via-teal-900 to-green-950 text-white rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md border border-emerald-700/50 animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-xl bg-white/10 text-emerald-300 flex items-center justify-center shrink-0 border border-white/10">
                  <Building2 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold text-emerald-300 uppercase tracking-wider">
                      Active Operating Context
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/25 text-emerald-200 border border-emerald-400/30">
                      Branch Mode
                    </span>
                  </div>
                  <p className="text-sm font-bold text-white mt-0.5 truncate">
                    Operating as: <span className="underline decoration-emerald-400 underline-offset-4">{activeBranch}</span>
                  </p>
                  <p className="text-[11px] text-emerald-200/80 mt-0.5">
                    All sales, restocks, and records will be tagged under this branch until you switch back.
                  </p>
                </div>
              </div>

              <Button
                size="sm"
                onClick={() => switchBranchMutation.mutate(null)}
                disabled={switchBranchMutation.isPending}
                className="bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs h-8 px-3.5 rounded-xl shrink-0 cursor-pointer transition-all shadow-xs"
              >
                {switchBranchMutation.isPending && switchBranchMutation.variables === null ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    Returning...
                  </>
                ) : (
                  <>
                    <ArrowLeftRight className="h-3.5 w-3.5 mr-1.5" />
                    Return to {mainBranchName}
                  </>
                )}
              </Button>
            </div>
          )}

          {isPhoneMissing && (
            <div className="mb-5 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 border border-amber-200/90 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs animate-in fade-in">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 border border-amber-200">
                  <AlertTriangle className="h-5 w-5 text-amber-700" />
                </div>
                <div>
                  <p className="text-xs font-bold text-amber-900">
                    Action Required: Phone Number Missing
                  </p>
                  <p className="text-[11px] text-amber-700 mt-0.5">
                    Your profile is missing a phone number. Please add it to secure your account and receive SMS alerts.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => setProfileModalOpen(true)}
                className="bg-amber-600 hover:bg-amber-700 text-white text-xs h-8 px-3 rounded-xl shadow-xs shrink-0 cursor-pointer"
              >
                Add Phone Number
              </Button>
            </div>
          )}
          {children}
        </main>
      </div>

      <ChangePasswordModal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
      />
      <WorkerProfileModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        onOpenChangePassword={() => setPasswordModalOpen(true)}
      />

      <TutorialsHubModal
        open={tutorialsOpen}
        onClose={() => setTutorialsOpen(false)}
        onStartTour={() => {
          setTutorialsOpen(false);
          setTourActive(true);
        }}
      />

      <GuidedTourOverlay
        isOpen={tourActive}
        onClose={() => {
          setTourActive(false);
          setMobileOpen(false);
        }}
        onStepChange={(step) => {
          if (typeof window !== "undefined" && window.innerWidth < 1024) {
            const isSidebarItem =
              step.targetSelector.includes("shop-brand") ||
              step.targetSelector.includes("branch-switcher") ||
              step.targetSelector.includes("nav-");
            setMobileOpen(isSidebarItem);
          }
        }}
        steps={TOUR_STEPS}
      />

      {/* Mandatory Main Branch Setup Guard */}
      {isBranchSetupRequired && (
        <MandatoryMainBranchModal shopName={shopName} />
      )}
    </div>
  );
}

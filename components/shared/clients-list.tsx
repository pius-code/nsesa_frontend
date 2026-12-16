"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useSession } from "next-auth/react"
import {
  Loader2,
  Users,
  Plus,
  Pencil,
  Check,
  X,
  Trash2,
  Search,
  ShieldAlert,
  Star,
  MessageSquareReply,
  ShoppingBag,
  TrendingUp,
  ExternalLink,
  Calendar,
  CreditCard,
  StickyNote,
  ChevronRight,
  Store,
  UserCheck,
} from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/axios"
import { cn, getErrorMessage } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"

interface Client {
  id: string
  client_name: string
  client_phone: string | null
  client_email: string | null
  notes: string | null
  created_at?: string
  total_orders?: number
  total_spent?: number
  avg_order_value?: number
  last_visit?: string | null
  review_count?: number
  avg_rating?: number | null
  unreplied_reviews?: number
}

interface ClientTransactionItem {
  product_id: string
  product_name: string
  unit_price: number
  quantity: number
  subtotal: number
}

interface ClientReviewEntry {
  transaction_id: string
  receipt_id: string | null
  rating: number
  review_comment: string | null
  reviewed_at: string | null
  shop_reply: string | null
  shop_replied_at: string | null
  total_price: number
  items: ClientTransactionItem[]
  processed_by: string
  branch_name: string | null
  created_at: string
}

interface ClientTransactionEntry {
  id: string
  receipt_id: string | null
  items: ClientTransactionItem[]
  total_price: number
  payment_mode: string | null
  note: string | null
  processed_by: string
  branch_name: string | null
  status: string
  created_at: string
  rating: number | null
  review_comment: string | null
  reviewed_at: string | null
  shop_reply: string | null
  shop_replied_at: string | null
}

interface ClientTopProduct {
  product_name: string
  quantity: number
  total_spent: number
}

interface ClientPaymentBreakdown {
  payment_mode: string
  count: number
  total: number
}

interface ClientInsights {
  client: Client
  total_orders: number
  returned_orders: number
  pending_orders: number
  total_spent: number
  avg_order_value: number
  first_visit: string | null
  last_visit: string | null
  review_count: number
  avg_rating: number | null
  unreplied_reviews: number
  rating_breakdown: Record<string, number>
  top_products: ClientTopProduct[]
  payment_breakdown: ClientPaymentBreakdown[]
  reviews: ClientReviewEntry[]
  transactions: ClientTransactionEntry[]
}

type ClientFilter = "all" | "reviewed" | "needs_reply" | "repeat"
type ModalTab = "reviews" | "history" | "analytics"

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
  }).format(amount || 0)
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return "—"
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function formatDateTime(iso: string | null | undefined) {
  if (!iso) return "—"
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function formatPaymentMode(mode: string | null | undefined) {
  if (!mode) return "Other"
  if (mode.toLowerCase() === "momo") return "MoMo"
  return mode.charAt(0).toUpperCase() + mode.slice(1)
}

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const handle = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(handle)
  }, [value, delayMs])
  return debounced
}

function useClients(query: string, enabled: boolean) {
  const debouncedQuery = useDebouncedValue(query.trim(), 300)
  return useQuery<Client[]>({
    queryKey: ["clients", debouncedQuery],
    queryFn: async () => {
      const { data } = await api.get("/api/v1/clients", {
        params: { q: debouncedQuery || undefined, limit: 100 },
      })
      return data
    },
    enabled,
    staleTime: 60 * 1000,
  })
}

function StarRow({ rating, size = "sm" }: { rating: number; size?: "sm" | "md" }) {
  const dim = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5"
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn(
            dim,
            star <= rating ? "fill-amber-400 text-amber-400" : "text-zinc-200 fill-zinc-100"
          )}
        />
      ))}
    </div>
  )
}

function ClientReviewCard({
  review,
  clientId,
  canReply,
}: {
  review: ClientReviewEntry
  clientId: string
  canReply: boolean
}) {
  const queryClient = useQueryClient()
  const [replyOpen, setReplyOpen] = useState(false)
  const [replyText, setReplyText] = useState(review.shop_reply || "")

  const replyMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post(`/api/v1/transactions/${review.transaction_id}/reply`, {
        reply: replyText.trim(),
      })
      return data
    },
    onSuccess: () => {
      toast.success("Reply saved successfully")
      setReplyOpen(false)
      queryClient.invalidateQueries({ queryKey: ["client-insights", clientId] })
      queryClient.invalidateQueries({ queryKey: ["clients"] })
      queryClient.invalidateQueries({ queryKey: ["transactions"] })
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Failed to submit reply"))
    },
  })

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 space-y-3 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <StarRow rating={review.rating} size="md" />
            <span className="text-xs font-bold text-zinc-800">{review.rating}.0 / 5</span>
            {!review.shop_reply && (
              <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                Awaiting Reply
              </span>
            )}
          </div>
          <p className="text-[11px] text-zinc-500">
            Reviewed {formatDateTime(review.reviewed_at || review.created_at)}
            {review.branch_name ? ` · ${review.branch_name}` : ""}
            {review.processed_by ? ` · Served by ${review.processed_by}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-zinc-800 bg-zinc-100 px-2.5 py-1 rounded-lg">
            {formatCurrency(review.total_price)}
          </span>
          {review.receipt_id && (
            <Link
              href={`/receipts/${review.receipt_id}`}
              target="_blank"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg transition-colors min-h-[32px]"
            >
              <span>Receipt</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          )}
        </div>
      </div>

      {review.items.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {review.items.map((item, idx) => (
            <span
              key={`${item.product_id}-${idx}`}
              className="text-[11px] px-2 py-0.5 rounded-md bg-zinc-50 border border-zinc-200 text-zinc-600"
            >
              {item.product_name} × {item.quantity}
            </span>
          ))}
        </div>
      )}

      {review.review_comment ? (
        <div className="rounded-lg bg-amber-50/60 border border-amber-200/70 px-3 py-2.5 text-xs text-zinc-700 italic leading-relaxed">
          &ldquo;{review.review_comment}&rdquo;
        </div>
      ) : (
        <p className="text-xs text-zinc-400 italic">Rated {review.rating} stars with no written comment.</p>
      )}

      {review.shop_reply && (
        <div className="pl-3 border-l-2 border-emerald-500 py-2 bg-emerald-50/70 rounded-r-lg px-3 text-xs text-emerald-900 space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[11px] text-emerald-800">Shop Reply</span>
            {review.shop_replied_at && (
              <span className="text-[10px] text-emerald-700/75">
                {formatDateTime(review.shop_replied_at)}
              </span>
            )}
          </div>
          <p className="leading-relaxed">{review.shop_reply}</p>
        </div>
      )}

      {canReply && (
        <div className="pt-1">
          {!replyOpen ? (
            <button
              type="button"
              onClick={() => {
                setReplyText(review.shop_reply || "")
                setReplyOpen(true)
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer min-h-[36px]"
            >
              <MessageSquareReply className="h-3.5 w-3.5" />
              <span>{review.shop_reply ? "Edit Shop Reply" : "Reply to Customer Feedback"}</span>
            </button>
          ) : (
            <div className="space-y-2 pt-2 border-t border-zinc-100">
              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a friendly response to this client's review..."
                rows={3}
                className="w-full text-xs p-2.5 rounded-lg border border-zinc-300 bg-white text-zinc-800 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setReplyOpen(false)}
                  disabled={replyMutation.isPending}
                  className="min-h-[38px]"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => replyMutation.mutate()}
                  disabled={replyMutation.isPending || !replyText.trim()}
                  className="min-h-[38px]"
                >
                  {replyMutation.isPending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Posting...</span>
                    </>
                  ) : (
                    <span>Post Reply</span>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function ClientInsightsModal({
  clientId,
  canEdit,
  canReply,
  onClose,
}: {
  clientId: string
  canEdit: boolean
  canReply: boolean
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [selectedTab, setSelectedTab] = useState<ModalTab | null>(null)
  const [notesDraft, setNotesDraft] = useState<string | null>(null)

  const {
    data: insights,
    isLoading,
    isError,
  } = useQuery<ClientInsights>({
    queryKey: ["client-insights", clientId],
    queryFn: async () => {
      const { data } = await api.get(`/api/v1/clients/${clientId}/insights`)
      return data
    },
    staleTime: 30 * 1000,
  })

  const defaultTab: ModalTab =
    insights && insights.review_count === 0 && insights.transactions.length > 0
      ? "history"
      : "reviews"
  const activeTab = selectedTab ?? defaultTab
  const currentNotes = notesDraft ?? (insights?.client.notes || "")

  const saveNotesMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.patch(`/api/v1/clients/${clientId}`, {
        notes: currentNotes.trim() || null,
      })
      return data
    },
    onSuccess: () => {
      toast.success("Client notes updated")
      setNotesDraft(null)
      queryClient.invalidateQueries({ queryKey: ["client-insights", clientId] })
      queryClient.invalidateQueries({ queryKey: ["clients"] })
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Failed to update notes"))
    },
  })

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-zinc-50 w-full sm:max-w-3xl sm:rounded-2xl rounded-t-2xl border border-zinc-200 shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-white px-5 py-4 border-b border-zinc-200 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold text-zinc-900 truncate">
                {insights?.client.client_name || "Client Profile"}
              </h2>
              {insights && insights.unreplied_reviews > 0 && (
                <Badge className="bg-amber-100 text-amber-800 border border-amber-200 hover:bg-amber-100">
                  {insights.unreplied_reviews} Needs Reply
                </Badge>
              )}
            </div>
            {insights && (
              <p className="text-xs text-zinc-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>
                  {[insights.client.client_phone, insights.client.client_email]
                    .filter(Boolean)
                    .join(" · ") || "No phone or email on file"}
                </span>
                {insights.client.created_at && (
                  <span>· Client since {formatDate(insights.client.created_at)}</span>
                )}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close client details"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {isLoading ? (
            <div className="flex items-center justify-center py-20 gap-2 text-zinc-400 text-sm">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Loading client analytics & reviews...</span>
            </div>
          ) : isError || !insights ? (
            <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
              Could not load client insights. Please try again.
            </div>
          ) : (
            <>
              {/* KPI Summary Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white rounded-xl border border-zinc-200 p-3.5 shadow-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Lifetime Spend
                  </p>
                  <p className="text-base sm:text-lg font-bold text-zinc-900 mt-1">
                    {formatCurrency(insights.total_spent)}
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Avg {formatCurrency(insights.avg_order_value)} / order
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-zinc-200 p-3.5 shadow-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Orders
                  </p>
                  <p className="text-base sm:text-lg font-bold text-zinc-900 mt-1">
                    {insights.total_orders}
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    {insights.pending_orders > 0 || insights.returned_orders > 0
                      ? `${insights.pending_orders} pending · ${insights.returned_orders} returned`
                      : "Completed purchases"}
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-zinc-200 p-3.5 shadow-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Client Rating
                  </p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400 shrink-0" />
                    <p className="text-base sm:text-lg font-bold text-zinc-900">
                      {insights.avg_rating !== null ? `${insights.avg_rating} / 5` : "—"}
                    </p>
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    {insights.review_count} review{insights.review_count !== 1 ? "s" : ""}
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-zinc-200 p-3.5 shadow-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Last Visit
                  </p>
                  <p className="text-sm sm:text-base font-bold text-zinc-900 mt-1">
                    {formatDate(insights.last_visit)}
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    First: {formatDate(insights.first_visit)}
                  </p>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="grid grid-cols-3 gap-1.5 bg-zinc-200/70 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setSelectedTab("reviews")}
                  className={cn(
                    "min-h-[42px] px-2 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                    activeTab === "reviews"
                      ? "bg-white text-zinc-900 shadow-xs"
                      : "text-zinc-600 hover:text-zinc-900"
                  )}
                >
                  <Star className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                  <span className="truncate">Reviews ({insights.review_count})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedTab("history")}
                  className={cn(
                    "min-h-[42px] px-2 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                    activeTab === "history"
                      ? "bg-white text-zinc-900 shadow-xs"
                      : "text-zinc-600 hover:text-zinc-900"
                  )}
                >
                  <ShoppingBag className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">Orders ({insights.transactions.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedTab("analytics")}
                  className={cn(
                    "min-h-[42px] px-2 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                    activeTab === "analytics"
                      ? "bg-white text-zinc-900 shadow-xs"
                      : "text-zinc-600 hover:text-zinc-900"
                  )}
                >
                  <TrendingUp className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                  <span className="truncate">Analytics & Notes</span>
                </button>
              </div>

              {/* Tab 1: Reviews & Replies */}
              {activeTab === "reviews" && (
                <div className="space-y-4">
                  {insights.review_count > 0 && (
                    <div className="bg-white rounded-xl border border-zinc-200 p-4 space-y-2.5">
                      <p className="text-xs font-semibold text-zinc-700">Rating Breakdown</p>
                      <div className="space-y-1.5">
                        {[5, 4, 3, 2, 1].map((star) => {
                          const count = insights.rating_breakdown[String(star)] || 0
                          const pct =
                            insights.review_count > 0
                              ? Math.round((count / insights.review_count) * 100)
                              : 0
                          return (
                            <div key={star} className="flex items-center gap-2.5 text-xs">
                              <span className="w-8 font-medium text-zinc-600 flex items-center gap-0.5">
                                {star}
                                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              </span>
                              <div className="flex-1 h-2 rounded-full bg-zinc-100 overflow-hidden">
                                <div
                                  className="h-full bg-amber-400 rounded-full transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="w-6 text-right text-zinc-500 font-medium">{count}</span>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {insights.reviews.length === 0 ? (
                    <div className="bg-white rounded-xl border border-dashed border-zinc-300 py-12 px-4 text-center">
                      <Star className="h-8 w-8 text-zinc-300 mx-auto mb-2" />
                      <p className="text-sm font-medium text-zinc-700">No reviews from this client yet</p>
                      <p className="text-xs text-zinc-400 mt-1 max-w-sm mx-auto">
                        When this client rates a purchase from their receipt link, their rating, message, and your shop&apos;s replies will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {insights.reviews.map((review) => (
                        <ClientReviewCard
                          key={review.transaction_id}
                          review={review}
                          clientId={clientId}
                          canReply={canReply}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Purchase History */}
              {activeTab === "history" && (
                <div className="space-y-3">
                  {insights.transactions.length === 0 ? (
                    <div className="bg-white rounded-xl border border-dashed border-zinc-300 py-12 px-4 text-center">
                      <ShoppingBag className="h-8 w-8 text-zinc-300 mx-auto mb-2" />
                      <p className="text-sm font-medium text-zinc-700">No purchases recorded yet</p>
                      <p className="text-xs text-zinc-400 mt-1">
                        Orders linked to this client or matching their phone number will appear here.
                      </p>
                    </div>
                  ) : (
                    insights.transactions.map((tx) => (
                      <div
                        key={tx.id}
                        className="bg-white rounded-xl border border-zinc-200 p-4 space-y-2.5 shadow-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-zinc-900">
                                {formatCurrency(tx.total_price)}
                              </span>
                              <Badge
                                variant={
                                  tx.status === "success"
                                    ? "default"
                                    : tx.status === "returned"
                                    ? "destructive"
                                    : "secondary"
                                }
                                className="capitalize text-[10px]"
                              >
                                {tx.status}
                              </Badge>
                              {tx.payment_mode && (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600">
                                  {formatPaymentMode(tx.payment_mode)}
                                </span>
                              )}
                              {tx.rating && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                  {tx.rating}/5
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-zinc-500 flex flex-wrap items-center gap-x-2">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {formatDateTime(tx.created_at)}
                              </span>
                              {tx.branch_name && (
                                <span className="inline-flex items-center gap-1">
                                  <Store className="h-3 w-3" />
                                  {tx.branch_name}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1">
                                <UserCheck className="h-3 w-3" />
                                {tx.processed_by}
                              </span>
                            </p>
                          </div>

                          {tx.receipt_id && (
                            <Link
                              href={`/receipts/${tx.receipt_id}`}
                              target="_blank"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg transition-colors min-h-[32px]"
                            >
                              <span>{tx.receipt_id}</span>
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          )}
                        </div>

                        {tx.items.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {tx.items.map((item, idx) => (
                              <span
                                key={`${item.product_id}-${idx}`}
                                className="text-[11px] px-2 py-0.5 rounded-md bg-zinc-50 border border-zinc-200 text-zinc-700"
                              >
                                {item.product_name} × {item.quantity} ({formatCurrency(item.subtotal)})
                              </span>
                            ))}
                          </div>
                        )}

                        {tx.note && (
                          <p className="text-xs text-zinc-500 bg-zinc-50 rounded-lg px-2.5 py-1.5 border border-zinc-100">
                            Note: {tx.note}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Tab 3: Analytics & Notes */}
              {activeTab === "analytics" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Top Products */}
                    <div className="bg-white rounded-xl border border-zinc-200 p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <ShoppingBag className="h-4 w-4 text-emerald-700" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-600">
                          Top Purchased Products
                        </h3>
                      </div>
                      {insights.top_products.length === 0 ? (
                        <p className="text-xs text-zinc-400">No completed purchases yet.</p>
                      ) : (
                        <div className="space-y-2">
                          {insights.top_products.map((prod) => (
                            <div
                              key={prod.product_name}
                              className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-zinc-100 last:border-0"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-zinc-800 truncate">{prod.product_name}</p>
                                <p className="text-[11px] text-zinc-400">{prod.quantity} unit{prod.quantity !== 1 ? "s" : ""}</p>
                              </div>
                              <span className="font-semibold text-zinc-800 shrink-0">
                                {formatCurrency(prod.total_spent)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Payment Preferences */}
                    <div className="bg-white rounded-xl border border-zinc-200 p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <CreditCard className="h-4 w-4 text-emerald-700" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-600">
                          Payment Preferences
                        </h3>
                      </div>
                      {insights.payment_breakdown.length === 0 ? (
                        <p className="text-xs text-zinc-400">No completed payment data yet.</p>
                      ) : (
                        <div className="space-y-2">
                          {insights.payment_breakdown.map((pm) => (
                            <div
                              key={pm.payment_mode}
                              className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-zinc-100 last:border-0"
                            >
                              <div>
                                <p className="font-medium text-zinc-800">
                                  {formatPaymentMode(pm.payment_mode)}
                                </p>
                                <p className="text-[11px] text-zinc-400">
                                  {pm.count} order{pm.count !== 1 ? "s" : ""}
                                </p>
                              </div>
                              <span className="font-semibold text-zinc-800">
                                {formatCurrency(pm.total)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Staff Notes */}
                  <div className="bg-white rounded-xl border border-zinc-200 p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <StickyNote className="h-4 w-4 text-amber-600" />
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-600">
                        Shop Tracking Notes
                      </h3>
                    </div>
                    <textarea
                      value={currentNotes}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      readOnly={!canEdit}
                      rows={3}
                      placeholder={
                        canEdit
                          ? "Add helpful notes about this client (e.g. delivery preference, VIP status, follow-up reminder)..."
                          : "No notes saved for this client."
                      }
                      className="w-full text-xs p-3 rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white text-zinc-800 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                    {canEdit && (
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => saveNotesMutation.mutate()}
                          disabled={
                            saveNotesMutation.isPending ||
                            currentNotes.trim() === (insights.client.notes || "").trim()
                          }
                          className="min-h-[40px]"
                        >
                          {saveNotesMutation.isPending ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>Saving...</span>
                            </>
                          ) : (
                            <span>Save Notes</span>
                          )}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export function ClientsList() {
  const queryClient = useQueryClient()
  const { data: session } = useSession()

  const role = session?.user?.worker_role
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const perms = ((session?.user as any)?.permissions || {}) as Record<string, boolean>
  const isAdmin = role === "admin" || role === "super_admin"

  const canSee = isAdmin || !!perms.can_see_clients
  const canAdd = isAdmin || !!perms.can_add_clients
  const canEdit = isAdmin || !!perms.can_edit_clients
  const canReply = isAdmin || !!perms.can_manage_orders
  const canDelete = isAdmin

  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<ClientFilter>("all")
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null)
  const { data: clients = [], isLoading, isError } = useClients(search, canSee)

  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [notes, setNotes] = useState("")

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState("")
  const [editPhone, setEditPhone] = useState("")
  const [editEmail, setEditEmail] = useState("")
  const [editNotes, setEditNotes] = useState("")

  const [deletingId, setDeletingId] = useState<string | null>(null)

  const summaryStats = useMemo(() => {
    const withReviews = clients.filter((c) => (c.review_count || 0) > 0).length
    const needsReply = clients.reduce((sum, c) => sum + (c.unreplied_reviews || 0), 0)
    const repeatBuyers = clients.filter((c) => (c.total_orders || 0) >= 2).length
    const totalSpend = clients.reduce((sum, c) => sum + (c.total_spent || 0), 0)
    return { withReviews, needsReply, repeatBuyers, totalSpend }
  }, [clients])

  const filteredClients = useMemo(() => {
    if (filter === "reviewed") return clients.filter((c) => (c.review_count || 0) > 0)
    if (filter === "needs_reply") return clients.filter((c) => (c.unreplied_reviews || 0) > 0)
    if (filter === "repeat") return clients.filter((c) => (c.total_orders || 0) >= 2)
    return clients
  }, [clients, filter])

  function startEdit(client: Client) {
    setEditingId(client.id)
    setEditName(client.client_name)
    setEditPhone(client.client_phone ?? "")
    setEditEmail(client.client_email ?? "")
    setEditNotes(client.notes ?? "")
  }

  function cancelEdit() {
    setEditingId(null)
  }

  const addMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post("/api/v1/clients", {
        client_name: name.trim(),
        client_phone: phone.trim() || null,
        client_email: email.trim() || null,
        notes: notes.trim() || null,
      })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] })
      toast.success("Client added successfully!")
      setName("")
      setPhone("")
      setEmail("")
      setNotes("")
      setShowForm(false)
    },
    onError: (err: unknown) => {
      const msg = getErrorMessage(err, "Failed to add client. Phone number may already be registered.")
      toast.error(msg)
    },
  })

  const updateMutation = useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.patch(`/api/v1/clients/${id}`, {
        client_name: editName.trim(),
        client_phone: editPhone.trim() || null,
        client_email: editEmail.trim() || null,
        notes: editNotes.trim() || null,
      })
      return data
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["clients"] })
      queryClient.invalidateQueries({ queryKey: ["client-insights", id] })
      toast.success("Client updated successfully!")
      cancelEdit()
    },
    onError: (err: unknown) => {
      const msg = getErrorMessage(err, "Failed to update client.")
      toast.error(msg)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.delete(`/api/v1/clients/${id}`)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] })
      toast.success("Client deleted.")
      setDeletingId(null)
    },
    onError: (err: unknown) => {
      const msg = getErrorMessage(err, "Failed to delete client.")
      toast.error(msg)
    },
  })

  if (!canSee) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 bg-white py-16 text-center">
        <ShieldAlert className="h-10 w-10 text-amber-500 mb-3" />
        <p className="text-base font-semibold text-zinc-800">Access Restricted</p>
        <p className="text-xs text-zinc-500 mt-1 max-w-sm">
          You don&apos;t have permission to view clients. Contact your administrator if you need access.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5 pb-12 sm:pb-16">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-zinc-900">Clients</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Track client spend, visit history, and receipt reviews · Click any client for full insights
          </p>
        </div>
        {canAdd && (
          <Button
            onClick={() => setShowForm((v) => !v)}
            variant={showForm ? "outline" : "default"}
            className="min-h-[42px]"
          >
            <Plus className="h-4 w-4" />
            Add Client
          </Button>
        )}
      </div>

      {/* Overview Stats */}
      {clients.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-zinc-200 p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Total Clients
            </p>
            <p className="text-lg font-bold text-zinc-900 mt-1">{clients.length}</p>
            <p className="text-[11px] text-zinc-500">{summaryStats.repeatBuyers} repeat buyers</p>
          </div>

          <div className="bg-white rounded-xl border border-zinc-200 p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Tracked Spend
            </p>
            <p className="text-lg font-bold text-zinc-900 mt-1">
              {formatCurrency(summaryStats.totalSpend)}
            </p>
            <p className="text-[11px] text-zinc-500">Across listed clients</p>
          </div>

          <div className="bg-white rounded-xl border border-zinc-200 p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Reviewed Clients
            </p>
            <p className="text-lg font-bold text-zinc-900 mt-1">{summaryStats.withReviews}</p>
            <p className="text-[11px] text-zinc-500">Left receipt feedback</p>
          </div>

          <div className="bg-white rounded-xl border border-zinc-200 p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Needs Reply
            </p>
            <p
              className={cn(
                "text-lg font-bold mt-1",
                summaryStats.needsReply > 0 ? "text-amber-600" : "text-zinc-900"
              )}
            >
              {summaryStats.needsReply}
            </p>
            <p className="text-[11px] text-zinc-500">Unanswered reviews</p>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 pointer-events-none" />
          <Input
            placeholder="Search by name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-11"
          />
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: "all" as const, label: `All (${clients.length})` },
            { id: "reviewed" as const, label: `With Reviews (${summaryStats.withReviews})` },
            {
              id: "needs_reply" as const,
              label: `Needs Reply (${clients.filter((c) => (c.unreplied_reviews || 0) > 0).length})`,
            },
            { id: "repeat" as const, label: `Repeat Buyers (${summaryStats.repeatBuyers})` },
          ].map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              className={cn(
                "shrink-0 min-h-[38px] px-3.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer",
                filter === chip.id
                  ? "bg-emerald-700 text-white border-emerald-700"
                  : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50"
              )}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            addMutation.mutate()
          }}
          className="bg-white rounded-xl border border-zinc-200 shadow-sm px-5 py-5 space-y-4"
        >
          <p className="text-sm font-semibold text-zinc-700">New Client</p>

          <div className="space-y-1.5">
            <Label htmlFor="client_name">
              Name <span className="text-red-500">*</span>
            </Label>
            <Input id="client_name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="client_phone">Phone</Label>
              <Input id="client_phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Optional" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="client_email">Email</Label>
              <Input id="client_email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Optional" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="client_notes">Notes</Label>
            <Input
              id="client_notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional tracking notes (e.g. prefers MoMo, delivery address)"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <Button type="submit" disabled={addMutation.isPending || name.trim() === ""} className="flex-1 min-h-[42px]">
              {addMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Add Client"
              )}
            </Button>
            <Button type="button" variant="outline" onClick={() => setShowForm(false)} className="min-h-[42px]">
              Cancel
            </Button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-20 gap-2 text-zinc-400 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading clients...
        </div>
      ) : isError ? (
        <div className="rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-red-600 text-sm">
          Failed to load clients. Please refresh.
        </div>
      ) : filteredClients.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-white py-16 text-center px-4">
          <Users className="h-10 w-10 text-zinc-300 mb-3" />
          <p className="text-sm font-medium text-zinc-600">
            {clients.length === 0 ? "No clients yet" : "No clients match this filter"}
          </p>
          {clients.length === 0 && canAdd && (
            <p className="text-xs text-zinc-400 mt-1">Add your first client above</p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filteredClients.map((client) => {
            const isEditing = editingId === client.id
            const isSaving = updateMutation.isPending && editingId === client.id
            const isDeleting = deleteMutation.isPending && deleteMutation.variables === client.id

            if (deletingId === client.id) {
              return (
                <div key={client.id} className="rounded-xl bg-red-50 border border-red-200 px-4 py-3.5">
                  <p className="text-sm text-red-700">
                    Delete <span className="font-semibold">{client.client_name}</span>? This can&apos;t be undone.
                  </p>
                  <div className="flex justify-end gap-2 mt-3">
                    <Button size="sm" variant="outline" onClick={() => setDeletingId(null)} disabled={isDeleting} className="min-h-[38px]">
                      <X className="h-3.5 w-3.5" />
                      Cancel
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => deleteMutation.mutate(client.id)} disabled={isDeleting} className="min-h-[38px]">
                      {isDeleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      Delete
                    </Button>
                  </div>
                </div>
              )
            }

            if (isEditing) {
              return (
                <div key={client.id} className="bg-white rounded-xl border border-zinc-200 px-4 py-4">
                  <div className="flex flex-col gap-2.5">
                    <Input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Name" autoFocus />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} placeholder="Phone" />
                      <Input value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="Email" />
                    </div>
                    <Input value={editNotes} onChange={(e) => setEditNotes(e.target.value)} placeholder="Tracking notes" />
                    <div className="flex gap-2 justify-end pt-1">
                      <Button size="sm" variant="outline" onClick={cancelEdit} disabled={isSaving} className="min-h-[38px]">
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </Button>
                      <Button size="sm" onClick={() => updateMutation.mutate(client.id)} disabled={isSaving || editName.trim() === ""} className="min-h-[38px]">
                        {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                        Save
                      </Button>
                    </div>
                  </div>
                </div>
              )
            }

            return (
              <div
                key={client.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedClientId(client.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    setSelectedClientId(client.id)
                  }
                }}
                className="group bg-white rounded-xl border border-zinc-200 hover:border-emerald-300 hover:shadow-sm px-4 py-3.5 transition-all cursor-pointer text-left"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-zinc-900 truncate group-hover:text-emerald-800 transition-colors">
                        {client.client_name}
                      </p>
                      {(client.unreplied_reviews || 0) > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                          {client.unreplied_reviews} Needs Reply
                        </span>
                      )}
                      {client.avg_rating !== null && client.avg_rating !== undefined && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {client.avg_rating} ({client.review_count})
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-zinc-500 truncate">
                      {[client.client_phone, client.client_email].filter(Boolean).join(" · ") || "No contact info"}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500 pt-0.5">
                      <span className="font-medium text-zinc-700">
                        {client.total_orders || 0} order{(client.total_orders || 0) === 1 ? "" : "s"}
                      </span>
                      <span className="font-semibold text-emerald-700">
                        {formatCurrency(client.total_spent || 0)}
                      </span>
                      {client.last_visit && (
                        <span>Last visit: {formatDate(client.last_visit)}</span>
                      )}
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => startEdit(client)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
                        title="Edit client"
                        aria-label={`Edit ${client.client_name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeletingId(client.id)}
                        disabled={isDeleting}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-40 transition-colors cursor-pointer"
                        title="Delete client"
                        aria-label={`Delete ${client.client_name}`}
                      >
                        {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedClientId(client.id)}
                      className="min-h-[40px] min-w-[32px] flex items-center justify-center rounded-lg text-zinc-300 group-hover:text-emerald-700 transition-colors cursor-pointer"
                      aria-label={`View insights for ${client.client_name}`}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {selectedClientId && (
        <ClientInsightsModal
          key={selectedClientId}
          clientId={selectedClientId}
          canEdit={canEdit}
          canReply={canReply}
          onClose={() => setSelectedClientId(null)}
        />
      )}
    </div>
  )
}

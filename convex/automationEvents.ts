import { v } from "convex/values";
import {
  query,
  internalMutation,
  internalQuery,
} from "./_generated/server";
import { requireAuth } from "./lib/auth";

export const logEvent = internalMutation({
  args: {
    type: v.union(
      v.literal("request_notification"),
      v.literal("overdue_reminder"),
      v.literal("return_confirmation"),
      v.literal("admin_action")
    ),
    status: v.union(v.literal("pending"), v.literal("sent"), v.literal("failed")),
    referenceId: v.string(),
    payload: v.any(),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return ctx.db.insert("automationEvents", {
      type: args.type,
      status: args.status,
      referenceId: args.referenceId,
      payload: args.payload,
      attempts: 1,
      lastAttemptAt: Date.now(),
      sentAt: args.status === "sent" ? Date.now() : undefined,
      error: args.error,
    });
  },
});

export const getOverdueLoans = internalQuery({
  args: {},
  handler: async (ctx) => {
    const today = new Date().toISOString().split("T")[0];

    const activeLoans = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();

    const overdue = activeLoans.filter((loan) => loan.endDate < today);

    const enriched = await Promise.all(
      overdue.map(async (loan) => {
        const borrower = await ctx.db.get(loan.borrowerId);
        const lender = await ctx.db.get(loan.lenderId);
        const tool = await ctx.db.get(loan.toolId);
        return {
          loanId: loan._id,
          toolName: tool?.name ?? "Unknown",
          borrowerEmail: borrower?.email ?? "",
          borrowerName: borrower?.name ?? "Unknown",
          lenderName: lender?.name ?? "Unknown",
          startDate: loan.startDate,
          endDate: loan.endDate,
          lastReminderSentAt: loan.lastReminderSentAt,
        };
      })
    );

    return enriched;
  },
});

export const markReminded = internalMutation({
  args: {
    loanId: v.id("loans"),
    date: v.string(),
  },
  handler: async (ctx, { loanId, date }) => {
    const loan = await ctx.db.get(loanId);
    if (!loan) return;
    if (loan.status === "returned") return;
    if (loan.lastReminderSentAt === date) return;

    await ctx.db.patch(loanId, { lastReminderSentAt: date });
  },
});

export const getUserEmail = internalQuery({
  args: { referenceId: v.string() },
  handler: async (ctx, { referenceId }) => {
    const requestId = ctx.db.normalizeId("borrowRequests", referenceId);
    if (!requestId) return null;
    const request = await ctx.db.get(requestId);
    if (!request) return null;

    const borrower = await ctx.db.get(request.borrowerId);
    const tool = await ctx.db.get(request.toolId);
    const lender = tool ? await ctx.db.get(tool.ownerId) : null;

    return {
      borrowerEmail: borrower?.email ?? "",
      borrowerName: borrower?.name ?? "Unknown",
      lenderEmail: lender?.email ?? "",
      lenderName: lender?.name ?? "Unknown",
      toolName: tool?.name ?? "Unknown",
    };
  },
});

export const listByReference = query({
  args: { referenceId: v.string() },
  handler: async (ctx, { referenceId }) => {
    await requireAuth(ctx);
    const events = await ctx.db
      .query("automationEvents")
      .withIndex("by_reference", (q) => q.eq("referenceId", referenceId))
      .order("desc")
      .take(20);

    return events.map((e) => ({
      _id: e._id,
      type: e.type,
      status: e.status,
      channel: e.payload?.channel ?? "email",
      sentAt: e.sentAt,
      _creationTime: e._creationTime,
    }));
  },
});

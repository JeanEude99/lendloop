import { ConvexError, v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { requireAuth } from "./lib/auth";

export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const user = await requireAuth(ctx);

    const loan = await ctx.db.get(loanId);
    if (!loan) throw new ConvexError("Loan not found");

    if (loan.status === "returned") return;

    if (loan.lenderId !== user._id && user.role !== "admin") {
      throw new ConvexError("Only the lender can mark a loan as returned");
    }

    await ctx.db.patch(loanId, {
      status: "returned",
      returnedAt: Date.now(),
    });

    await ctx.db.patch(loan.toolId, { isAvailable: true });

    const tool = await ctx.db.get(loan.toolId);
    const borrower = await ctx.db.get(loan.borrowerId);
    const lender = await ctx.db.get(loan.lenderId);
    await ctx.scheduler.runAfter(0, internal.webhooks.dispatchWebhook, {
      eventType: "loan_returned",
      requestId: loan.borrowRequestId,
      toolName: tool?.name ?? "Unknown",
      borrowerName: borrower?.name ?? "Unknown",
      lenderName: lender?.name ?? "Unknown",
      loanId: loanId,
    });
  },
});

export const listMyActiveLoans = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireAuth(ctx);

    const asLender = await ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", user._id))
      .filter((q) => q.eq(q.field("status"), "active"))
      .collect();

    const asBorrower = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .filter((q) => q.eq(q.field("status"), "active"))
      .collect();

    const enrichLoan = async (loan: typeof asLender[number]) => {
      const tool = await ctx.db.get(loan.toolId);
      const borrower = await ctx.db.get(loan.borrowerId);
      const lender = await ctx.db.get(loan.lenderId);
      return {
        _id: loan._id,
        toolName: tool?.name ?? "Unknown",
        borrowerName: borrower?.name ?? "Unknown",
        lenderName: lender?.name ?? "Unknown",
        startDate: loan.startDate,
        endDate: loan.endDate,
        status: loan.status,
        isLender: loan.lenderId === user._id,
      };
    };

    const lenderLoans = await Promise.all(asLender.map(enrichLoan));
    const borrowerLoans = await Promise.all(asBorrower.map(enrichLoan));

    return { asLender: lenderLoans, asBorrower: borrowerLoans };
  },
});

export const dashboardCounts = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireAuth(ctx);

    const myTools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();

    const myToolIds = new Set(myTools.map((t) => t._id));

    const allRequests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .collect();
    const pendingIncoming = allRequests.filter((r) => myToolIds.has(r.toolId));

    const activeBorrowed = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .filter((q) => q.eq(q.field("status"), "active"))
      .collect();

    const activeLent = await ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", user._id))
      .filter((q) => q.eq(q.field("status"), "active"))
      .collect();

    return {
      myToolsCount: myTools.filter((t) => !t.isSuspended).length,
      pendingIncomingCount: pendingIncoming.length,
      activeBorrowedCount: activeBorrowed.length,
      activeLentCount: activeLent.length,
    };
  },
});

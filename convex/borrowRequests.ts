import { ConvexError, v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { requireAuth } from "./lib/auth";

function datesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export const create = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
    message: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireAuth(ctx);
    if (user.isSuspended) {
      throw new ConvexError("Your account is suspended");
    }

    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new ConvexError("Tool not found");
    if (tool.ownerId === user._id) {
      throw new ConvexError("You cannot borrow your own tool");
    }
    if (!tool.isAvailable) {
      throw new ConvexError("Tool is no longer available");
    }
    if (tool.isSuspended) {
      throw new ConvexError("This tool has been suspended");
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(args.startDate) || isNaN(Date.parse(args.startDate))) {
      throw new ConvexError("Invalid start date format (expected YYYY-MM-DD)");
    }
    if (!dateRegex.test(args.endDate) || isNaN(Date.parse(args.endDate))) {
      throw new ConvexError("Invalid end date format (expected YYYY-MM-DD)");
    }

    const today = new Date().toISOString().split("T")[0];
    if (args.startDate < today) {
      throw new ConvexError("Start date must be today or later");
    }
    if (args.endDate <= args.startDate) {
      throw new ConvexError("End date must be after start date");
    }

    if (args.message && args.message.length > 500) {
      throw new ConvexError("Message must be at most 500 characters");
    }

    const existingLoans = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", args.toolId))
      .filter((q) => q.eq(q.field("status"), "active"))
      .collect();

    for (const loan of existingLoans) {
      if (datesOverlap(args.startDate, args.endDate, loan.startDate, loan.endDate)) {
        throw new ConvexError("Requested dates overlap with an existing loan");
      }
    }

    const owner = await ctx.db.get(tool.ownerId);

    const requestId = await ctx.db.insert("borrowRequests", {
      toolId: args.toolId,
      borrowerId: user._id,
      startDate: args.startDate,
      endDate: args.endDate,
      message: args.message,
      status: "pending",
    });

    await ctx.scheduler.runAfter(0, internal.webhooks.dispatchWebhook, {
      eventType: "request_created",
      requestId: requestId,
      toolName: tool.name,
      borrowerName: user.name,
      lenderName: owner?.name ?? "Unknown",
    });

    return requestId;
  },
});

export const approve = mutation({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, { requestId }) => {
    const user = await requireAuth(ctx);

    const request = await ctx.db.get(requestId);
    if (!request) throw new ConvexError("Request not found");
    if (request.status !== "pending") {
      throw new ConvexError("Request is no longer pending");
    }

    const tool = await ctx.db.get(request.toolId);
    if (!tool) throw new ConvexError("Tool not found");
    if (tool.ownerId !== user._id) {
      throw new ConvexError("Only the tool owner can approve requests");
    }

    const conflictingLoans = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", request.toolId))
      .filter((q) => q.eq(q.field("status"), "active"))
      .collect();

    for (const loan of conflictingLoans) {
      if (datesOverlap(request.startDate, request.endDate, loan.startDate, loan.endDate)) {
        throw new ConvexError("Conflicting loan exists — another request was approved first");
      }
    }

    await ctx.db.patch(requestId, {
      status: "approved",
      decidedAt: Date.now(),
    });

    await ctx.db.insert("loans", {
      toolId: request.toolId,
      borrowRequestId: requestId,
      borrowerId: request.borrowerId,
      lenderId: user._id,
      startDate: request.startDate,
      endDate: request.endDate,
      status: "active",
    });

    await ctx.db.patch(request.toolId, { isAvailable: false });

    const otherPending = await ctx.db
      .query("borrowRequests")
      .withIndex("by_tool", (q) => q.eq("toolId", request.toolId))
      .filter((q) => q.eq(q.field("status"), "pending"))
      .collect();

    for (const other of otherPending) {
      if (
        other._id !== requestId &&
        datesOverlap(request.startDate, request.endDate, other.startDate, other.endDate)
      ) {
        await ctx.db.patch(other._id, {
          status: "declined",
          decidedAt: Date.now(),
        });
      }
    }

    const borrower = await ctx.db.get(request.borrowerId);
    await ctx.scheduler.runAfter(0, internal.webhooks.dispatchWebhook, {
      eventType: "request_approved",
      requestId: requestId,
      toolName: tool.name,
      borrowerName: borrower?.name ?? "Unknown",
      lenderName: user.name,
    });
  },
});

export const decline = mutation({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, { requestId }) => {
    const user = await requireAuth(ctx);

    const request = await ctx.db.get(requestId);
    if (!request) throw new ConvexError("Request not found");
    if (request.status !== "pending") {
      throw new ConvexError("Request is no longer pending");
    }

    const tool = await ctx.db.get(request.toolId);
    if (!tool) throw new ConvexError("Tool not found");
    if (tool.ownerId !== user._id) {
      throw new ConvexError("Only the tool owner can decline requests");
    }

    await ctx.db.patch(requestId, {
      status: "declined",
      decidedAt: Date.now(),
    });

    const borrower = await ctx.db.get(request.borrowerId);
    await ctx.scheduler.runAfter(0, internal.webhooks.dispatchWebhook, {
      eventType: "request_declined",
      requestId: requestId,
      toolName: tool.name,
      borrowerName: borrower?.name ?? "Unknown",
      lenderName: user.name,
    });
  },
});

export const cancel = mutation({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, { requestId }) => {
    const user = await requireAuth(ctx);

    const request = await ctx.db.get(requestId);
    if (!request) throw new ConvexError("Request not found");
    if (request.borrowerId !== user._id) {
      throw new ConvexError("You can only cancel your own requests");
    }
    if (request.status !== "pending") {
      throw new ConvexError("Only pending requests can be cancelled");
    }

    await ctx.db.patch(requestId, { status: "cancelled" });
  },
});

export const listMyRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireAuth(ctx);

    const requests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .order("desc")
      .collect();

    return Promise.all(
      requests.map(async (req) => {
        const tool = await ctx.db.get(req.toolId);
        const owner = tool ? await ctx.db.get(tool.ownerId) : null;

        let loanStatus: string | null = null;
        if (req.status === "approved") {
          const loan = await ctx.db
            .query("loans")
            .withIndex("by_tool", (q) => q.eq("toolId", req.toolId))
            .filter((q) =>
              q.eq(q.field("borrowRequestId"), req._id)
            )
            .first();
          if (loan) loanStatus = loan.status;
        }

        return {
          _id: req._id,
          toolName: tool?.name ?? "Deleted tool",
          lenderName: owner?.name ?? "Unknown",
          startDate: req.startDate,
          endDate: req.endDate,
          message: req.message,
          status: req.status,
          loanStatus,
        };
      })
    );
  },
});

export const listIncoming = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireAuth(ctx);

    const myTools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();

    const toolIds = new Set(myTools.map((t) => t._id));

    const allRequests = await ctx.db
      .query("borrowRequests")
      .order("desc")
      .collect();

    const incoming = allRequests.filter((r) => toolIds.has(r.toolId));

    return Promise.all(
      incoming.map(async (req) => {
        const tool = await ctx.db.get(req.toolId);
        const borrower = await ctx.db.get(req.borrowerId);

        return {
          _id: req._id,
          toolId: req.toolId,
          toolName: tool?.name ?? "Unknown",
          borrowerName: borrower?.name ?? "Unknown",
          startDate: req.startDate,
          endDate: req.endDate,
          message: req.message,
          status: req.status,
        };
      })
    );
  },
});

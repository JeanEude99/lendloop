import { ConvexError, v } from "convex/values";
import { query, mutation, MutationCtx } from "./_generated/server";
import { requireAdmin } from "./lib/auth";

export const stats = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);

    const allTools = await ctx.db.query("tools").collect();
    const allUsers = await ctx.db.query("users").collect();
    const activeLoans = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();
    const pendingRequests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .collect();

    return {
      totalTools: allTools.filter((t) => !t.isSuspended).length,
      totalActiveLoans: activeLoans.length,
      totalPendingRequests: pendingRequests.length,
      totalUsers: allUsers.length,
      totalSuspendedUsers: allUsers.filter((u) => u.isSuspended).length,
    };
  },
});

export const listAllUsers = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("users").collect();
    return users.map((u) => ({
      _id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      isTrustedLender: u.isTrustedLender ?? false,
      isSuspended: u.isSuspended ?? false,
    }));
  },
});

export const listAllLoans = query({
  args: {
    statusFilter: v.optional(
      v.union(v.literal("active"), v.literal("returned"), v.literal("overdue"))
    ),
  },
  handler: async (ctx, { statusFilter }) => {
    await requireAdmin(ctx);

    let loans;
    if (statusFilter) {
      loans = await ctx.db
        .query("loans")
        .withIndex("by_status", (q) => q.eq("status", statusFilter))
        .order("desc")
        .collect();
    } else {
      loans = await ctx.db.query("loans").order("desc").collect();
    }

    return Promise.all(
      loans.map(async (loan) => {
        const tool = await ctx.db.get(loan.toolId);
        const borrower = await ctx.db.get(loan.borrowerId);
        const lender = await ctx.db.get(loan.lenderId);
        return {
          _id: loan._id,
          toolName: tool?.name ?? "Deleted",
          borrowerName: borrower?.name ?? "Unknown",
          lenderName: lender?.name ?? "Unknown",
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
          returnedAt: loan.returnedAt,
        };
      })
    );
  },
});

export const listAllTools = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const tools = await ctx.db.query("tools").collect();

    return Promise.all(
      tools.map(async (tool) => {
        const owner = await ctx.db.get(tool.ownerId);
        const activeLoan = await ctx.db
          .query("loans")
          .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
          .filter((q) => q.eq(q.field("status"), "active"))
          .first();

        return {
          _id: tool._id,
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          isAvailable: tool.isAvailable,
          isSuspended: tool.isSuspended,
          ownerName: owner?.name ?? "Unknown",
          ownerId: tool.ownerId,
          hasActiveLoan: activeLoan !== null,
        };
      })
    );
  },
});

async function logAdminAction(
  ctx: MutationCtx,
  action: string,
  referenceId: string,
  details: Record<string, unknown>
) {
  await ctx.db.insert("automationEvents", {
    type: "admin_action" as const,
    status: "sent" as const,
    referenceId,
    payload: { action, ...details },
    attempts: 0,
    sentAt: Date.now(),
  });
}

export const setTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    trusted: v.boolean(),
  },
  handler: async (ctx, { userId, trusted }) => {
    const admin = await requireAdmin(ctx);
    const target = await ctx.db.get(userId);
    if (!target) throw new ConvexError("User not found");

    await ctx.db.patch(userId, { isTrustedLender: trusted });
    await logAdminAction(ctx, trusted ? "trust_user" : "untrust_user", userId, {
      adminId: admin._id,
      targetName: target.name,
    });
  },
});

export const suspendUser = mutation({
  args: {
    userId: v.id("users"),
    suspended: v.boolean(),
  },
  handler: async (ctx, { userId, suspended }) => {
    const admin = await requireAdmin(ctx);
    const target = await ctx.db.get(userId);
    if (!target) throw new ConvexError("User not found");
    if (target.role === "admin") {
      throw new ConvexError("Cannot suspend another admin");
    }

    await ctx.db.patch(userId, { isSuspended: suspended });

    if (suspended) {
      const userTools = await ctx.db
        .query("tools")
        .withIndex("by_owner", (q) => q.eq("ownerId", userId))
        .collect();
      for (const tool of userTools) {
        if (!tool.isSuspended) {
          await ctx.db.patch(tool._id, { isSuspended: true });
        }
      }
    }

    await logAdminAction(
      ctx,
      suspended ? "suspend_user" : "unsuspend_user",
      userId,
      { adminId: admin._id, targetName: target.name }
    );
  },
});

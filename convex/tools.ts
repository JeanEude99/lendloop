import { ConvexError, v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { toolCategory, toolCondition } from "./schema";
import { requireAuth, requireAdmin } from "./lib/auth";

export const listPublic = query({
  args: {
    category: v.optional(toolCategory),
  },
  handler: async (ctx, { category }) => {
    let tools;
    if (category) {
      tools = await ctx.db
        .query("tools")
        .withIndex("by_category", (q) => q.eq("category", category))
        .collect();
    } else {
      tools = await ctx.db
        .query("tools")
        .withIndex("by_available", (q) =>
          q.eq("isAvailable", true).eq("isSuspended", false)
        )
        .collect();
    }

    return tools
      .filter((t) => t.isAvailable && !t.isSuspended)
      .map((t) => ({
        _id: t._id,
        name: t.name,
        category: t.category,
      }));
  },
});

export const listAll = query({
  args: {
    category: v.optional(toolCategory),
  },
  handler: async (ctx, { category }) => {
    await requireAuth(ctx);
    let tools;
    if (category) {
      tools = await ctx.db
        .query("tools")
        .withIndex("by_category", (q) => q.eq("category", category))
        .collect();
    } else {
      tools = await ctx.db.query("tools").collect();
    }

    const filtered = tools.filter((t) => !t.isSuspended);

    const enriched = await Promise.all(
      filtered.map(async (tool) => {
        const owner = await ctx.db.get(tool.ownerId);
        const activeLoan = await ctx.db
          .query("loans")
          .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
          .filter((q) => q.eq(q.field("status"), "active"))
          .first();

        return {
          _id: tool._id,
          name: tool.name,
          description: tool.description,
          category: tool.category,
          condition: tool.condition,
          imageUrl: tool.imageUrl,
          isAvailable: tool.isAvailable,
          ownerId: tool.ownerId,
          ownerName: owner?.name ?? "Unknown",
          isTrustedLender: owner?.isTrustedLender ?? false,
          activeLoan: activeLoan
            ? {
                borrowerName: (await ctx.db.get(activeLoan.borrowerId))?.name,
                endDate: activeLoan.endDate,
              }
            : null,
        };
      })
    );

    return enriched;
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireAuth(ctx);

    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();

    const enriched = await Promise.all(
      tools.map(async (tool) => {
        const activeLoan = await ctx.db
          .query("loans")
          .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
          .filter((q) => q.eq(q.field("status"), "active"))
          .first();

        const pendingRequests = await ctx.db
          .query("borrowRequests")
          .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
          .filter((q) => q.eq(q.field("status"), "pending"))
          .collect();

        return {
          ...tool,
          activeLoan: activeLoan
            ? {
                _id: activeLoan._id,
                borrowerName: (await ctx.db.get(activeLoan.borrowerId))?.name,
                endDate: activeLoan.endDate,
              }
            : null,
          pendingRequestCount: pendingRequests.length,
        };
      })
    );

    return enriched;
  },
});

export const getById = query({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    await requireAuth(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool) return null;

    const owner = await ctx.db.get(tool.ownerId);
    const activeLoan = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
      .filter((q) => q.eq(q.field("status"), "active"))
      .first();

    return {
      ...tool,
      ownerName: owner?.name ?? "Unknown",
      activeLoan: activeLoan
        ? {
            endDate: activeLoan.endDate,
          }
        : null,
    };
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    description: v.string(),
    category: toolCategory,
    condition: toolCondition,
  },
  handler: async (ctx, args) => {
    const user = await requireAuth(ctx);
    if (user.isSuspended) {
      throw new ConvexError("Your account is suspended");
    }

    if (args.name.length === 0 || args.name.length > 100) {
      throw new ConvexError("Name must be 1-100 characters");
    }
    if (args.description.length > 500) {
      throw new ConvexError("Description must be at most 500 characters");
    }

    return ctx.db.insert("tools", {
      name: args.name,
      description: args.description,
      category: args.category,
      condition: args.condition,
      ownerId: user._id,
      isAvailable: true,
      isSuspended: false,
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    description: v.string(),
    category: toolCategory,
    condition: toolCondition,
  },
  handler: async (ctx, { toolId, ...fields }) => {
    const user = await requireAuth(ctx);
    const tool = await ctx.db.get(toolId);

    if (!tool) throw new ConvexError("Tool not found");
    if (tool.ownerId !== user._id && user.role !== "admin") {
      throw new ConvexError("You can only edit your own tools");
    }

    if (fields.name.length === 0 || fields.name.length > 100) {
      throw new ConvexError("Name must be 1-100 characters");
    }
    if (fields.description.length > 500) {
      throw new ConvexError("Description must be at most 500 characters");
    }

    await ctx.db.patch(toolId, fields);
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const user = await requireAuth(ctx);
    const tool = await ctx.db.get(toolId);

    if (!tool) throw new ConvexError("Tool not found");
    if (tool.ownerId !== user._id && user.role !== "admin") {
      throw new ConvexError("You can only delete your own tools");
    }

    const activeLoan = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", toolId))
      .filter((q) => q.eq(q.field("status"), "active"))
      .first();

    if (activeLoan) {
      throw new ConvexError("Cannot delete a tool with an active loan");
    }

    const pendingRequests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_tool", (q) => q.eq("toolId", toolId))
      .filter((q) => q.eq(q.field("status"), "pending"))
      .collect();

    for (const request of pendingRequests) {
      await ctx.db.patch(request._id, { status: "cancelled" });
    }

    await ctx.db.delete(toolId);
  },
});

export const adminRemove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    await requireAdmin(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool) throw new ConvexError("Tool not found");

    const activeLoans = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", toolId))
      .filter((q) => q.eq(q.field("status"), "active"))
      .collect();

    for (const loan of activeLoans) {
      await ctx.db.patch(loan._id, {
        status: "returned",
        returnedAt: Date.now(),
      });
    }

    const pendingRequests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_tool", (q) => q.eq("toolId", toolId))
      .filter((q) => q.eq(q.field("status"), "pending"))
      .collect();

    for (const request of pendingRequests) {
      await ctx.db.patch(request._id, { status: "cancelled" });
    }

    await ctx.db.delete(toolId);
  },
});

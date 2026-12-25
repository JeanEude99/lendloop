import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const toolCondition = v.union(
  v.literal("like_new"),
  v.literal("good"),
  v.literal("fair")
);

export const toolCategory = v.union(
  v.literal("power_tools"),
  v.literal("hand_tools"),
  v.literal("garden"),
  v.literal("automotive"),
  v.literal("cleaning"),
  v.literal("other")
);

export const requestStatus = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("cancelled")
);

export const loanStatus = v.union(
  v.literal("active"),
  v.literal("returned"),
  v.literal("overdue")
);

export const automationEventType = v.union(
  v.literal("request_notification"),
  v.literal("overdue_reminder"),
  v.literal("return_confirmation"),
  v.literal("admin_action")
);

export const automationEventStatus = v.union(
  v.literal("pending"),
  v.literal("sent"),
  v.literal("failed")
);

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    email: v.string(),
    name: v.string(),
    imageUrl: v.optional(v.string()),
    role: v.union(v.literal("user"), v.literal("admin")),
    isTrustedLender: v.optional(v.boolean()),
    isSuspended: v.optional(v.boolean()),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_email", ["email"]),

  tools: defineTable({
    name: v.string(),
    description: v.string(),
    category: toolCategory,
    condition: toolCondition,
    imageUrl: v.optional(v.string()),
    ownerId: v.id("users"),
    isAvailable: v.boolean(),
    isSuspended: v.boolean(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_category", ["category"])
    .index("by_available", ["isAvailable", "isSuspended"]),

  borrowRequests: defineTable({
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    startDate: v.string(),
    endDate: v.string(),
    message: v.optional(v.string()),
    status: requestStatus,
    decidedAt: v.optional(v.number()),
  })
    .index("by_tool", ["toolId"])
    .index("by_borrower", ["borrowerId"])
    .index("by_status", ["status"]),

  loans: defineTable({
    toolId: v.id("tools"),
    borrowRequestId: v.id("borrowRequests"),
    borrowerId: v.id("users"),
    lenderId: v.id("users"),
    startDate: v.string(),
    endDate: v.string(),
    returnedAt: v.optional(v.number()),
    lastReminderSentAt: v.optional(v.string()),
    status: loanStatus,
  })
    .index("by_tool", ["toolId"])
    .index("by_borrower", ["borrowerId"])
    .index("by_lender", ["lenderId"])
    .index("by_status", ["status"]),

  automationEvents: defineTable({
    type: automationEventType,
    status: automationEventStatus,
    referenceId: v.string(),
    payload: v.any(),
    attempts: v.number(),
    lastAttemptAt: v.optional(v.number()),
    sentAt: v.optional(v.number()),
    error: v.optional(v.string()),
  })
    .index("by_reference", ["referenceId"])
    .index("by_status", ["status"])
    .index("by_type_status", ["type", "status"]),
});

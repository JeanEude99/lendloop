import { expect, test, describe } from "vitest";
import { convexTest } from "convex-test";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

async function seedUser(
  t: ReturnType<typeof convexTest>,
  data: { clerkId: string; email: string; name: string; role?: string }
) {
  return t.run(async (ctx) => {
    return ctx.db.insert("users", {
      clerkId: data.clerkId,
      email: data.email,
      name: data.name,
      role: (data.role ?? "user") as "user" | "admin",
    });
  });
}

async function seedTool(
  t: ReturnType<typeof convexTest>,
  ownerId: Id<"users">,
  overrides?: Partial<{ name: string; isAvailable: boolean; isSuspended: boolean }>
) {
  return t.run(async (ctx) => {
    return ctx.db.insert("tools", {
      name: overrides?.name ?? "Test Drill",
      description: "A test tool",
      category: "power_tools",
      condition: "good",
      ownerId,
      isAvailable: overrides?.isAvailable ?? true,
      isSuspended: overrides?.isSuspended ?? false,
    });
  });
}

describe("tools.create", () => {
  test("authenticated user can create a tool", async () => {
    const t = convexTest(schema);
    await seedUser(t, { clerkId: "user1", email: "u@e.com", name: "User" });
    const asUser = t.withIdentity({ subject: "user1" });

    const toolId = await asUser.mutation(api.tools.create, {
      name: "My Drill",
      description: "Great drill",
      category: "power_tools",
      condition: "good",
    });

    expect(toolId).toBeDefined();
    const tool = await t.run(async (ctx) => ctx.db.get(toolId));
    expect(tool?.name).toBe("My Drill");
    expect(tool?.isAvailable).toBe(true);
  });

  test("unauthenticated user cannot create a tool", async () => {
    const t = convexTest(schema);

    await expect(
      t.mutation(api.tools.create, {
        name: "Drill",
        description: "desc",
        category: "power_tools",
        condition: "good",
      })
    ).rejects.toThrow("Authentication required");
  });

  test("suspended user cannot create a tool", async () => {
    const t = convexTest(schema);
    await t.run(async (ctx) => {
      await ctx.db.insert("users", {
        clerkId: "suspended1",
        email: "s@e.com",
        name: "Suspended",
        role: "user",
        isSuspended: true,
      });
    });
    const asSuspended = t.withIdentity({ subject: "suspended1" });

    await expect(
      asSuspended.mutation(api.tools.create, {
        name: "Drill",
        description: "desc",
        category: "power_tools",
        condition: "good",
      })
    ).rejects.toThrow("suspended");
  });

  test("rejects empty name", async () => {
    const t = convexTest(schema);
    await seedUser(t, { clerkId: "u1", email: "u@e.com", name: "User" });
    const asUser = t.withIdentity({ subject: "u1" });

    await expect(
      asUser.mutation(api.tools.create, {
        name: "",
        description: "desc",
        category: "power_tools",
        condition: "good",
      })
    ).rejects.toThrow("Name must be 1-100 characters");
  });

  test("rejects description over 500 chars", async () => {
    const t = convexTest(schema);
    await seedUser(t, { clerkId: "u1", email: "u@e.com", name: "User" });
    const asUser = t.withIdentity({ subject: "u1" });

    await expect(
      asUser.mutation(api.tools.create, {
        name: "Drill",
        description: "x".repeat(501),
        category: "power_tools",
        condition: "good",
      })
    ).rejects.toThrow("Description must be at most 500 characters");
  });
});

describe("tools.update", () => {
  test("owner can update their tool", async () => {
    const t = convexTest(schema);
    const ownerId = await seedUser(t, { clerkId: "o1", email: "o@e.com", name: "Owner" });
    const toolId = await seedTool(t, ownerId);
    const asOwner = t.withIdentity({ subject: "o1" });

    await asOwner.mutation(api.tools.update, {
      toolId,
      name: "Updated Drill",
      description: "Updated desc",
      category: "hand_tools",
      condition: "like_new",
    });

    const updated = await t.run(async (ctx) => ctx.db.get(toolId));
    expect(updated?.name).toBe("Updated Drill");
  });

  test("non-owner cannot update someone else's tool", async () => {
    const t = convexTest(schema);
    const ownerId = await seedUser(t, { clerkId: "o1", email: "o@e.com", name: "Owner" });
    await seedUser(t, { clerkId: "other", email: "x@e.com", name: "Other" });
    const toolId = await seedTool(t, ownerId);
    const asOther = t.withIdentity({ subject: "other" });

    await expect(
      asOther.mutation(api.tools.update, {
        toolId,
        name: "Hacked",
        description: "d",
        category: "power_tools",
        condition: "good",
      })
    ).rejects.toThrow("You can only edit your own tools");
  });
});

describe("tools.remove", () => {
  test("owner can delete their tool without active loan", async () => {
    const t = convexTest(schema);
    const ownerId = await seedUser(t, { clerkId: "o1", email: "o@e.com", name: "Owner" });
    const toolId = await seedTool(t, ownerId);
    const asOwner = t.withIdentity({ subject: "o1" });

    await asOwner.mutation(api.tools.remove, { toolId });
    const deleted = await t.run(async (ctx) => ctx.db.get(toolId));
    expect(deleted).toBeNull();
  });

  test("cannot delete a tool with an active loan", async () => {
    const t = convexTest(schema);
    const ownerId = await seedUser(t, { clerkId: "o1", email: "o@e.com", name: "Owner" });
    const borrowerId = await seedUser(t, { clerkId: "b1", email: "b@e.com", name: "Borrower" });
    const toolId = await seedTool(t, ownerId);

    await t.run(async (ctx) => {
      const reqId = await ctx.db.insert("borrowRequests", {
        toolId,
        borrowerId,
        startDate: "2026-12-20",
        endDate: "2026-12-30",
        status: "approved",
        decidedAt: Date.now(),
      });
      await ctx.db.insert("loans", {
        toolId,
        borrowRequestId: reqId,
        borrowerId,
        lenderId: ownerId,
        startDate: "2026-12-20",
        endDate: "2026-12-30",
        status: "active",
      });
    });

    const asOwner = t.withIdentity({ subject: "o1" });
    await expect(
      asOwner.mutation(api.tools.remove, { toolId })
    ).rejects.toThrow("Cannot delete a tool with an active loan");
  });

  test("deleting a tool cancels pending requests", async () => {
    const t = convexTest(schema);
    const ownerId = await seedUser(t, { clerkId: "o1", email: "o@e.com", name: "Owner" });
    const borrowerId = await seedUser(t, { clerkId: "b1", email: "b@e.com", name: "Borrower" });
    const toolId = await seedTool(t, ownerId);

    const reqId = await t.run(async (ctx) => {
      return ctx.db.insert("borrowRequests", {
        toolId,
        borrowerId,
        startDate: "2027-01-10",
        endDate: "2027-01-15",
        status: "pending",
      });
    });

    const asOwner = t.withIdentity({ subject: "o1" });
    await asOwner.mutation(api.tools.remove, { toolId });

    const req = await t.run(async (ctx) => ctx.db.get(reqId));
    expect(req?.status).toBe("cancelled");
  });
});

describe("tools read access", () => {
  test("full listings and tool details require a signed-in user", async () => {
    const t = convexTest(schema);
    const ownerId = await seedUser(t, {
      clerkId: "owner",
      email: "owner@example.com",
      name: "Owner",
    });
    const toolId = await seedTool(t, ownerId);

    await expect(t.query(api.tools.listAll, {})).rejects.toThrow(
      "Authentication required"
    );
    await expect(t.query(api.tools.getById, { toolId })).rejects.toThrow(
      "Authentication required"
    );

    const asOwner = t.withIdentity({ subject: "owner" });
    expect(await asOwner.query(api.tools.listAll, {})).toHaveLength(1);
    expect(await asOwner.query(api.tools.getById, { toolId })).toMatchObject({
      ownerName: "Owner",
    });
  });

  test("the public listing exposes no owner information", async () => {
    const t = convexTest(schema);
    const ownerId = await seedUser(t, {
      clerkId: "owner",
      email: "owner@example.com",
      name: "Owner",
    });
    await seedTool(t, ownerId);

    const [tool] = await t.query(api.tools.listPublic, {});
    expect(Object.keys(tool).sort()).toEqual(["_id", "category", "name"]);
  });
});

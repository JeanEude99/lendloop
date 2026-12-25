import { expect, test, describe } from "vitest";
import { convexTest } from "convex-test";
import { api } from "./_generated/api";
import schema from "./schema";

function futureDate(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().split("T")[0];
}

async function setupBorrowScenario(t: ReturnType<typeof convexTest>) {
  const ownerId = await t.run(async (ctx) =>
    ctx.db.insert("users", {
      clerkId: "owner1",
      email: "owner@test.com",
      name: "Owner",
      role: "user",
    })
  );
  const borrowerId = await t.run(async (ctx) =>
    ctx.db.insert("users", {
      clerkId: "borrower1",
      email: "borrower@test.com",
      name: "Borrower",
      role: "user",
    })
  );
  const toolId = await t.run(async (ctx) =>
    ctx.db.insert("tools", {
      name: "Drill",
      description: "A drill",
      category: "power_tools",
      condition: "good",
      ownerId,
      isAvailable: true,
      isSuspended: false,
    })
  );
  return { ownerId, borrowerId, toolId };
}

describe("borrowRequests.create", () => {
  test("borrower can create a request for someone else's tool", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    const asBorrower = t.withIdentity({ subject: "borrower1" });

    const reqId = await asBorrower.mutation(api.borrowRequests.create, {
      toolId,
      startDate: futureDate(1),
      endDate: futureDate(5),
      message: "Need it for a project",
    });

    expect(reqId).toBeDefined();
    const req = await t.run(async (ctx) => ctx.db.get(reqId));
    expect(req?.status).toBe("pending");
  });

  test("cannot borrow your own tool", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    const asOwner = t.withIdentity({ subject: "owner1" });

    await expect(
      asOwner.mutation(api.borrowRequests.create, {
        toolId,
        startDate: futureDate(1),
        endDate: futureDate(5),
      })
    ).rejects.toThrow("You cannot borrow your own tool");
  });

  test("rejects invalid date format", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    const asBorrower = t.withIdentity({ subject: "borrower1" });

    await expect(
      asBorrower.mutation(api.borrowRequests.create, {
        toolId,
        startDate: "not-a-date",
        endDate: futureDate(5),
      })
    ).rejects.toThrow("Invalid start date format");
  });

  test("rejects end date before start date", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    const asBorrower = t.withIdentity({ subject: "borrower1" });

    await expect(
      asBorrower.mutation(api.borrowRequests.create, {
        toolId,
        startDate: futureDate(5),
        endDate: futureDate(1),
      })
    ).rejects.toThrow("End date must be after start date");
  });

  test("rejects message over 500 characters", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    const asBorrower = t.withIdentity({ subject: "borrower1" });

    await expect(
      asBorrower.mutation(api.borrowRequests.create, {
        toolId,
        startDate: futureDate(1),
        endDate: futureDate(5),
        message: "x".repeat(501),
      })
    ).rejects.toThrow("Message must be at most 500 characters");
  });

  test("cannot request an unavailable tool", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    await t.run(async (ctx) => ctx.db.patch(toolId, { isAvailable: false }));
    const asBorrower = t.withIdentity({ subject: "borrower1" });

    await expect(
      asBorrower.mutation(api.borrowRequests.create, {
        toolId,
        startDate: futureDate(1),
        endDate: futureDate(5),
      })
    ).rejects.toThrow("Tool is no longer available");
  });

  test("cannot request a suspended tool", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    await t.run(async (ctx) => ctx.db.patch(toolId, { isSuspended: true }));
    const asBorrower = t.withIdentity({ subject: "borrower1" });

    await expect(
      asBorrower.mutation(api.borrowRequests.create, {
        toolId,
        startDate: futureDate(1),
        endDate: futureDate(5),
      })
    ).rejects.toThrow("suspended");
  });

  test("suspended user cannot create a request", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    await t.run(async (ctx) => {
      const borrower = await ctx.db
        .query("users")
        .filter((q) => q.eq(q.field("clerkId"), "borrower1"))
        .first();
      if (borrower) await ctx.db.patch(borrower._id, { isSuspended: true });
    });
    const asBorrower = t.withIdentity({ subject: "borrower1" });

    await expect(
      asBorrower.mutation(api.borrowRequests.create, {
        toolId,
        startDate: futureDate(1),
        endDate: futureDate(5),
      })
    ).rejects.toThrow("suspended");
  });
});

describe("borrowRequests.approve", () => {
  test("owner can approve a pending request", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    const asBorrower = t.withIdentity({ subject: "borrower1" });
    const asOwner = t.withIdentity({ subject: "owner1" });

    const reqId = await asBorrower.mutation(api.borrowRequests.create, {
      toolId,
      startDate: futureDate(1),
      endDate: futureDate(5),
    });

    await asOwner.mutation(api.borrowRequests.approve, { requestId: reqId });

    const req = await t.run(async (ctx) => ctx.db.get(reqId));
    expect(req?.status).toBe("approved");

    const loan = await t.run(async (ctx) =>
      ctx.db
        .query("loans")
        .withIndex("by_tool", (q) => q.eq("toolId", toolId))
        .first()
    );
    expect(loan).toBeDefined();
    expect(loan?.status).toBe("active");
  });

  test("non-owner cannot approve a request", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    await t.run(async (ctx) =>
      ctx.db.insert("users", {
        clerkId: "stranger",
        email: "s@test.com",
        name: "Stranger",
        role: "user",
      })
    );
    const asBorrower = t.withIdentity({ subject: "borrower1" });
    const asStranger = t.withIdentity({ subject: "stranger" });

    const reqId = await asBorrower.mutation(api.borrowRequests.create, {
      toolId,
      startDate: futureDate(1),
      endDate: futureDate(5),
    });

    await expect(
      asStranger.mutation(api.borrowRequests.approve, { requestId: reqId })
    ).rejects.toThrow("Only the tool owner can approve");
  });

  test("approving auto-declines conflicting pending requests", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    await t.run(async (ctx) =>
      ctx.db.insert("users", {
        clerkId: "borrower2",
        email: "b2@test.com",
        name: "Borrower2",
        role: "user",
      })
    );
    const asBorrower1 = t.withIdentity({ subject: "borrower1" });
    const asBorrower2 = t.withIdentity({ subject: "borrower2" });
    const asOwner = t.withIdentity({ subject: "owner1" });

    const req1 = await asBorrower1.mutation(api.borrowRequests.create, {
      toolId,
      startDate: futureDate(1),
      endDate: futureDate(5),
    });
    const req2 = await asBorrower2.mutation(api.borrowRequests.create, {
      toolId,
      startDate: futureDate(2),
      endDate: futureDate(4),
    });

    await asOwner.mutation(api.borrowRequests.approve, { requestId: req1 });

    const declined = await t.run(async (ctx) => ctx.db.get(req2));
    expect(declined?.status).toBe("declined");
  });

  test("cannot approve an already-approved request", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    const asBorrower = t.withIdentity({ subject: "borrower1" });
    const asOwner = t.withIdentity({ subject: "owner1" });

    const reqId = await asBorrower.mutation(api.borrowRequests.create, {
      toolId,
      startDate: futureDate(1),
      endDate: futureDate(5),
    });

    await asOwner.mutation(api.borrowRequests.approve, { requestId: reqId });

    await expect(
      asOwner.mutation(api.borrowRequests.approve, { requestId: reqId })
    ).rejects.toThrow("no longer pending");
  });
});

describe("borrowRequests.decline", () => {
  test("owner can decline a request", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    const asBorrower = t.withIdentity({ subject: "borrower1" });
    const asOwner = t.withIdentity({ subject: "owner1" });

    const reqId = await asBorrower.mutation(api.borrowRequests.create, {
      toolId,
      startDate: futureDate(1),
      endDate: futureDate(5),
    });

    await asOwner.mutation(api.borrowRequests.decline, { requestId: reqId });
    const req = await t.run(async (ctx) => ctx.db.get(reqId));
    expect(req?.status).toBe("declined");
  });
});

describe("borrowRequests.cancel", () => {
  test("borrower can cancel their own pending request", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    const asBorrower = t.withIdentity({ subject: "borrower1" });

    const reqId = await asBorrower.mutation(api.borrowRequests.create, {
      toolId,
      startDate: futureDate(1),
      endDate: futureDate(5),
    });

    await asBorrower.mutation(api.borrowRequests.cancel, { requestId: reqId });
    const req = await t.run(async (ctx) => ctx.db.get(reqId));
    expect(req?.status).toBe("cancelled");
  });

  test("cannot cancel someone else's request", async () => {
    const t = convexTest(schema);
    const { toolId } = await setupBorrowScenario(t);
    await t.run(async (ctx) =>
      ctx.db.insert("users", {
        clerkId: "stranger",
        email: "s@test.com",
        name: "Stranger",
        role: "user",
      })
    );
    const asBorrower = t.withIdentity({ subject: "borrower1" });
    const asStranger = t.withIdentity({ subject: "stranger" });

    const reqId = await asBorrower.mutation(api.borrowRequests.create, {
      toolId,
      startDate: futureDate(1),
      endDate: futureDate(5),
    });

    await expect(
      asStranger.mutation(api.borrowRequests.cancel, { requestId: reqId })
    ).rejects.toThrow("You can only cancel your own requests");
  });
});

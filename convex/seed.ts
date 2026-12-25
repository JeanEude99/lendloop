import { internalMutation } from "./_generated/server";

export default internalMutation({
  args: {},
  handler: async (ctx) => {
    const existingUsers = await ctx.db.query("users").collect();
    if (existingUsers.length > 0) {
      throw new Error(
        "Database already has users. Clear the database first or skip seeding."
      );
    }

    // --- Users ---
    const alice = await ctx.db.insert("users", {
      clerkId: "seed_alice_admin",
      email: "alice@example.com",
      name: "Alice Martin",
      role: "admin",
      isTrustedLender: true,
    });

    const bob = await ctx.db.insert("users", {
      clerkId: "seed_bob_user",
      email: "bob@example.com",
      name: "Bob Dupont",
      role: "user",
    });

    const clara = await ctx.db.insert("users", {
      clerkId: "seed_clara_user",
      email: "clara@example.com",
      name: "Clara Leroy",
      role: "user",
      isTrustedLender: true,
    });

    // --- Tools ---
    const drill = await ctx.db.insert("tools", {
      name: "Cordless Drill 20V",
      description:
        "DeWalt 20V MAX cordless drill, comes with 2 batteries and charger. Great for home projects.",
      category: "power_tools",
      condition: "like_new",
      ownerId: alice,
      isAvailable: false,
      isSuspended: false,
    });

    const saw = await ctx.db.insert("tools", {
      name: "Circular Saw 7¼″",
      description:
        "Makita circular saw with laser guide. Cuts through plywood and lumber with ease.",
      category: "power_tools",
      condition: "good",
      ownerId: alice,
      isAvailable: true,
      isSuspended: false,
    });

    const wrenchSet = await ctx.db.insert("tools", {
      name: "Socket Wrench Set (40pc)",
      description:
        "Complete metric and imperial socket set in carrying case. Perfect for auto work.",
      category: "automotive",
      condition: "good",
      ownerId: bob,
      isAvailable: true,
      isSuspended: false,
    });

    const lawnMower = await ctx.db.insert("tools", {
      name: "Electric Lawn Mower",
      description:
        "EGO 21″ self-propelled lawn mower, battery-powered. Quiet and efficient for small to medium yards.",
      category: "garden",
      condition: "like_new",
      ownerId: clara,
      isAvailable: true,
      isSuspended: false,
    });

    const pressureWasher = await ctx.db.insert("tools", {
      name: "Pressure Washer 2000 PSI",
      description:
        "Sun Joe electric pressure washer. Great for driveways, patios, and siding.",
      category: "cleaning",
      condition: "fair",
      ownerId: clara,
      isAvailable: true,
      isSuspended: false,
    });

    const hammerDrill = await ctx.db.insert("tools", {
      name: "Hammer Drill + Chisel Set",
      description:
        "Bosch rotary hammer drill with SDS-plus chisels. For concrete and masonry work.",
      category: "hand_tools",
      condition: "good",
      ownerId: bob,
      isAvailable: true,
      isSuspended: false,
    });

    const jigsaw = await ctx.db.insert("tools", {
      name: "Jigsaw with Variable Speed",
      description:
        "Bosch top-handle jigsaw with dust blower. Includes assorted blade pack.",
      category: "power_tools",
      condition: "like_new",
      ownerId: alice,
      isAvailable: true,
      isSuspended: false,
    });

    // --- Borrow Requests ---
    const today = new Date();
    const fmt = (d: Date) => d.toISOString().split("T")[0];

    const startApproved = new Date(today);
    startApproved.setDate(today.getDate() - 3);
    const endApproved = new Date(today);
    endApproved.setDate(today.getDate() + 4);

    const approvedRequest = await ctx.db.insert("borrowRequests", {
      toolId: drill,
      borrowerId: bob,
      startDate: fmt(startApproved),
      endDate: fmt(endApproved),
      message: "Need this for my weekend kitchen renovation project!",
      status: "approved",
      decidedAt: Date.now() - 3 * 24 * 60 * 60 * 1000,
    });

    const startPending = new Date(today);
    startPending.setDate(today.getDate() + 2);
    const endPending = new Date(today);
    endPending.setDate(today.getDate() + 5);

    await ctx.db.insert("borrowRequests", {
      toolId: lawnMower,
      borrowerId: alice,
      startDate: fmt(startPending),
      endDate: fmt(endPending),
      message: "My mower broke down and the grass is getting long!",
      status: "pending",
    });

    const startDeclined = new Date(today);
    startDeclined.setDate(today.getDate() + 1);
    const endDeclined = new Date(today);
    endDeclined.setDate(today.getDate() + 3);

    await ctx.db.insert("borrowRequests", {
      toolId: wrenchSet,
      borrowerId: clara,
      startDate: fmt(startDeclined),
      endDate: fmt(endDeclined),
      message: "Need to change my brake pads this weekend.",
      status: "declined",
      decidedAt: Date.now() - 1 * 24 * 60 * 60 * 1000,
    });

    // --- Active Loan (for the approved request) ---
    await ctx.db.insert("loans", {
      toolId: drill,
      borrowRequestId: approvedRequest,
      borrowerId: bob,
      lenderId: alice,
      startDate: fmt(startApproved),
      endDate: fmt(endApproved),
      status: "active",
    });

    // --- Automation Events ---
    await ctx.db.insert("automationEvents", {
      type: "request_notification",
      status: "sent",
      referenceId: approvedRequest,
      payload: { eventType: "request_created", channel: "mock" },
      attempts: 1,
      lastAttemptAt: Date.now() - 3 * 24 * 60 * 60 * 1000,
      sentAt: Date.now() - 3 * 24 * 60 * 60 * 1000,
    });

    await ctx.db.insert("automationEvents", {
      type: "request_notification",
      status: "sent",
      referenceId: approvedRequest,
      payload: { eventType: "request_approved", channel: "mock" },
      attempts: 1,
      lastAttemptAt: Date.now() - 3 * 24 * 60 * 60 * 1000,
      sentAt: Date.now() - 3 * 24 * 60 * 60 * 1000,
    });

    return {
      users: 3,
      tools: 7,
      borrowRequests: 3,
      loans: 1,
      automationEvents: 2,
    };
  },
});

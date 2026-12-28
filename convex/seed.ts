import { internalMutation } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";

const DAY_MS = 24 * 60 * 60 * 1000;

const NEIGHBOURS = {
  alice: { name: "Alice Martin", role: "admin", isTrustedLender: true },
  bob: { name: "Bob Dupont", role: "user", isTrustedLender: false },
  clara: { name: "Clara Leroy", role: "user", isTrustedLender: true },
  marcus: { name: "Marcus Webb", role: "user", isTrustedLender: true },
  priya: { name: "Priya Nair", role: "user", isTrustedLender: false },
} as const;

type Owner = keyof typeof NEIGHBOURS | "you";
type ToolSeed = [
  key: string,
  owner: Owner,
  name: string,
  category: Doc<"tools">["category"],
  condition: Doc<"tools">["condition"],
  description: string,
];

const TOOLS: ToolSeed[] = [
  ["drill", "alice", "DeWalt 20V Cordless Drill", "power_tools", "like_new", "Two batteries, charger and a 30-piece bit set. Charge both batteries before you bring it back."],
  ["saw", "alice", "Makita Circular Saw 7¼″", "power_tools", "good", "Cuts plywood and framing lumber cleanly. Blade replaced in October. Safety glasses included."],
  ["jigsaw", "alice", "Bosch Jigsaw", "power_tools", "like_new", "Variable speed with wood and metal blades. Good for curved cuts and sink cutouts."],
  ["sockets", "bob", "Socket Wrench Set, 40 pieces", "automotive", "good", "Metric and imperial, in a carrying case. Please check that every socket is back in its slot."],
  ["jack", "bob", "Hydraulic Floor Jack, 3 ton", "automotive", "good", "Comes with two jack stands. Heavy, so bring a second pair of hands."],
  ["chisels", "bob", "Wood Chisel Set", "hand_tools", "fair", "Six chisels, 6 to 32 mm. They could use a sharpening, and the stone is in the box."],
  ["mower", "clara", "EGO 21″ Electric Mower", "garden", "like_new", "Quiet, battery powered, folds flat for the car. One charge covers about a third of an acre."],
  ["washer", "clara", "Sun Joe Pressure Washer", "cleaning", "fair", "2000 PSI. Works well on driveways and decks. The hose reel sticks a little."],
  ["hedge", "clara", "Cordless Hedge Trimmer", "garden", "good", "22-inch blade, light enough to use overhead. Battery lasts around 45 minutes."],
  ["ladder", "marcus", "Extension Ladder, 24 ft", "other", "good", "Aluminium, reaches a two-storey gutter. You will need a roof rack to move it."],
  ["tiles", "marcus", "Wet Tile Saw", "power_tools", "good", "7-inch diamond blade and a water tray. Did my whole bathroom with it."],
  ["carpet", "priya", "Bissell Carpet Cleaner", "cleaning", "like_new", "Upright cleaner with an upholstery tool. Half a bottle of solution is included."],
  ["spade", "you", "Garden Spade and Fork", "garden", "good", "Ash handles, both freshly oiled. Good for turning over a vegetable bed."],
  ["sander", "you", "Random Orbit Sander", "power_tools", "like_new", "5-inch pad with discs from 80 to 220 grit. Connects to a shop vac."],
  ["clamps", "you", "Bar Clamps, set of 6", "hand_tools", "good", "Four 24-inch and two 36-inch clamps for glue-ups and shelving."],
];

export default internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("users").collect();
    if (existing.some((u) => u.clerkId.startsWith("seed_"))) {
      throw new Error("Demo data is already loaded.");
    }

    const users = {} as Record<Owner, Id<"users">>;
    for (const [key, profile] of Object.entries(NEIGHBOURS)) {
      users[key as Owner] = await ctx.db.insert("users", {
        clerkId: `seed_${key}`,
        email: `${key}@example.com`,
        ...profile,
      });
    }
    // Attach activity to the signed-in account so its dashboard is not empty.
    users.you = existing[0]?._id ?? users.priya;

    const tools: Record<string, Id<"tools">> = {};
    for (const [key, owner, name, category, condition, description] of TOOLS) {
      tools[key] = await ctx.db.insert("tools", {
        name,
        description,
        category,
        condition,
        ownerId: users[owner],
        isAvailable: true,
        isSuspended: false,
      });
    }

    const day = (offset: number) =>
      new Date(Date.now() + offset * DAY_MS).toISOString().split("T")[0];

    const request = (
      tool: string,
      borrower: Owner,
      start: number,
      end: number,
      status: Doc<"borrowRequests">["status"],
      message: string
    ) =>
      ctx.db.insert("borrowRequests", {
        toolId: tools[tool],
        borrowerId: users[borrower],
        startDate: day(start),
        endDate: day(end),
        message,
        status,
        ...(status === "pending" ? {} : { decidedAt: Date.now() - DAY_MS }),
      });

    const logEvent = (
      type: Doc<"automationEvents">["type"],
      referenceId: string,
      eventType: string,
      daysAgo: number
    ) =>
      ctx.db.insert("automationEvents", {
        type,
        status: "sent",
        referenceId,
        payload: { eventType, channel: "mock" },
        attempts: 1,
        lastAttemptAt: Date.now() - daysAgo * DAY_MS,
        sentAt: Date.now() - daysAgo * DAY_MS,
      });

    const loan = async (
      tool: string,
      lender: Owner,
      borrower: Owner,
      start: number,
      end: number,
      message: string,
      returned = false
    ) => {
      const borrowRequestId = await request(
        tool, borrower, start, end, "approved", message
      );
      const loanId = await ctx.db.insert("loans", {
        toolId: tools[tool],
        borrowRequestId,
        borrowerId: users[borrower],
        lenderId: users[lender],
        startDate: day(start),
        endDate: day(end),
        status: returned ? "returned" : "active",
        ...(returned ? { returnedAt: Date.now() + end * DAY_MS } : {}),
      });
      if (!returned) await ctx.db.patch(tools[tool], { isAvailable: false });
      await logEvent("request_notification", loanId, "request_approved", -start);
      return loanId;
    };

    await loan("drill", "alice", "you", -4, 3, "Putting up shelves in the hallway this week.");
    await loan("sander", "you", "marcus", -2, 5, "Refinishing an old dining table.");
    const late = await loan("clamps", "you", "bob", -9, -2, "Gluing up a workbench top.");
    await logEvent("overdue_reminder", late, "overdue_reminder", 1);
    await loan("mower", "clara", "priya", -3, 1, "Ours finally gave up.");
    await loan("ladder", "marcus", "alice", -20, -14, "Cleaning the gutters.", true);

    await request("spade", "clara", 2, 6, "pending", "Planting two apple trees on Saturday.");
    await request("spade", "priya", 8, 10, "pending", "Starting a small herb bed.");
    await request("washer", "you", 4, 6, "pending", "The patio needs it before spring.");
    await request("sockets", "clara", 1, 3, "declined", "Changing my brake pads this weekend.");

    return {
      users: Object.keys(NEIGHBOURS).length,
      tools: TOOLS.length,
      linkedToExistingAccount: existing.length > 0,
    };
  },
});

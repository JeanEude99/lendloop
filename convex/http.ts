import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

const http = httpRouter();

function verifyBearerToken(request: Request): boolean {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return false;
  const token = authHeader.slice(7);
  const expected = process.env.N8N_BEARER_TOKEN;
  if (!expected) return false;
  return token === expected;
}

// Clerk webhook (existing)
http.route({
  path: "/clerk-webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await request.text();
    const event = JSON.parse(body);

    switch (event.type) {
      case "user.created":
      case "user.updated": {
        const { id, email_addresses, first_name, last_name, image_url } =
          event.data;
        const primaryEmail = email_addresses?.find(
          (e: { id: string }) => e.id === event.data.primary_email_address_id
        );
        await ctx.runMutation(internal.users.upsertFromClerk, {
          clerkId: id,
          email: primaryEmail?.email_address ?? "",
          name: [first_name, last_name].filter(Boolean).join(" ") || "User",
          imageUrl: image_url ?? undefined,
        });
        break;
      }
      case "user.deleted": {
        await ctx.runMutation(internal.users.deleteFromClerk, {
          clerkId: event.data.id,
        });
        break;
      }
    }

    return new Response(null, { status: 200 });
  }),
});

// n8n callback: log automation event
http.route({
  path: "/api/log-event",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    if (!verifyBearerToken(request)) {
      return new Response("Unauthorized", { status: 401 });
    }

    const body = await request.json();
    await ctx.runMutation(internal.automationEvents.logEvent, {
      type: body.type,
      status: body.status,
      referenceId: body.referenceId,
      payload: body.payload ?? {},
      error: body.error,
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

// n8n callback: get overdue loans
http.route({
  path: "/api/overdue-loans",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    if (!verifyBearerToken(request)) {
      return new Response("Unauthorized", { status: 401 });
    }

    const loans = await ctx.runQuery(internal.automationEvents.getOverdueLoans);

    return new Response(JSON.stringify(loans), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

// n8n callback: mark loan as reminded (idempotent)
http.route({
  path: "/api/mark-reminded",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    if (!verifyBearerToken(request)) {
      return new Response("Unauthorized", { status: 401 });
    }

    const body = await request.json();
    await ctx.runMutation(internal.automationEvents.markReminded, {
      loanId: body.loanId,
      date: body.date,
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

// n8n callback: get recipient email for a borrow request
http.route({
  path: "/api/get-user-email",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    if (!verifyBearerToken(request)) {
      return new Response("Unauthorized", { status: 401 });
    }

    const url = new URL(request.url);
    const referenceId = url.searchParams.get("referenceId");
    if (!referenceId) {
      return new Response("Missing referenceId", { status: 400 });
    }

    const data = await ctx.runQuery(internal.automationEvents.getUserEmail, {
      referenceId,
    });

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

export default http;

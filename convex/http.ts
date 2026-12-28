import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { Webhook } from "svix";

type ClerkUserEvent =
  | {
      type: "user.created" | "user.updated";
      data: {
        id: string;
        email_addresses?: { id: string; email_address: string }[];
        primary_email_address_id: string | null;
        first_name: string | null;
        last_name: string | null;
        image_url?: string;
      };
    }
  | { type: "user.deleted"; data: { id: string } };

const http = httpRouter();

async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode("comparison-key"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const [sigA, sigB] = await Promise.all([
    crypto.subtle.sign("HMAC", key, encoder.encode(a)),
    crypto.subtle.sign("HMAC", key, encoder.encode(b)),
  ]);
  const arrA = new Uint8Array(sigA);
  const arrB = new Uint8Array(sigB);
  let result = 0;
  for (let i = 0; i < arrA.length; i++) {
    result |= arrA[i] ^ arrB[i];
  }
  return result === 0;
}

async function verifyBearerToken(request: Request): Promise<boolean> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return false;
  const token = authHeader.slice(7);
  const expected = process.env.N8N_BEARER_TOKEN;
  if (!expected) return false;
  return timingSafeEqual(token, expected);
}

// Clerk webhook — verified with Svix signature
http.route({
  path: "/clerk-webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.error("[clerk-webhook] CLERK_WEBHOOK_SECRET not configured");
      return new Response("Server misconfigured", { status: 500 });
    }

    const svixId = request.headers.get("svix-id");
    const svixTimestamp = request.headers.get("svix-timestamp");
    const svixSignature = request.headers.get("svix-signature");

    if (!svixId || !svixTimestamp || !svixSignature) {
      return new Response("Missing Svix headers", { status: 400 });
    }

    const body = await request.text();

    const wh = new Webhook(webhookSecret);
    let event: ClerkUserEvent;
    try {
      wh.verify(body, {
        "svix-id": svixId,
        "svix-timestamp": svixTimestamp,
        "svix-signature": svixSignature,
      });
      event = JSON.parse(body);
    } catch {
      console.error("[clerk-webhook] Invalid signature");
      return new Response("Invalid signature", { status: 401 });
    }

    switch (event.type) {
      case "user.created":
      case "user.updated": {
        const { id, email_addresses, first_name, last_name, image_url } =
          event.data;
        const primaryEmail = email_addresses?.find(
          (e) => e.id === event.data.primary_email_address_id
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
    if (!(await verifyBearerToken(request))) {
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
    if (!(await verifyBearerToken(request))) {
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
    if (!(await verifyBearerToken(request))) {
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
    if (!(await verifyBearerToken(request))) {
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

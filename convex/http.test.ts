import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { convexTest } from "convex-test";
import schema from "./schema";

const KEY = "test-signing-key-for-unit-tests!";
const SECRET = `whsec_${btoa(KEY)}`;

async function sign(id: string, timestamp: string, body: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(KEY),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${id}.${timestamp}.${body}`)
  );
  return `v1,${btoa(String.fromCharCode(...new Uint8Array(signature)))}`;
}

async function sendWebhook(
  t: ReturnType<typeof convexTest>,
  event: object,
  signature?: string
) {
  const id = "msg_test";
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const body = JSON.stringify(event);
  return t.fetch("/clerk-webhook", {
    method: "POST",
    body,
    headers: {
      "svix-id": id,
      "svix-timestamp": timestamp,
      "svix-signature": signature ?? (await sign(id, timestamp, body)),
    },
  });
}

function userEvent(type: string, firstName = "Ada") {
  return {
    type,
    data: {
      id: "clerk_ada",
      first_name: firstName,
      last_name: "Lovelace",
      image_url: "https://example.com/ada.png",
      primary_email_address_id: "email_2",
      email_addresses: [
        { id: "email_1", email_address: "old@example.com" },
        { id: "email_2", email_address: "ada@example.com" },
      ],
    },
  };
}

const listUsers = (t: ReturnType<typeof convexTest>) =>
  t.run((ctx) => ctx.db.query("users").collect());

describe("clerk webhook", () => {
  beforeEach(() => {
    vi.stubEnv("CLERK_WEBHOOK_SECRET", SECRET);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  test("creates, updates and deletes the user from signed events", async () => {
    const t = convexTest(schema);

    expect((await sendWebhook(t, userEvent("user.created"))).status).toBe(200);
    expect(await listUsers(t)).toMatchObject([
      {
        clerkId: "clerk_ada",
        name: "Ada Lovelace",
        email: "ada@example.com",
        role: "user",
      },
    ]);

    await sendWebhook(t, userEvent("user.updated", "Augusta"));
    const updated = await listUsers(t);
    expect(updated).toHaveLength(1);
    expect(updated[0].name).toBe("Augusta Lovelace");

    await sendWebhook(t, { type: "user.deleted", data: { id: "clerk_ada" } });
    expect(await listUsers(t)).toHaveLength(0);
  });

  test("rejects a forged signature", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const t = convexTest(schema);
    const forged = `v1,${btoa("x".repeat(32))}`;

    const res = await sendWebhook(t, userEvent("user.created"), forged);

    expect(res.status).toBe(401);
    expect(await listUsers(t)).toHaveLength(0);
  });

  test("rejects a request without Svix headers", async () => {
    const t = convexTest(schema);
    const res = await t.fetch("/clerk-webhook", { method: "POST", body: "{}" });
    expect(res.status).toBe(400);
  });
});

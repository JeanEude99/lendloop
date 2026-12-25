import { v } from "convex/values";
import { internalAction } from "./_generated/server";

export const dispatchWebhook = internalAction({
  args: {
    eventType: v.string(),
    requestId: v.string(),
    toolName: v.string(),
    borrowerName: v.string(),
    lenderName: v.string(),
    loanId: v.optional(v.string()),
  },
  handler: async (_ctx, args) => {
    const webhookUrl = process.env.N8N_WEBHOOK_URL;
    const webhookSecret = process.env.N8N_WEBHOOK_SECRET;

    if (!webhookUrl || !webhookSecret) {
      console.log(
        "[webhook] N8N_WEBHOOK_URL or N8N_WEBHOOK_SECRET not configured — skipping dispatch"
      );
      return;
    }

    const payload = JSON.stringify({
      eventType: args.eventType,
      requestId: args.requestId,
      toolName: args.toolName,
      borrowerName: args.borrowerName,
      lenderName: args.lenderName,
      loanId: args.loanId,
      timestamp: new Date().toISOString(),
    });

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(webhookSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const signatureBuffer = await crypto.subtle.sign(
      "HMAC",
      key,
      encoder.encode(payload)
    );
    const signature = Array.from(new Uint8Array(signatureBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Signature-256": `sha256=${signature}`,
        },
        body: payload,
      });

      if (!response.ok) {
        console.error(
          `[webhook] n8n responded with ${response.status}: ${await response.text()}`
        );
      }
    } catch (error) {
      console.error("[webhook] Failed to dispatch:", error);
    }
  },
});

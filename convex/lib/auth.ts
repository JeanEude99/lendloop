import { QueryCtx, MutationCtx } from "../_generated/server";
import { getUserByClerkId } from "../users";
import { Doc } from "../_generated/dataModel";

export async function requireAuth(
  ctx: QueryCtx | MutationCtx
): Promise<Doc<"users">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Authentication required");
  }

  const user = await getUserByClerkId(ctx, identity.subject);
  if (!user) {
    throw new Error("User not found in database — sync may be pending");
  }

  return user;
}

export async function requireAdmin(
  ctx: QueryCtx | MutationCtx
): Promise<Doc<"users">> {
  const user = await requireAuth(ctx);
  if (user.role !== "admin") {
    throw new Error("Admin access required");
  }
  return user;
}

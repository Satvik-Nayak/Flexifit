import { internalMutation, mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const createPlan = internalMutation({
  args: {
    userId: v.string(),
    name: v.string(),
    workoutPlan: v.object({
      schedule: v.array(v.string()),
      exercises: v.array(
        v.object({
          day: v.string(),
          routines: v.array(
            v.object({
              name: v.string(),
              sets: v.number(),
              reps: v.number(),
            })
          ),
        })
      ),
    }),
    dietPlan: v.object({
      dailyCalories: v.number(),
      meals: v.array(
        v.object({
          name: v.string(),
          foods: v.array(v.string()),
        })
      ),
    }),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    const activePlans = await ctx.db
      .query("plans")
      .withIndex("by_user_id", (q) => q.eq("userId", args.userId))
      .filter((q) => q.eq(q.field("isActive"), true))
      .collect();

    for (const plan of activePlans) {
      await ctx.db.patch(plan._id, { isActive: false });
    }

    const planId = await ctx.db.insert("plans", args);

    return planId;
  },
});

export const getUserPlans = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    const plans = await ctx.db
      .query("plans")
      .withIndex("by_user_id", (q) => q.eq("userId", identity.subject))
      .order("desc")
      .collect();

    return plans;
  },
});

export const beginGeneration = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Sign in to generate a plan.");
    if (!/^[0-9a-f-]{36}$/i.test(token)) throw new Error("Invalid request token.");

    const now = Date.now();
    const active = await ctx.db.query("planRequests")
      .withIndex("by_user_time", (q) => q.eq("userId", identity.subject).gt("expiresAt", now))
      .take(4);
    if (active.length >= 4) throw new Error("Too many attempts. Try again in 15 minutes.");
    const duplicate = await ctx.db.query("planRequests")
      .withIndex("by_token", (q) => q.eq("token", token)).first();
    if (duplicate) throw new Error("Invalid request token.");
    await ctx.db.insert("planRequests", { token, userId: identity.subject, expiresAt: now + 15 * 60 * 1000, used: false });
  },
});

export const consumeGeneration = internalMutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const request = await ctx.db.query("planRequests")
      .withIndex("by_token", (q) => q.eq("token", token)).first();
    if (!request || request.used || request.expiresAt <= Date.now()) return null;
    await ctx.db.patch(request._id, { used: true });
    return request.userId;
  },
});

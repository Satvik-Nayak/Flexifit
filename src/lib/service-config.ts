export const clerkReady = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
export const savedPlansReady = clerkReady && Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);
export const voiceReady = savedPlansReady && Boolean(
  process.env.NEXT_PUBLIC_VAPI_API_KEY && process.env.NEXT_PUBLIC_VAPI_WORKFLOW_ID,
);

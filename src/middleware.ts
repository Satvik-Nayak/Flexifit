import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

const isProtectedRoute = createRouteMatcher([
  "/workout",
  "/workout/(.*)",
  "/yoga",
  "/yoga/(.*)",
  "/generate-program",
  "/generate-program/(.*)",
  "/profile",
  "/profile/(.*)",
]);

const isClerkRoute = createRouteMatcher([
  "/workout",
  "/workout/(.*)",
  "/yoga",
  "/yoga/(.*)",
  "/generate-program",
  "/generate-program/(.*)",
  "/profile",
  "/profile/(.*)",
  "/sign-in",
  "/sign-in/(.*)",
  "/sign-up",
  "/sign-up/(.*)",
  "/(api|trpc)(.*)",
]);

const hasClerkKeys = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY
);

const clerkHandler = clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) await auth.protect();
});

export default function middleware(req: NextRequest, event: NextFetchEvent) {
  if (!hasClerkKeys || !isClerkRoute(req)) {
    return NextResponse.next();
  }
  return clerkHandler(req, event);
}

export const config = {
  matcher: [
    // Skip Next.js internals, public asset folders, and static files
    "/((?!_next|workout-assets|yoga-assets|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|bin|wav|webm)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};

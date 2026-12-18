# FlexiFit

FlexiFit is a Next.js app that uses a voice session to collect fitness preferences, generates a workout and meal plan, and lets signed-in users view their saved plans.

[Try the project demo](https://flexifit-preview.satviknayak63.workers.dev/)

The public demo uses sample data. It does not collect health information or open a voice session.

## Yoga and Workout

The Practice link opens the camera tools at `/practice/index.html`. Yoga uses the supplied pose classifier to estimate hold times. Workout adapts the supplied [AI Workout Assistant](https://github.com/reevald/ai-workout-assistant) project for browser-based squat and push-up counting. Both tools require HTTPS (or localhost) and load TensorFlow.js and MoveNet on demand. Camera footage stays on the device. Practice results are session-only.

## Run locally

1. Install the locked dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and fill it with the settings from your Clerk, Convex, and Vapi projects.
3. Run `npx convex dev` to configure a development deployment, then `npm run dev`.
4. Open `http://localhost:3000`.

## Configure a production deployment

1. Deploy this repository as a Next.js app on a server-capable host such as Vercel. Set the variables in `.env.example` in the host's project settings.
2. Configure a production Convex deployment and set `NEXT_PUBLIC_CONVEX_URL` on the Next.js host to its client deployment URL. Deploy the functions from `convex/`. In Convex, set `CLERK_JWT_ISSUER_DOMAIN` to your production Clerk issuer, use the Convex JWT audience `convex`, and set `CLERK_WEBHOOK_SECRET` for the `/clerk-webhook` HTTPS endpoint on the Convex HTTP actions URL.
3. Set `GEMINI_API_KEY`, `GEMINI_MODEL`, and `VAPI_WEBHOOK_SECRET` in Convex. In Vapi, point the workflow's plan-generation request to `/vapi/generate-program` on the Convex HTTP actions URL and attach a custom bearer credential with the same secret. Pass the session's `request_token` variable as the JSON field `request_token` alongside the existing fitness fields. Do not send a user ID. The backend resolves the signed-in owner from the request token.
4. Verify the production domain in Clerk. Test sign-in, the voice workflow, and plan retrieval with a dedicated test account before accepting real users. Ensure user-facing disclosures cover voice processing and the data passed to the connected services.

Keep private keys and deployment secrets in service dashboards or an ignored local environment file.

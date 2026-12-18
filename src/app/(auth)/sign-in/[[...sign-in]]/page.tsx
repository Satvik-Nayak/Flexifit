import { SignIn } from "@clerk/nextjs";

import ServiceUnavailable from "@/components/ServiceUnavailable";
import { clerkReady } from "@/lib/service-config";

const SignInPage = () => {
  if (!clerkReady) return <ServiceUnavailable title="Sign in" />;
  return (
    <main className="flex h-screen w-full items-center justify-center">
      <SignIn />
    </main>
  );
};
export default SignInPage;

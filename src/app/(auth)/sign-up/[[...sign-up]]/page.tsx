import { SignUp } from "@clerk/nextjs";

import ServiceUnavailable from "@/components/ServiceUnavailable";
import { clerkReady } from "@/lib/service-config";

const SignUpPage = () => {
  if (!clerkReady) return <ServiceUnavailable title="Sign up" />;
  return (
    <main className="flex h-screen w-full items-center justify-center">
      <SignUp />
    </main>
  );
};
export default SignUpPage;

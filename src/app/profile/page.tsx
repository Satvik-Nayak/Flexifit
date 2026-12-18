import ServiceUnavailable from "@/components/ServiceUnavailable";
import { savedPlansReady } from "@/lib/service-config";
import ProfileClient from "./ProfileClient";

export default function Page() {
  return savedPlansReady ? <ProfileClient /> : <ServiceUnavailable title="Saved plans" />;
}

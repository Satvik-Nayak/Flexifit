import ServiceUnavailable from "@/components/ServiceUnavailable";
import { voiceReady } from "@/lib/service-config";
import GenerateProgramClient from "./GenerateProgramClient";

export default function Page() {
  return voiceReady ? <GenerateProgramClient /> : <ServiceUnavailable title="Voice coaching" />;
}

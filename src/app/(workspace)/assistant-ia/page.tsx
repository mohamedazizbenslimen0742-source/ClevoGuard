import { ControlledAssistant } from "@/features/assistant/controlled-assistant";
import { listVulnerabilities } from "@/server/services/finding.service";

export default async function AssistantPage() {
  const vulnerabilities = await listVulnerabilities();

  return <ControlledAssistant vulnerabilities={vulnerabilities} />;
}

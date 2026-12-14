import { jsonWithUsage, readAiUsage } from "@/lib/ai-usage";

export async function GET(request: Request) {
  const result = await readAiUsage(request);
  return jsonWithUsage(result.usage, result.setCookie);
}

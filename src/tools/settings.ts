import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiGet, getAthleteId } from "../client.js";
import { withErrorHandling } from "./helpers.js";

async function getAthleteSettings() {
  const athleteId = await getAthleteId();
  const settings = await apiGet<unknown>(`/fitness/v1/athletes/${athleteId}/settings`);
  return { settings };
}

export function registerSettingsTool(server: McpServer): void {
  server.registerTool(
    "get_athlete_settings",
    {
      title: "Get athlete settings",
      description:
        "Get the athlete's TrainingPeaks settings: FTP, threshold pace/heart rate, and heart rate/power/pace training zones.",
      inputSchema: {},
    },
    withErrorHandling(getAthleteSettings),
  );
}

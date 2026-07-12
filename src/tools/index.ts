import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerProfileTool } from "./profile.js";
import { registerWorkoutTools } from "./workouts.js";
import { registerFitnessTool } from "./fitness.js";
import { registerSettingsTool } from "./settings.js";
import { registerPersonalRecordsTool } from "./personalRecords.js";

export function registerAllTools(server: McpServer): void {
  registerProfileTool(server);
  registerWorkoutTools(server);
  registerFitnessTool(server);
  registerSettingsTool(server);
  registerPersonalRecordsTool(server);
}

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getUser } from "../client.js";
import { withErrorHandling } from "./helpers.js";

interface RawUser {
  personId?: number;
  email?: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  settings?: { account?: { isPremium?: boolean } };
}

async function getProfile() {
  const user = (await getUser()) as RawUser;
  const first = user.firstName ?? "";
  const last = user.lastName ?? "";
  const name = user.fullName || `${first} ${last}`.trim() || null;
  const isPremium = user.settings?.account?.isPremium ?? false;

  return {
    athlete_id: user.personId ?? null,
    name,
    email: user.email ?? null,
    account_type: isPremium ? "premium" : "basic",
  };
}

export function registerProfileTool(server: McpServer): void {
  server.registerTool(
    "get_profile",
    {
      title: "Get athlete profile",
      description: "Get the authenticated TrainingPeaks athlete's profile: ID, name, email, account type.",
      inputSchema: {},
    },
    withErrorHandling(getProfile),
  );
}

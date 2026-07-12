import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiGet, getAthleteId } from "../client.js";
import { withErrorHandling } from "./helpers.js";

const BIKE_PR_TYPES = [
  "power5sec",
  "power1min",
  "power5min",
  "power10min",
  "power20min",
  "power60min",
  "power90min",
  "hR5sec",
  "hR1min",
  "hR5min",
  "hR10min",
  "hR20min",
  "hR60min",
  "hR90min",
] as const;

const RUN_PR_TYPES = [
  "hR5sec",
  "hR1min",
  "hR5min",
  "hR10min",
  "hR20min",
  "hR60min",
  "hR90min",
  "speed400Meter",
  "speed800Meter",
  "speed1K",
  "speed1Mi",
  "speed5K",
  "speed5Mi",
  "speed10K",
  "speed10Mi",
  "speedHalfMarathon",
  "speedMarathon",
  "speed50K",
] as const;

const PR_TYPES = [...new Set([...BIKE_PR_TYPES, ...RUN_PR_TYPES])] as [string, ...string[]];

interface RawRecord {
  rank?: number | null;
  value?: number | null;
  workoutId?: number | null;
  workoutTitle?: string | null;
  workoutDate?: string | null;
}

async function getPersonalRecords(args: { sport: "Bike" | "Run"; pr_type: string; days?: number }) {
  const days = args.days ?? 3650;
  const athleteId = await getAthleteId();
  const end = new Date();
  const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);

  const raw = await apiGet<RawRecord[]>(`/personalrecord/v2/athletes/${athleteId}/${args.sport}`, {
    prType: args.pr_type,
    startDate: `${start.toISOString().slice(0, 10)}T00:00:00`,
    endDate: `${end.toISOString().slice(0, 10)}T00:00:00`,
  });

  const records = (raw ?? []).map((r) => ({
    rank: r.rank ?? null,
    value: r.value ?? null,
    workout_id: r.workoutId ?? null,
    workout_title: r.workoutTitle ?? null,
    date: r.workoutDate?.split("T")[0] ?? null,
  }));

  return { sport: args.sport, pr_type: args.pr_type, days, records };
}

export function registerPersonalRecordsTool(server: McpServer): void {
  server.registerTool(
    "get_personal_records",
    {
      title: "Get personal records",
      description:
        "Get ranked personal records (peaks) for a sport and metric, e.g. best 20-minute power or fastest 5K. " +
        `Bike pr_type options: ${BIKE_PR_TYPES.join(", ")}. Run pr_type options: ${RUN_PR_TYPES.join(", ")}.`,
      inputSchema: {
        sport: z.enum(["Bike", "Run"]),
        pr_type: z.enum(PR_TYPES).describe("Which PR metric to fetch, e.g. power20min or speed5K"),
        days: z.number().int().positive().optional().describe("Days of history to search. Default 3650 (~10 years, effectively all-time)."),
      },
    },
    withErrorHandling(getPersonalRecords),
  );
}

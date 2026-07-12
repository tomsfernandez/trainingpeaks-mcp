import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiPost, getAthleteId } from "../client.js";
import { withErrorHandling } from "./helpers.js";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

interface PerformanceEntry {
  workoutDay?: string;
  tssActual?: number | null;
  ctl?: number | null;
  atl?: number | null;
  tsb?: number | null;
}

function round1(n: number | null | undefined): number | null {
  return n === null || n === undefined ? null : Math.round(n * 10) / 10;
}

function fitnessStatus(tsb: number): string {
  if (tsb > 25) return "Very fresh (detraining risk)";
  if (tsb > 10) return "Fresh (race ready)";
  if (tsb > 0) return "Neutral (normal training)";
  if (tsb > -10) return "Tired (absorbing training)";
  if (tsb > -25) return "Very tired (high fatigue)";
  return "Exhausted (overreaching risk)";
}

function defaultDateRange(days: number): { start: string; end: string } {
  const end = new Date();
  const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

async function getFitnessTrends(args: {
  days?: number;
  start_date?: string;
  end_date?: string;
  atl_constant?: number;
  ctl_constant?: number;
}) {
  const { start, end } =
    args.start_date && args.end_date
      ? { start: args.start_date, end: args.end_date }
      : defaultDateRange(args.days ?? 90);

  const athleteId = await getAthleteId();
  const raw = await apiPost<PerformanceEntry[]>(
    `/fitness/v1/athletes/${athleteId}/reporting/performancedata/${start}/${end}`,
    {
      atlConstant: args.atl_constant ?? 7,
      atlStart: 0,
      ctlConstant: args.ctl_constant ?? 42,
      ctlStart: 0,
      workoutTypes: [],
    },
  );

  const dailyData = (raw ?? []).map((entry) => ({
    date: entry.workoutDay?.split("T")[0] ?? null,
    tss: entry.tssActual ?? 0,
    ctl: round1(entry.ctl ?? 0),
    atl: round1(entry.atl ?? 0),
    tsb: round1(entry.tsb ?? 0),
  }));

  const latest = dailyData.at(-1);
  const current =
    latest && latest.ctl !== null && latest.atl !== null && latest.tsb !== null
      ? {
          ctl: latest.ctl,
          atl: latest.atl,
          tsb: latest.tsb,
          fitness_status: fitnessStatus(latest.tsb),
        }
      : null;

  return {
    date_range: { start, end },
    current,
    daily_data: dailyData,
  };
}

export function registerFitnessTool(server: McpServer): void {
  server.registerTool(
    "get_fitness_trends",
    {
      title: "Get fitness trends (CTL/ATL/TSB)",
      description:
        "Get daily Chronic Training Load (fitness), Acute Training Load (fatigue), and Training Stress Balance (form) over a date range, plus current values and a human-readable fitness status.",
      inputSchema: {
        days: z.number().int().positive().max(730).optional().describe("Days of history ending today. Default 90. Ignored if start_date/end_date given."),
        start_date: z.string().regex(DATE_RE).optional().describe("Start date, YYYY-MM-DD"),
        end_date: z.string().regex(DATE_RE).optional().describe("End date, YYYY-MM-DD"),
        atl_constant: z.number().int().positive().optional().describe("ATL (fatigue) decay constant in days. Default 7."),
        ctl_constant: z.number().int().positive().optional().describe("CTL (fitness) decay constant in days. Default 42."),
      },
    },
    withErrorHandling(getFitnessTrends),
  );
}

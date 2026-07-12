import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiGet, getAthleteId, TPApiError } from "../client.js";
import { sportFromTypeValue } from "../sports.js";
import { withErrorHandling } from "./helpers.js";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const dateSchema = z.string().regex(DATE_RE, "Date must be in YYYY-MM-DD format");
const MAX_RANGE_DAYS = 180;

interface RawWorkout {
  workoutId: number;
  workoutDay: string;
  title?: string | null;
  workoutTypeValueId?: number | string | null;
  totalTimePlanned?: number | null;
  totalTime?: number | null;
  tssPlanned?: number | null;
  tssActual?: number | null;
  distancePlanned?: number | null;
  distance?: number | null;
  completed?: boolean | null;
  description?: string | null;
}

function toKm(meters: number | null | undefined): number | null {
  return meters === null || meters === undefined ? null : meters / 1000;
}

function summarize(w: RawWorkout) {
  const isCompleted = Boolean(w.completed) || (w.totalTime !== null && w.totalTime !== undefined);
  return {
    id: String(w.workoutId),
    date: w.workoutDay?.split("T")[0] ?? null,
    title: w.title ?? null,
    sport: sportFromTypeValue(w.workoutTypeValueId ?? null),
    status: isCompleted ? "completed" : "planned",
    duration_planned_hours: w.totalTimePlanned ?? null,
    duration_actual_hours: w.totalTime ?? null,
    tss_planned: w.tssPlanned ?? null,
    tss_actual: w.tssActual ?? null,
    distance_planned_km: toKm(w.distancePlanned),
    distance_actual_km: toKm(w.distance),
    description: w.description ?? null,
  };
}

function assertRange(startDate: string, endDate: string): void {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (end < start) {
    throw new TPApiError("end_date must not be before start_date.", "API_ERROR");
  }
  const days = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
  if (days > MAX_RANGE_DAYS) {
    throw new TPApiError(`Date range too large (${Math.round(days)} days). Max is ${MAX_RANGE_DAYS} days.`, "API_ERROR");
  }
}

async function listWorkouts(args: { start_date: string; end_date: string; status?: "all" | "planned" | "completed" }) {
  assertRange(args.start_date, args.end_date);
  const athleteId = await getAthleteId();
  const raw = await apiGet<RawWorkout[]>(
    `/fitness/v6/athletes/${athleteId}/workouts/${args.start_date}/${args.end_date}`,
  );

  let workouts = (raw ?? []).map(summarize);
  const status = args.status ?? "all";
  if (status !== "all") {
    workouts = workouts.filter((w) => w.status === status);
  }

  return {
    date_range: { start: args.start_date, end: args.end_date },
    count: workouts.length,
    workouts,
  };
}

interface RawWorkoutDetail extends RawWorkout {
  ifPlanned?: number | null;
  if?: number | null;
  calories?: number | null;
  powerAverage?: number | null;
  normalizedPowerActual?: number | null;
  heartRateAverage?: number | null;
  cadenceAverage?: number | null;
  elevationGain?: number | null;
}

async function getWorkout(args: { workout_id: string }) {
  const athleteId = await getAthleteId();
  const w = await apiGet<RawWorkoutDetail>(`/fitness/v6/athletes/${athleteId}/workouts/${args.workout_id}`);

  return {
    id: String(w.workoutId),
    date: w.workoutDay?.split("T")[0] ?? null,
    title: w.title ?? null,
    sport: sportFromTypeValue(w.workoutTypeValueId ?? null),
    status: summarize(w).status,
    description: w.description ?? null,
    metrics: {
      duration_planned_hours: w.totalTimePlanned ?? null,
      duration_actual_hours: w.totalTime ?? null,
      tss_planned: w.tssPlanned ?? null,
      tss_actual: w.tssActual ?? null,
      if_planned: w.ifPlanned ?? null,
      if_actual: w.if ?? null,
      distance_planned_km: toKm(w.distancePlanned),
      distance_actual_km: toKm(w.distance),
      avg_power: w.powerAverage ?? null,
      normalized_power: w.normalizedPowerActual ?? null,
      avg_hr: w.heartRateAverage ?? null,
      avg_cadence: w.cadenceAverage ?? null,
      elevation_gain_m: w.elevationGain ?? null,
      calories: w.calories ?? null,
    },
  };
}

export function registerWorkoutTools(server: McpServer): void {
  server.registerTool(
    "list_workouts",
    {
      title: "List workouts",
      description:
        "List workouts (planned and/or completed) in a date range, up to 180 days. Returns summary metrics for each workout.",
      inputSchema: {
        start_date: dateSchema.describe("Start date, YYYY-MM-DD"),
        end_date: dateSchema.describe("End date, YYYY-MM-DD"),
        status: z
          .enum(["all", "planned", "completed"])
          .optional()
          .describe("Filter by workout status. Defaults to all."),
      },
    },
    withErrorHandling(listWorkouts),
  );

  server.registerTool(
    "get_workout",
    {
      title: "Get workout detail",
      description: "Get full detail and metrics for a single workout by ID (from list_workouts).",
      inputSchema: {
        workout_id: z.string().describe("The workout ID"),
      },
    },
    withErrorHandling(getWorkout),
  );
}

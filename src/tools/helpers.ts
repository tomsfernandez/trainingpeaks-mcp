import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { TPApiError } from "../client.js";

export function ok(data: unknown): CallToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
  };
}

export function toolError(message: string): CallToolResult {
  return {
    content: [{ type: "text", text: message }],
    isError: true,
  };
}

export function withErrorHandling<Args extends unknown[]>(
  fn: (...args: Args) => Promise<unknown>,
): (...args: Args) => Promise<CallToolResult> {
  return async (...args: Args) => {
    try {
      const result = await fn(...args);
      return ok(result);
    } catch (err) {
      if (err instanceof TPApiError) {
        return toolError(`[${err.code}] ${err.message}`);
      }
      return toolError(err instanceof Error ? err.message : String(err));
    }
  };
}

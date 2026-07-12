#!/usr/bin/env node
import { login } from "./auth/login.js";
import { clearCookie, credentialsPath, loadCookie } from "./auth/store.js";
import { getUser, TPApiError } from "./client.js";
import { serve } from "./server.js";

async function status(): Promise<void> {
  const cookie = await loadCookie();
  if (!cookie) {
    console.log("Not logged in. Run `trainingpeaks-mcp login`.");
    process.exitCode = 1;
    return;
  }

  try {
    const user = await getUser();
    console.log(`Logged in as ${user.email ?? user.personId} (credentials: ${credentialsPath()})`);
  } catch (err) {
    if (err instanceof TPApiError) {
      console.log(`Stored session is invalid or expired: ${err.message}`);
    } else {
      console.log(`Could not verify session: ${err instanceof Error ? err.message : String(err)}`);
    }
    process.exitCode = 1;
  }
}

async function main(): Promise<void> {
  const command = process.argv[2] ?? "serve";

  switch (command) {
    case "login":
      await login();
      console.log("Logged in to TrainingPeaks.");
      break;
    case "logout":
      await clearCookie();
      console.log("Logged out.");
      break;
    case "status":
      await status();
      break;
    case "serve":
      await serve();
      break;
    default:
      console.error(`Unknown command: ${command}`);
      console.error("Usage: trainingpeaks-mcp [login|logout|status|serve]");
      process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});

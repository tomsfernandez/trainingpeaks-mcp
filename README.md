# trainingpeaks-mcp

An MCP (Model Context Protocol) server that lets an LLM (Claude, etc.) read
your TrainingPeaks training data — workouts, fitness trends (CTL/ATL/TSB),
zones, and personal records — so you can ask it to analyze your training.

## How this works

TrainingPeaks does not offer a public API for personal accounts (their
Partner API is restricted to approved commercial integrations). This server
instead talks to the same internal API the TrainingPeaks web app itself
uses (`tpapi.trainingpeaks.com`), authenticated the same way the web app is:
a session cookie (`Production_tpAuth`) exchanged for a short-lived bearer
token.

**This is an unofficial integration.** It is not affiliated with or
endorsed by TrainingPeaks, and the internal endpoints it relies on could
change without notice. Use it in accordance with TrainingPeaks' terms of
service.

It is read-only: it cannot create, edit, or delete anything in your
TrainingPeaks account.

## Setup

```bash
npm install
npm run build
```

### Log in

```bash
npm run login
```

This opens a real (visible) browser window at the TrainingPeaks login page.
Log in there as you normally would — including any 2FA or CAPTCHA. The CLI
watches for the session cookie TrainingPeaks issues once login succeeds,
saves it to `~/.trainingpeaks-mcp/credentials.json` (readable only by your
user), and closes the browser.

The first run may need to download a Chromium build for Playwright:

```bash
npx playwright install chromium
```

Check whether you're logged in at any time with:

```bash
npm run status
```

And log out (delete the stored session) with:

```bash
npm run logout
```

Sessions typically last a few weeks; if the server starts reporting
`AUTH_EXPIRED` errors, just run `npm run login` again.

Alternatively, you can skip the stored credentials file entirely and pass
the cookie value directly via the `TP_AUTH_COOKIE` environment variable
(useful for the MCP client config) — it takes priority over the stored file.

### Connect it to an MCP client

Add it to your MCP client config (e.g. Claude Desktop's
`claude_desktop_config.json`, or Claude Code's MCP settings):

```json
{
  "mcpServers": {
    "trainingpeaks": {
      "command": "node",
      "args": ["/absolute/path/to/trainingpeaks-mcp/dist/cli.js", "serve"]
    }
  }
}
```

## Tools

| Tool | Description |
| --- | --- |
| `get_profile` | Athlete ID, name, email, account type. |
| `list_workouts` | Workouts in a date range (max 180 days), with summary metrics. Filter by planned/completed. |
| `get_workout` | Full detail for a single workout: duration, TSS, IF, power, HR, cadence, elevation, etc. |
| `get_fitness_trends` | Daily CTL (fitness) / ATL (fatigue) / TSB (form), plus current values and a plain-language status. |
| `get_athlete_settings` | FTP, threshold pace/HR, and heart-rate/power/pace training zones. |
| `get_personal_records` | Ranked bests for a sport + metric (e.g. 20-minute power, 5K pace). |

## Development

```bash
npm run typecheck   # tsc --noEmit
npm run dev          # tsc --watch
```

Source layout:

- `src/client.ts` — HTTP client for `tpapi.trainingpeaks.com`: cookie→token
  exchange, token caching/refresh, athlete ID resolution.
- `src/auth/` — credential storage and the Playwright login flow.
- `src/tools/` — one file per MCP tool.
- `src/server.ts` / `src/cli.ts` — MCP server wiring and the CLI entry point.

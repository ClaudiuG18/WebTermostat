# Web bench integration

## Scope

Use the spare Test1 ESP and the development backend on port 8788.
Do not replace the live site's files or modify the production Nginx
configuration during this test.

The built React web application requests /api/server relative to its own
origin. The loopback-only Node bench server serves the built files
and forwards the control route and explicitly permitted read-only history
and command routes with the operator bearer token loaded from a private
environment file. It does not expose the ESP telemetry route. It is not a production web server
or a user authentication mechanism.

## Start

Start the usual authenticated bench backend separately. Then in
the web repository:

```powershell
npm ci
npm test
npm run typecheck
npm run build:web
$env:THERMOSTAT_BACKEND_URL = "http://192.168.2.223:8788"
node --env-file="$bench\backend.env" scripts/bench-server.cjs
```

The example assumes the same PowerShell variable bench used for the
private backend environment file. If it is unavailable in this shell,
substitute the actual path to that file without displaying its content.
Change the IP only if the backend is listening elsewhere. No operator
token should be stored in this repository or any client-side Vite environment
variable. Open http://127.0.0.1:8080 on the PC.

The script requires a valid operator token and refuses other host
headers, cross-origin requests and API paths outside its explicit allowlist for backend access. It always listens on loopback. Do not expose it
to other hosts. The backend link is HTTP on the isolated bench only.

## Verification

- Verify the room list shows the reported setpoint, sensor readings,
  online status and heating request.
- Edit the Test1 setpoint then select Apply settings. The reported
  setpoint must not be changed optimistically.
- Observe queued/sent followed by Applied and saved after device ACK.
- Check settings revision and storage diagnostics.
- Change a local setting while a remote command is pending; verify
  the resulting cancelled/unconfirmed status is visible.
- Stop the bench backend. Verify stale warning and disabled controls.
  Restore the backend and wait for fresh telemetry.
- A legacy device has no acknowledged command status.
- Null or invalid sensor measurements must not appear as zero.

## History verification

Open Test1 settings and select View history. Choose 1 hour, 6 hours, 24 hours, 7 days or 30 days
for minute samples, or a daily period for UTC daily minimum/average/maximum
statistics (including archived records). Raw history is paginated up to 5,000
samples per request and uses a fixed end time per load. Missing time intervals
and invalid sensor readings are not interpolated. The heating chart shows
observed software command states, not measured relay runtime or energy use.

Refresh reloads the period. Selecting a different period cancels the previous
browser request. Empty periods and backend failures are distinct states.
Fit data zooms to the available measurements without changing the selected
query period. Time labels use a 24-hour clock.

## Command history verification

Open Test1 settings and select Command history. Filter the recorded protocol
v2 commands by status, open a command, and inspect its acknowledgement events.
Check the requested values, attempts, timestamps, persistence result and
reason (if any). A legacy command has no acknowledged history.

The local proxy allows POST /api/server and read-only GET /api/history,
GET /api/history/daily, GET /api/commands and GET /api/commands/:commandId.

## Later deployment

Keep the existing production user authentication until a reviewed
replacement is available. The production reverse proxy must protect
the website/control route and supply the operator credential only on
server-to-server requests. Do not reuse the development token, expose
the backend directly, or put a token in a static bundle. Review the
actual reverse-proxy configuration before deploying.

Deployment remains separate follow-up work. CI checks unit tests, TypeScript
and Vite web build; real hardware integration is performed by the tester.



React Router uses the same room, settings, history and command URLs. The bench
proxy already serves index.html for these routes on a direct load or reload.
A production static web host would need equivalent route fallbacks, without
routing API paths to the SPA. No production proxy configuration is changed.

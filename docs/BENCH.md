# Web bench integration

## Scope

Use the spare Test1 ESP and the development backend on port 8788.
Do not replace the live site's files or modify the production Nginx
configuration during this test.

The exported web application requests /api/server relative to its own
origin. The loopback-only Node bench server serves the exported files
and forwards this single API route with the operator bearer token
loaded from a private environment file. It does not expose the ESP
telemetry route or history routes. It is not a production web server
or a user authentication mechanism.

## Start

Start the usual authenticated bench backend separately. Then in
the Expo repository:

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
token should be stored in this repository or any Expo public environment
variable. Open http://127.0.0.1:8080 on the PC.

The script requires a valid operator token and refuses other host
headers, cross-origin JSON control requests and non-API-server routes
for backend access. It always listens on loopback. Do not expose it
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

## Later deployment

Keep the existing production user authentication until a reviewed
replacement is available. The production reverse proxy must protect
the website/control route and supply the operator credential only on
server-to-server requests. Do not reuse the development token, expose
the backend directly, or put a token in a static bundle. Review the
actual reverse-proxy configuration before deploying.

History views, command event history and deployment are separate
follow-up work. The initial CI checks unit tests, TypeScript and web
export; real hardware integration is performed by the tester.

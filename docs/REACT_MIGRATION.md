# React web migration

## Scope

The Expo web baseline (`4e55008b83e6f573f7f5a7d022f6ca5edfce48f7`) is
retained in Git history. This branch replaces Expo, React Native, NativeWind,
Metro and native build configuration with React, TypeScript, React Router and
Vite. The dedicated .NET MAUI clients are unaffected.

- Preserve the existing dark visual design, route URLs and all features.
- Replace native UI primitives with semantic HTML, native selects and CSS.
- Keep Zustand, API validation, polling, command control, history parsing,
  graph algorithms and the authenticated loopback bench proxy.
- No backend, ESP, credentials, production Nginx or production database changes.
- Vite exports static assets to the existing `dist/` directory.

## Verification (2026-12-27)

| Check | Result |
| --- | --- |
| Existing automated tests | PASS (33/33) |
| TypeScript strict typecheck | PASS |
| Vite build | PASS |
| npm dependency audit | 0 findings at verification time |
| Desktop Chromium smoke | PASS |
| Mobile-width Chromium smoke (390 px) | PASS |
| GitHub Actions (migration commit) | PASS |
| Windows Test1 bench operation | PASS (tester-reported) |

The browser smoke test used the built static site, the unchanged bench proxy,
a local authenticated backend and an isolated in-memory SQLite database.
Synthetic telemetry and acknowledgement messages were used; no actual ESP or
production service was contacted.

Verified: rooms navigation, native selects, command queueing and disabled
controls during an active command, unchanged reported setpoint before ACK,
confirmed setpoint and persistence after ACK, raw and daily graphs, zoom,
command history filtering and event detail, direct-route reload, layout at
390 px, stale data and disabled controls during backend outage, recovery after
backend restart. No page errors or browser authorization header leakage were
observed in that smoke test.

The original Expo dependency audit reported 31 findings (18 high, 12 moderate,
1 low). The React/Vite lockfile has 54 package entries excluding root versus
826 in the Expo baseline (including optional platform-specific lock entries).
The new JS bundle is approximately 284 kB uncompressed (90 kB gzip),
compared to the reported Expo web bundle of approximately 1.1 MB.
The new audit result is a snapshot, not a guarantee of application security.
CI additionally checks the dependency audit and fails on high or critical
findings.

Vite emits informational bundling warnings for the React Router module-level
"use client" directive; the SPA build succeeds. No server-component rendering
is used.

## Bench confirmation and CI

The tester confirmed that the migrated web application works on the Windows
Test1 bench after receiving the regression checklist. Detailed per-step logs
were not supplied for this final confirmation; this is a tester-reported result.

[Web CI run 52107654026](https://github.com/ClaudiuG18/Expo_App_Termostat/actions/runs/52107654026)
for `ddb16ae0cfcb0fc435d38ec677555cb2568ceaad` passed clean installation,
dependency audit gate, automated tests, TypeScript and web build.

## Remaining verification

Application deployment is not performed by this branch. Production authentication,
secure transport, physical relay and thermal/electrical safety remain outside
the scope of this migration.

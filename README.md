# AppTermostat Web

A browser-only React, TypeScript and Vite frontend for the AppTermostat system.
The ESP8266 firmware and Node.js backend remain independent. Android and iOS are
maintained in [TermostatDotnetMaui](https://github.com/ClaudiuG18/TermostatDotnetMaui).

## Development

Use Node.js 24 and npm:

```bash
npm ci
npm test
npm run typecheck
npm run build:web
npm audit
```

The build produces static files in `dist/`. The bench server serves those
files and forwards only permitted same-origin API requests to the authenticated
backend. It is not a production server.

See [Web bench integration](docs/BENCH.md) for running the built application
and [Web verification report](docs/TEST_REPORT.md) for the original Expo
baseline evidence. [React migration](docs/REACT_MIGRATION.md) documents the
migration and its verification.

## Application features

- Current rooms, reported setpoint, sensor readings and diagnostics.
- Validated remote controls with acknowledgement and persistence indicators.
- History charts (minute samples and UTC daily statistics), zoom to recorded data.
- Persisted protocol v2 command history and acknowledgement event timeline.
- Explicit stale/offline states and control blocking.

The browser uses same-origin `POST /api/server`, `GET /api/history`,
`GET /api/history/daily`, `GET /api/commands` and `GET /api/commands/:commandId`.
Never embed the operator token in client-side code or Vite environment variables.
The dedicated backend and firmware API contracts are unchanged.

Production user authentication, secure transport, deployment and hardware safety
verification remain separate work.

# AppTermostat Web

Expo Router / React / TypeScript frontend for the AppTermostat system.

The dedicated Android/iOS application is maintained in [TermostatDotnetMaui](https://github.com/ClaudiuG18/TermostatDotnetMaui). This repository's verified workflow is web development.

## Development

Use Node.js 24 and npm.

```bash
npm ci
npm test
npm run typecheck
npm run build:web
```

The browser calls same-origin `POST /api/server`, `GET /api/history`, `GET /api/history/daily`, `GET /api/commands` and `GET /api/commands/:commandId` endpoints. Never embed an operator token in Expo public configuration or browser JavaScript.

See [Web bench integration](docs/BENCH.md) for running the exported website with an authenticated development backend on a local bench. The existing production website and reverse proxy are not changed by this branch.

The web history page shows temperature, setpoint, humidity, sampled heating requests and UTC daily statistics without additional chart dependencies. Command history shows persisted protocol v2 commands and their acknowledgement events.

The UI displays reported values, distinguishes queued/sent commands from acknowledged application, and retains stale values with a warning instead of replacing them with zero. V1 devices cannot provide ACK confirmation. Physical heating safety, production authentication and secure transport are outside the web bench verification scope.

See [Web verification report](docs/TEST_REPORT.md) for CI results, bench evidence and remaining release limitations.

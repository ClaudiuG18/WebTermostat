# Web verification report

## Scope and traceability

- Date: 2026-12-27
- Reference web commit: `d4e73b8866d466f28aadf5793e3cbf45b78159ac`
- Backend: LocalServer development instance, authenticated bench configuration on port 8788, SQLite
- Device: Test1 (ESP8266 D1 Mini, BME280), firmware 0.1.0-dev, Git commit `09b00985dd93`, clean build
- Client: Windows PC, Chrome, loopback-only bench proxy on port 8080
- Production deployment: not performed

## Automated verification

[GitHub Actions run 52095402818](https://github.com/ClaudiuG18/Expo_App_Termostat/actions/runs/52095402818) completed successfully for the reference commit.

| Check | Result | Evidence |
| --- | --- | --- |
| Clean dependency installation | PASS | CI npm ci |
| Unit and proxy tests | PASS | 33/33 locally; CI npm test successful |
| TypeScript | PASS | CI npm run typecheck |
| Web export | PASS | CI npm run build:web |
| Authenticated command queue, ACK, SQLite history and event timeline | PASS | Synthetic integration test against in-memory SQLite backend |

## Bench verification

These results are based on tester-reported observations and screenshots, not independent browser automation.

| ID | Check | Result |
| --- | --- | --- |
| WEB-01 | Room list displays Test1 temperature, setpoint, humidity, online status and heating request | PASS |
| WEB-02 | Remote setpoint change, acknowledgement and persistence indicators | PASS |
| WEB-03 | Return to rooms navigation | PASS |
| WEB-04 | Stale data, control blocking and backend recovery | PASS (tester-reported) |
| WEB-05 | Raw history chart displays recorded measurements | PASS |
| WEB-06 | Improved chart time ranges and fit-to-data display | PASS (tester-reported) |
| WEB-07 | Command list displays four recorded commands, latest first | PASS |
| WEB-08 | Command detail and acknowledgement event timeline | PASS |
| WEB-09 | Exhaustive manual coverage of filters, all failure statuses and daily history periods | NOT TESTED |

### Command acknowledgement evidence

The tester's screenshot for the 19 °C command displayed:

| Event | Local timestamp |
| --- | --- |
| Queued | 27.12.2026 11:15:19 |
| Sent | 27.12.2026 11:15:29 |
| Acknowledged / applied | 27.12.2026 11:15:39 |

Expected settings revision: 3. Delivery attempts: 1. Persistence: Saved.
The approximately 20-second round trip is consistent with the 10-second
telemetry and acknowledgement cadence; it is not a guaranteed latency bound.
The UI shows the device-reported persistence result, not an independent
inspection of the physical flash memory.

## Remaining work

- Resolve outstanding dependency audit findings before release. Earlier
  dependency remediation removed the reported critical findings, but other
  findings remained; rerun the audit to obtain the current result.
- Review production authentication, reverse proxy and secure transport.
- Verify Android/iOS regression separately.
- Verify production firmware and physical relay operation/electrical safety separately.

## Conclusion

The selected web bench integration tests and automated verification passed.
This report does not constitute production release approval.

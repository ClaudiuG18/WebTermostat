export type ControlValues = { setpoint?: number; calibTemp?: number };
export type ControlCommand = { id: string; cmd: ControlValues };

export type CommandStatus = {
  commandId: string;
  status: string;
  values: ControlValues;
  settingsPersisted: boolean | null;
  reason: string | null;
};

export type SensorData = {
  id: string;
  temp: number | null;
  rawTemp: number | null;
  hum: number | null;
  setpoint: number;
  calibTemp: number;
  hyst: number | null;
  relay: number;
  online: boolean;
  ageMs: number | null;
  lastUpdate: number | null;
  sensorValid: boolean | null;
  sensorStatus: string | null;
  firmwareVersion: string | null;
  gitCommit: string | null;
  gitDirty: boolean | null;
  settingsPersisted: boolean | null;
  storageStatus: string | null;
  protocolVersion: number;
  settingsRevision: number | null;
  commandStatus: CommandStatus | null;
};

type RecordValue = Record<string, unknown>;
function record(value: unknown): RecordValue {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid server response");
  }
  return value as RecordValue;
}
const finite = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const str = (v: unknown): string | null => typeof v === "string" ? v : null;
const bool = (v: unknown): boolean | null => typeof v === "boolean" ? v : null;

function commandStatus(value: unknown): CommandStatus | null {
  if (value == null) return null;
  const data = record(value);
  if (typeof data.commandId !== "string" || typeof data.status !== "string") {
    throw new Error("Invalid command status");
  }
  const values = record(data.values);
  return {
    commandId: data.commandId, status: data.status,
    values: {
      ...(finite(values.setpoint) !== null ? { setpoint: finite(values.setpoint)! } : {}),
      ...(finite(values.calibTemp) !== null ? { calibTemp: finite(values.calibTemp)! } : {}),
    },
    settingsPersisted: bool(data.settingsPersisted), reason: str(data.reason),
  };
}

function room(value: unknown): SensorData {
  const d = record(value);
  const setpoint = finite(d.setpoint), calibTemp = finite(d.calibTemp);
  if (typeof d.id !== "string" || !d.id.trim() || setpoint === null ||
      calibTemp === null || (d.relay !== 0 && d.relay !== 1)) {
    throw new Error("Invalid room data");
  }
  return {
    id: d.id, temp: finite(d.temp), rawTemp: finite(d.rawTemp), hum: finite(d.hum),
    setpoint, calibTemp, hyst: finite(d.hyst), relay: d.relay,
    online: d.online === true, ageMs: finite(d.ageMs), lastUpdate: finite(d.lastUpdate),
    sensorValid: bool(d.sensorValid), sensorStatus: str(d.sensorStatus),
    firmwareVersion: str(d.firmwareVersion), gitCommit: str(d.gitCommit),
    gitDirty: bool(d.gitDirty), settingsPersisted: bool(d.settingsPersisted),
    storageStatus: str(d.storageStatus), protocolVersion: d.protocolVersion === 2 ? 2 : 1,
    settingsRevision: finite(d.settingsRevision), commandStatus: commandStatus(d.commandStatus),
  };
}

export function parseResponse(value: unknown) {
  const data = record(value);
  if (!Array.isArray(data.rooms)) throw new Error("Invalid room list");
  const rooms = data.rooms.map(room);
  if (new Set(rooms.map(r => r.id)).size !== rooms.length) throw new Error("Duplicate room ID");
  return { rooms, commandStatus: commandStatus(data.commandStatus) };
}

// Web pickers can return a string even when Picker.Item.value is numeric.
// Normalize only known option values here; the API boundary stays number-only.
export function parsePickerValue(input: unknown, choices: readonly number[]): number | null {
  const value = typeof input === "number" ? input :
    typeof input === "string" && /^-?\d+(?:\.\d+)?$/.test(input) ? Number(input) : NaN;
  return Number.isFinite(value) && choices.includes(value) ? value : null;
}

export function makeCommand(id: string, values: ControlValues): ControlCommand {
  if (typeof id !== "string" || !id.trim() || id.length > 64) throw new Error("Invalid device ID");
  const cmd: ControlValues = {};
  for (const [field, min, max] of [["setpoint", 5, 30], ["calibTemp", -20, 20]] as const) {
    if (values[field] === undefined) continue;
    const value = values[field];
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
      throw new Error("Invalid " + field);
    }
    cmd[field] = value;
  }
  if (!Object.keys(cmd).length) throw new Error("No changed settings");
  return { id, cmd };
}

export function canControl(room: SensorData, connected: boolean, submitting: boolean): boolean {
  return connected && room.online && !submitting &&
    !["pending", "sent"].includes(room.commandStatus?.status ?? "");
}

export function measurement(value: number | null, valid: boolean | null, unit: string): string {
  return value === null || valid === false ? "—" : value.toFixed(1) + unit;
}

export function commandLabel(status: CommandStatus | null): string {
  if (!status) return "No recent acknowledged command";
  switch (status.status) {
    case "pending": return "Queued — waiting for device";
    case "sent": return "Sent — waiting for acknowledgement";
    case "applied": return status.settingsPersisted === true ? "Applied and saved" :
      status.settingsPersisted === false ? "Applied — not saved" : "Applied — persistence unknown";
    case "cancelled": return "Cancelled";
    case "expired": return "Expired";
    case "rejected": return "Rejected";
    case "unconfirmed": return "Unconfirmed — check device settings";
    default: return "Unknown command status";
  }
}

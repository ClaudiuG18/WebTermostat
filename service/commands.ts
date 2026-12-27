import type { CommandStatus, ControlValues } from "./contract";

export type CommandRecord = CommandStatus & {
  deviceId: string; createdAt: number; expiresAt: number; sentAt: number | null;
  completedAt: number | null; attempts: number; expectedBootId: string; expectedRevision: number;
};
export type CommandEvent = {
  eventId: number; commandId: string; eventType: string; status: string;
  occurredAt: number; attempts: number; settingsPersisted: boolean | null; reason: string | null;
};

const validId = (id: string) => typeof id === "string" && id.trim().length > 0 && id.length <= 64;
export const validCommandId = (id: string) => typeof id === "string" &&
  /^[A-Za-z0-9][A-Za-z0-9._~-]{0,127}$/.test(id);

function object(value: unknown): Record<string,unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid command history response");
  return value as Record<string,unknown>;
}
function string(value: unknown): string {
  if (typeof value !== "string" || !value.length) throw new Error("Invalid command history field");
  return value;
}
function integer(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new Error("Invalid command history number");
  return value;
}
function nullableInt(value: unknown) { return value === null ? null : integer(value); }
function nullableString(value: unknown) { return value === null ? null : string(value); }
function persisted(value: unknown): boolean | null {
  if (value !== null && typeof value !== "boolean") throw new Error("Invalid persistence state");
  return value;
}
function parseCommand(value: unknown, deviceId: string): CommandRecord {
  const d=object(value), commandId=string(d.commandId);
  if (!validCommandId(commandId) || d.deviceId!==deviceId) throw new Error("Command identity mismatch");
  const source=object(d.values), values:ControlValues={};
  for (const field of ["setpoint","calibTemp"] as const) {
    if (source[field] === undefined) continue;
    const value=source[field];
    if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Invalid command value");
    values[field]=value;
  }
  if (!Object.keys(values).length) throw new Error("Empty command values");
  return {commandId,deviceId,values,expectedBootId:string(d.expectedBootId),expectedRevision:integer(d.expectedRevision),
    status:string(d.status),createdAt:integer(d.createdAt),expiresAt:integer(d.expiresAt),sentAt:nullableInt(d.sentAt),
    completedAt:nullableInt(d.completedAt),attempts:integer(d.attempts),settingsPersisted:persisted(d.settingsPersisted),reason:nullableString(d.reason)};
}
function parseEvent(value: unknown, commandId: string):CommandEvent {
  const d=object(value);
  if (d.commandId!==commandId) throw new Error("Command event identity mismatch");
  return {eventId:integer(d.eventId),commandId,eventType:string(d.eventType),status:string(d.status),
    occurredAt:integer(d.occurredAt),attempts:integer(d.attempts),settingsPersisted:persisted(d.settingsPersisted),reason:nullableString(d.reason)};
}
async function request(path: string, signal?:AbortSignal, fetcher:typeof fetch=fetch) {
  const timeout=AbortSignal.timeout(6000);
  const response=await fetcher(path,{method:"GET",credentials:"same-origin",cache:"no-store",redirect:"error",signal:signal?AbortSignal.any([signal,timeout]):timeout});
  if (!response.ok) throw new Error(response.status===401?"Authentication required":"Command history unavailable ("+response.status+")");
  const data=object(await response.json());
  if(data.ok!==true) throw new Error("Invalid command history response");
  return data;
}

export async function listCommands(deviceId:string,limit=100,signal?:AbortSignal,fetcher:typeof fetch=fetch):Promise<CommandRecord[]> {
  if(!validId(deviceId)||!Number.isInteger(limit)||limit<1||limit>1000) throw new Error("Invalid command history request");
  const data=await request("/api/commands?"+new URLSearchParams({deviceId,limit:String(limit)}),signal,fetcher);
  if(data.deviceId!==deviceId||data.limit!==limit||!Array.isArray(data.commands)||data.count!==data.commands.length||data.commands.length>limit)
    throw new Error("Command history response does not match request");
  const commands=data.commands.map(c=>parseCommand(c,deviceId));
  if(new Set(commands.map(c=>c.commandId)).size!==commands.length) throw new Error("Duplicate command");
  return commands;
}
export async function commandDetails(deviceId:string,commandId:string,signal?:AbortSignal,fetcher:typeof fetch=fetch) {
  if(!validId(deviceId)||!validCommandId(commandId))throw new Error("Invalid command details request");
  const data=await request("/api/commands/"+encodeURIComponent(commandId),signal,fetcher);
  const command=parseCommand(data.command,deviceId);
  if(command.commandId!==commandId||!Array.isArray(data.events))throw new Error("Invalid command details response");
  const events=data.events.map(e=>parseEvent(e,commandId));
  if(events.some((e,i)=>i>0&&e.eventId<=events[i-1].eventId)) throw new Error("Command events out of order");
  return {command,events};
}
export function filterCommands(commands:CommandRecord[],status:string) {
  return status==="all"?commands:commands.filter(c=>c.status===status);
}
export function describeValues(values:ControlValues) {
  return [values.setpoint!==undefined?"Setpoint "+values.setpoint+"°C":null,
    values.calibTemp!==undefined?"Calibration "+values.calibTemp+"°C":null].filter(Boolean).join(" · ");
}

import { useSensorStore } from "./dataStore";
import { canControl, makeCommand, parseResponse } from "./contract";
import type { ControlValues } from "./contract";
import { postRoomRequest } from "./transport";

let inFlight: Promise<void> | null = null;

export function refreshRooms(): Promise<void> {
  if (inFlight) return inFlight;
  if (useSensorStore.getState().submittingId) return Promise.resolve();
  inFlight = (async () => {
    try {
      const result = parseResponse(await postRoomRequest());
      useSensorStore.setState({ rooms: result.rooms, connection: "ready", error: null });
    } catch (error) {
      useSensorStore.setState({ connection: "error", error: error instanceof Error ? error.message : "Connection failed" });
    }
  })().finally(() => { inFlight = null; });
  return inFlight;
}

export async function submitSettings(id: string, values: ControlValues) {
  const initial = useSensorStore.getState();
  const current = initial.rooms.find(room => room.id === id);
  if (!current || !canControl(current, initial.connection === "ready", initial.submittingId !== null)) {
    throw new Error("Device is not available for control");
  }
  const command = makeCommand(id, values);
  useSensorStore.setState({ submittingId: id });
  try {
    // Let an existing poll finish before sending; never race its snapshot against the command.
    if (inFlight) await inFlight;
    const state = useSensorStore.getState();
    const latest = state.rooms.find(room => room.id === id);
    if (!latest || !canControl(latest, state.connection === "ready", false)) throw new Error("Device is not available for control");
    const result = parseResponse(await postRoomRequest(command));
    useSensorStore.setState({ rooms: result.rooms, connection: "ready", error: null });
    return result.commandStatus;
  } catch (error) {
    useSensorStore.setState({ connection: "error", error: error instanceof Error ? error.message : "Command request failed" });
    throw error;
  } finally {
    useSensorStore.setState({ submittingId: null });
  }
}

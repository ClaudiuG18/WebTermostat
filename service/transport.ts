import type { ControlCommand } from "./contract";

export async function postRoomRequest(command?: ControlCommand, fetcher: typeof fetch = fetch) {
  const response = await fetcher("/api/server", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(6000),
    body: JSON.stringify(command ?? {}),
  });
  if (!response.ok) {
    const labels: Record<number, string> = {
      401: "Authentication required", 403: "Access forbidden",
      404: "Device not found", 409: "Device offline or command already pending",
      503: "Backend unavailable",
    };
    throw new Error(labels[response.status] ?? "Server error (" + response.status + ")");
  }
  return response.json();
}

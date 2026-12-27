import { RoomCard } from "../cards/roomCard";
import { useSensorStore } from "../service/dataStore";

export default function Home() {
  const { rooms, connection, error } = useSensorStore();
  return <section className="page narrow">
    <h1>Rooms</h1>
    {connection === "loading" && <p className="muted" role="status">Connecting…</p>}
    {connection === "error" && <p className="warning card" role="alert">{error}. Last reported values may be outdated.</p>}
    {connection === "ready" && rooms.length === 0 && <p className="muted">No devices registered.</p>}
    {rooms.map(room => <RoomCard key={room.id} room={room} connected={connection === "ready"} />)}
  </section>;
}

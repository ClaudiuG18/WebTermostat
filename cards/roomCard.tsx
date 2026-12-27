import { Link } from "react-router-dom";
import { measurement } from "../service/contract";
import type { SensorData } from "../service/contract";

export function RoomCard({ room, connected }: { room: SensorData; connected: boolean }) {
  const online = connected && room.online;
  return <Link to={"/settings/" + encodeURIComponent(room.id)} className="card room-card">
    <div className="between room-heading">
      <h2>{room.id}</h2>
      <span className={online ? "success" : "warning"}>{!connected ? "Stale" : room.online ? "Online" : "Offline"}</span>
    </div>
    <div className="measurements">
      <div><div className="muted">Temperature</div><div className="temperature">{measurement(room.temp, room.sensorValid, "°C")}</div></div>
      <div><div className="muted">Setpoint</div><div className="metric">{room.setpoint}°C</div></div>
      <div><div className="muted">Humidity</div><div className="metric">{measurement(room.hum, room.sensorValid, "%")}</div></div>
    </div>
    <p className="muted room-heating">
      {!online ? "Last report" : room.sensorValid === false ? "Sensor fault" : room.relay === 1 ? "Heating requested" : "Heating off"}
      {room.commandStatus?.status === "pending" || room.commandStatus?.status === "sent" ? " · Command pending" : ""}
    </p>
  </Link>;
}

import { Link, useParams } from "react-router-dom";
import { useState } from "react";
import { canControl, commandLabel, measurement, parsePickerValue } from "../../service/contract";
import type { ControlValues, SensorData } from "../../service/contract";
import { submitSettings } from "../../service/api";
import { useSensorStore } from "../../service/dataStore";

const setpoints = Array.from({ length: 51 }, (_, i) => 5 + i * 0.5);
const calibrations = Array.from({ length: 81 }, (_, i) => -20 + i * 0.5);

function Options({label,value,options,enabled,change}: {
  label:string;value:number;options:number[];enabled:boolean;change:(v:number)=>void;
}) {
  const choices=options.includes(value)?options:[...options,value].sort((a,b)=>a-b);
  return <label className="field">{label}
    <select disabled={!enabled} value={value} onChange={event=>{
      const selected=parsePickerValue(event.target.value,choices);
      if(selected!==null)change(selected);
    }}>
      {choices.map(v=><option key={v} value={v}>{v} °C</option>)}
    </select>
  </label>;
}

function Details({room}:{room:SensorData}) {
  const {connection,submittingId}=useSensorStore();
  const [draft,setDraft]=useState<ControlValues>({});
  const [notice,setNotice]=useState<string|null>(null);
  const enabled=canControl(room,connection==="ready",submittingId!==null);
  const values:ControlValues={};
  if(draft.setpoint!==undefined&&draft.setpoint!==room.setpoint)values.setpoint=draft.setpoint;
  if(draft.calibTemp!==undefined&&draft.calibTemp!==room.calibTemp)values.calibTemp=draft.calibTemp;
  const canSave=enabled&&Object.keys(values).length>0;
  async function save(){
    if(!canSave)return;
    setNotice(null);
    try{
      const status=await submitSettings(room.id,values);
      setDraft({});
      setNotice(status?"Command submitted. See acknowledgement below.":"Legacy command submitted — device acknowledgement unavailable.");
    }catch(error){
      setNotice((error instanceof Error?error.message:"Request failed")+". Check current device state before trying again.");
    }
  }
  const unknown=(v:boolean|null)=>v===null?"Unknown":v?"Yes":"No";
  return <section className="page narrow">
    <h1>{room.id}</h1>
    <p className="muted room-status">{connection!=="ready"?"Stale data":room.online?"Online":"Offline"} · Protocol {room.protocolVersion}</p>
    <nav className="room-links" aria-label="Room information">
      <Link className="nav-button" to={"/history/"+encodeURIComponent(room.id)}>View history →</Link>
      <Link className="nav-button" to={"/commands/"+encodeURIComponent(room.id)}>Command history →</Link>
    </nav>
    <form className="card" onSubmit={e=>{e.preventDefault();void save();}}>
      <div className="temperature">{measurement(room.temp,room.sensorValid,"°C")}</div>
      <p className="muted">Reported setpoint: {room.setpoint}°C · Calibration: {room.calibTemp}°C</p>
      <Options label="New setpoint" options={setpoints} value={draft.setpoint??room.setpoint} enabled={enabled} change={v=>{if(enabled)setDraft(d=>({...d,setpoint:v}));}}/>
      <Options label="New calibration" options={calibrations} value={draft.calibTemp??room.calibTemp} enabled={enabled} change={v=>{if(enabled)setDraft(d=>({...d,calibTemp:v}));}}/>
      <button className="primary full" type="submit" disabled={!canSave}>{submittingId===room.id?"Submitting…":"Apply settings"}</button>
      {notice&&<p className="warning" role="status">{notice}</p>}
    </form>
    <section className="card" aria-live="polite">
      <h2>Remote command</h2>
      <p>{room.protocolVersion===1?"Legacy protocol — no ACK":commandLabel(room.commandStatus)}</p>
      {room.commandStatus?.reason&&<p className="muted">Reason: {room.commandStatus.reason}</p>}
    </section>
    <section className="card">
      <h2>Diagnostics</h2>
      <dl className="details">
        {[
          ["Firmware",room.firmwareVersion??"Unknown"],["Git commit",room.gitCommit??"Unknown"],
          ["Git dirty",unknown(room.gitDirty)],["Sensor",room.sensorStatus??"Unknown"],
          ["Sensor valid",unknown(room.sensorValid)],["Storage",room.storageStatus??"Unknown"],
          ["Settings persisted",unknown(room.settingsPersisted)],["Settings revision",room.settingsRevision??"Unknown"],
          ["Raw temperature",measurement(room.rawTemp,room.sensorValid,"°C")],
          ["Hysteresis",room.hyst===null?"Unknown":room.hyst+"°C"],
          ["Heating command (last report)",room.relay?"ON":"OFF"],
          ["Last update",room.lastUpdate===null?"Unknown":new Date(room.lastUpdate).toLocaleString()],
        ].map(([label,value])=><div key={String(label)}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </section>
  </section>;
}

export default function Settings(){
  const {id}=useParams<{id:string}>();
  const room=useSensorStore(state=>state.rooms.find(r=>r.id===id));
  const connection=useSensorStore(state=>state.connection);
  if(!room)return <section className="page narrow"><p role="status">{connection==="loading"?"Connecting…":connection==="error"?"Unable to load device":"Room not found"}</p></section>;
  return <Details key={room.id} room={room}/>;
}

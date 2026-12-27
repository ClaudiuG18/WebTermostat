import { useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { commandDetails, describeValues, filterCommands, listCommands } from "../../service/commands";
import type { CommandRecord, CommandEvent } from "../../service/commands";
import {commandLabel} from "../../service/contract";

const filters=["all","pending","sent","applied","cancelled","expired","rejected","unconfirmed"];
const fmt=(value:number|null)=>value===null?"—":new Date(value).toLocaleString();
const persistence=(value:boolean|null)=>value===null?"Not reported":value?"Saved":"Not saved";
const statusColor=(status:string)=>status==="applied"?"#6ee7b7":["pending","sent","unconfirmed"].includes(status)?"#fcd34d":"#fca5a5";

function CommandCard({command,selected,toggle}:{command:CommandRecord;selected:boolean;toggle:()=>void}){
  return <button className="command-card" aria-expanded={selected} onClick={toggle}>
    <span className="between">
      <strong>{describeValues(command.values)}</strong>
      <strong style={{color:statusColor(command.status)}}>{commandLabel(command)}</strong>
    </span>
    <span className="muted" style={{display:"block",marginTop:8}}>{fmt(command.createdAt)} · Attempts: {command.attempts}</span>
    {command.reason&&<span className="warning" style={{display:"block"}}>Reason: {command.reason}</span>}
    <span className="event-link">{selected?"Hide details":"View events →"}</span>
  </button>;
}
function Events({deviceId,commandId,refresh}:{deviceId:string;commandId:string;refresh:number}){
  const [state,setState]=useState<{data?:{command:CommandRecord;events:CommandEvent[]};error?:string}>({});
  useEffect(()=>{
    const controller=new AbortController();
    commandDetails(deviceId,commandId,controller.signal).then(data=>{
      if(!controller.signal.aborted)setState({data});
    }).catch(error=>{
      if(!controller.signal.aborted)setState({error:error instanceof Error?error.message:"Unable to load events"});
    });
    return ()=>controller.abort();
  },[deviceId,commandId,refresh]);
  if(state.error)return <p className="warning" role="alert">{state.error}</p>;
  if(!state.data)return <p className="muted" role="status">Loading events…</p>;
  const {command,events}=state.data;
  return <section className="card command-details">
    <h2>Command details</h2>
    <dl className="details">
      {[
        ["ID",command.commandId],["Expected revision",command.expectedRevision],["Sent",fmt(command.sentAt)],
        ["Completed",fmt(command.completedAt)],["Expires",fmt(command.expiresAt)],["Persistence",persistence(command.settingsPersisted)],
      ].map(([label,value])=><div key={String(label)}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <h2 style={{marginTop:20}}>Event timeline</h2>
    {events.length===0&&<p className="muted">No recorded events.</p>}
    {events.map(event=><div className="event" key={event.eventId} style={{color:statusColor(event.status)}}>
      <strong>{event.eventType} · {event.status}</strong>
      <div className="muted" style={{fontSize:13}}>{fmt(event.occurredAt)} · Attempts: {event.attempts}</div>
      {event.reason&&<div className="warning">{event.reason}</div>}
    </div>)}
  </section>;
}
export default function Commands(){
  const {id}=useParams<{id:string}>();
  const [filter,setFilter]=useState("all");
  const [limit,setLimit]=useState(100);
  const [revision,setRevision]=useState(0);
  const [selected,setSelected]=useState<string|null>(null);
  const [state,setState]=useState<{key:string;commands?:CommandRecord[];error?:string}>({key:""});
  const key=id+":"+limit+":"+revision;
  useEffect(()=>{
    if(typeof id!=="string"||!id)return;
    const controller=new AbortController();
    listCommands(id,limit,controller.signal).then(commands=>{
      if(!controller.signal.aborted)setState({key,commands});
    }).catch(error=>{
      if(!controller.signal.aborted)setState({key,error:error instanceof Error?error.message:"Unable to load commands"});
    });
    return ()=>controller.abort();
  },[id,limit,key]);
  const current=state.key===key?state:undefined;
  const commands=current?.commands;
  const visible=commands?filterCommands(commands,filter):[];
  return <section className="page">
    <h1>{id} · Commands</h1>
    <div className="toolbar" aria-label="Command status">
      {filters.map(status=><button key={status} aria-pressed={filter===status} onClick={()=>{setFilter(status);setSelected(null);}}>{status[0].toUpperCase()+status.slice(1)}</button>)}
    </div>
    <div className="toolbar" aria-label="Command count">
      {[50,100,500].map(n=><button key={n} aria-pressed={limit===n} onClick={()=>{setLimit(n);setSelected(null);}}>Last {n}</button>)}
      <button onClick={()=>setRevision(n=>n+1)}>Refresh</button>
    </div>
    {current?.error?<p className="warning" role="alert">{current.error}</p>:!commands?<p className="muted" role="status">Loading commands…</p>:<>
      <p className="muted">{visible.length} of {commands.length} recorded commands · Acknowledged protocol v2</p>
      {visible.length===0&&<p className="subtle">No commands match this selection.</p>}
      {visible.map(command=><div key={command.commandId}>
        <CommandCard command={command} selected={selected===command.commandId} toggle={()=>setSelected(old=>old===command.commandId?null:command.commandId)}/>
        {id&&selected===command.commandId&&<Events key={key+command.commandId} deviceId={id} commandId={command.commandId} refresh={revision}/>}
      </div>)}
    </>}
  </section>;
}

import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { commandDetails, describeValues, filterCommands, listCommands } from "../../service/commands";
import type { CommandRecord, CommandEvent } from "../../service/commands";
import {commandLabel} from "../../service/contract";

const filters=["all","pending","sent","applied","cancelled","expired","rejected","unconfirmed"];
const fmt=(value:number|null)=>value===null?"—":new Date(value).toLocaleString();
const persistence=(value:boolean|null)=>value===null?"Not reported":value?"Saved":"Not saved";
const statusColor=(status:string)=>status==="applied"?"#6ee7b7":["pending","sent","unconfirmed"].includes(status)?"#fcd34d":"#fca5a5";

function CommandCard({command, selected, toggle}: { command:CommandRecord; selected:boolean; toggle:()=>void }) {
  return <Pressable accessibilityRole="button" onPress={toggle} style={{backgroundColor:"#1e293b",padding:16,borderRadius:14,marginBottom:8,borderWidth:1,borderColor:selected?"#2dd4bf":"#334155"}}>
    <View style={{flexDirection:"row",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
      <Text style={{color:"#f8fafc",fontWeight:"600",fontSize:17}}>{describeValues(command.values)}</Text>
      <Text style={{color:statusColor(command.status),fontWeight:"600"}}>{commandLabel(command)}</Text>
    </View>
    <Text style={{color:"#cbd5e1",marginTop:8}}>{fmt(command.createdAt)} · Attempts: {command.attempts}</Text>
    {command.reason && <Text style={{color:"#fcd34d",marginTop:5}}>Reason: {command.reason}</Text>}
    <Text style={{color:"#93c5fd",marginTop:8}}>{selected?"Hide details":"View events →"}</Text>
  </Pressable>;
}
function Events({deviceId,commandId,refresh}: {deviceId:string;commandId:string;refresh:number}) {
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
  if(state.error)return <Text style={{color:"#fcd34d",marginBottom:12}}>{state.error}</Text>;
  if(!state.data)return <Text style={{color:"#cbd5e1",marginBottom:12}}>Loading events…</Text>;
  const {command,events}=state.data;
  return <View style={{backgroundColor:"#152a36",padding:16,borderRadius:12,marginBottom:14}}>
    <Text style={{color:"#f8fafc",fontSize:17,fontWeight:"600",marginBottom:10}}>Command details</Text>
    {[
      ["ID",command.commandId],["Expected revision",command.expectedRevision],["Sent",fmt(command.sentAt)],
      ["Completed",fmt(command.completedAt)],["Expires",fmt(command.expiresAt)],["Persistence",persistence(command.settingsPersisted)],
    ].map(([label,value])=><View key={String(label)} style={{flexDirection:"row",justifyContent:"space-between",gap:10,paddingVertical:5}}>
      <Text style={{color:"#94a3b8",flex:1}}>{label}</Text><Text selectable style={{color:"#f8fafc",flex:2,textAlign:"right"}}>{value}</Text>
    </View>)}
    <Text style={{color:"#f8fafc",fontSize:16,fontWeight:"600",marginTop:16,marginBottom:6}}>Event timeline</Text>
    {events.length===0 && <Text style={{color:"#cbd5e1"}}>No recorded events.</Text>}
    {events.map(event=><View key={event.eventId} style={{borderLeftWidth:2,borderLeftColor:statusColor(event.status),paddingLeft:12,paddingVertical:8,marginBottom:4}}>
      <Text style={{color:statusColor(event.status),fontWeight:"600"}}>{event.eventType} · {event.status}</Text>
      <Text style={{color:"#cbd5e1",fontSize:12}}>{fmt(event.occurredAt)} · Attempts: {event.attempts}</Text>
      {event.reason && <Text style={{color:"#fcd34d"}}>{event.reason}</Text>}
    </View>)}
  </View>;
}

export default function Commands() {
  const {id}=useLocalSearchParams<{id:string}>();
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
  return <ScrollView className="flex-1 bg-slate-950" contentContainerStyle={{padding:18,alignItems:"center"}}>
    <View style={{width:"100%",maxWidth:960}}>
      <Text className="text-3xl font-bold text-white mb-3">{id} · Commands</Text>
      <View style={{flexDirection:"row",flexWrap:"wrap",gap:8,marginBottom:12}}>
        {filters.map(status=><Pressable key={status} accessibilityRole="button" accessibilityState={{selected:filter===status}} onPress={()=>{setFilter(status);setSelected(null);}}
          style={{padding:9,borderRadius:8,backgroundColor:filter===status?"#0f766e":"#334155"}}>
          <Text style={{color:"#fff",textTransform:"capitalize",fontWeight:"600"}}>{status}</Text>
        </Pressable>)}
      </View>
      <View style={{flexDirection:"row",flexWrap:"wrap",gap:8,marginBottom:12}}>
        {[50,100,500].map(n=><Pressable key={n} accessibilityRole="button" accessibilityState={{selected:limit===n}} onPress={()=>{setLimit(n);setSelected(null);}}
          style={{padding:9,borderRadius:8,backgroundColor:limit===n?"#244453":"#334155"}}>
          <Text style={{color:"#fff"}}>Last {n}</Text>
        </Pressable>)}
        <Pressable accessibilityRole="button" onPress={()=>setRevision(n=>n+1)} style={{padding:9,borderRadius:8,backgroundColor:"#334155"}}>
          <Text style={{color:"#fff"}}>Refresh</Text>
        </Pressable>
      </View>
      {current?.error ? <Text style={{color:"#fcd34d"}}>{current.error}</Text> : !commands ? <Text style={{color:"#cbd5e1"}}>Loading commands…</Text> : <>
        <Text style={{color:"#cbd5e1",marginBottom:12}}>{visible.length} of {commands.length} recorded commands · Acknowledged protocol v2</Text>
        {visible.length===0&&<Text style={{color:"#94a3b8"}}>No commands match this selection.</Text>}
        {visible.map(command=><View key={command.commandId}>
          <CommandCard command={command} selected={selected===command.commandId} toggle={()=>setSelected(old=>old===command.commandId?null:command.commandId)}/>
          {selected===command.commandId&&<Events key={key+command.commandId} deviceId={id} commandId={command.commandId} refresh={revision}/>}
        </View>)}
      </>}
    </View>
  </ScrollView>;
}

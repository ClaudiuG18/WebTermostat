import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { historyRange, historyCharts, loadHistory, fitHistoryRange } from "../../service/history";
import type { HistoryResult, Preset } from "../../service/history";
import { HistoryChart } from "../../components/HistoryChart";

const OPTIONS: { value: Preset; label: string }[] = [
  {value:"1h",label:"1 hour"},{value:"6h",label:"6 hours"},{value:"24h",label:"24 hours"},{value:"7d",label:"7 days"},{value:"30d",label:"30 days"},
  {value:"daily30",label:"Daily · 30d"},{value:"daily365",label:"Daily · 1y"},{value:"daily1825",label:"Daily · 5y"},
];

export default function History() {
  const {id} = useLocalSearchParams<{id:string}>();
  const [preset,setPreset] = useState<Preset>("24h");
  const [refresh,setRefresh] = useState(0);
  const [fit,setFit] = useState(false);
  const [state,setState] = useState<{ key:string; data?:HistoryResult; error?:string }>({key:""});
  const key=id+":"+preset+":"+refresh;
  const result = state.key === key ? state.data : undefined;
  const error = state.key === key ? state.error : undefined;
  const charts = useMemo(()=>result?historyCharts(result):[],[result]);
  const viewport = useMemo(()=>result ? (fit ? fitHistoryRange(result) : result.range) : undefined,[result,fit]);
  useEffect(()=>{
    if(typeof id!=="string"||!id) return;
    const controller=new AbortController();
    loadHistory(id,historyRange(preset),controller.signal).then(data=>{
      if(!controller.signal.aborted) setState({key,data});
    }).catch(error=>{
      if(!controller.signal.aborted) setState({key,error: error instanceof Error ? error.message : "History unavailable"});
    });
    return ()=>controller.abort();
  },[id,preset,key]);
  const count=result?(result.range.daily ? result.days.length : result.raw.length):0;
  return <ScrollView className="flex-1 bg-slate-950" contentContainerStyle={{padding:18,alignItems:"center"}}>
    <View style={{width:"100%",maxWidth:960}}>
      <Text className="text-3xl font-bold text-white mb-4">{id} · History</Text>
      <View style={{flexDirection:"row",flexWrap:"wrap",gap:8,marginBottom:14}}>
        {OPTIONS.map(opt=><Pressable key={opt.value} accessibilityRole="button" accessibilityState={{selected:preset===opt.value}}
          onPress={()=>setPreset(opt.value)} style={{backgroundColor:preset===opt.value?"#0f766e":"#334155",padding:10,borderRadius:8}}>
          <Text style={{color:"#ffffff",fontWeight:"600"}}>{opt.label}</Text>
        </Pressable>)}
        <Pressable accessibilityRole="button" accessibilityState={{selected:fit}} onPress={()=>setFit(current=>!current)} style={{backgroundColor:fit?"#0f766e":"#334155",padding:10,borderRadius:8}}>
          <Text style={{color:"#ffffff",fontWeight:"600"}}>{fit?"Fit data: ON":"Fit data"}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={()=>setRefresh(n=>n+1)} style={{backgroundColor:"#334155",padding:10,borderRadius:8}}>
          <Text style={{color:"#ffffff",fontWeight:"600"}}>Refresh</Text>
        </Pressable>
      </View>
      {error ? <Text className="text-amber-200 mb-4">{error}</Text> : !result ? <Text className="text-slate-300">Loading history…</Text> : <>
        <Text className="text-slate-300 mb-4">{count} {result.range.daily?"UTC days":"minute samples"} · {result.range.daily?"Raw and archived daily statistics":"Local times"}{fit?" · Zoomed to recorded data":""}</Text>
        {count===0 ? <Text className="text-slate-300">No recorded history in this period.</Text> :
          charts.map(chart=><HistoryChart key={key+chart.title+fit} chart={chart} range={viewport ?? result.range}/>)}
        {result.range.daily && <Text className="text-slate-400">Daily archive does not retain individual setpoint or heating request samples.</Text>}
      </>}
    </View>
  </ScrollView>;
}

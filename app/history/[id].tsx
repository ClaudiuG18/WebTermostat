import { useParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { historyRange, historyCharts, loadHistory, fitHistoryRange } from "../../service/history";
import type { HistoryResult, Preset } from "../../service/history";
import { HistoryChart } from "../../components/HistoryChart";

const OPTIONS: { value: Preset; label: string }[] = [
  {value:"1h",label:"1 hour"},{value:"6h",label:"6 hours"},{value:"24h",label:"24 hours"},{value:"7d",label:"7 days"},{value:"30d",label:"30 days"},
  {value:"daily30",label:"Daily · 30d"},{value:"daily365",label:"Daily · 1y"},{value:"daily1825",label:"Daily · 5y"},
];

export default function History() {
  const {id} = useParams<{id:string}>();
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
  return <section className="page">
    <h1>{id} · History</h1>
    <div className="toolbar" aria-label="History period">
      {OPTIONS.map(opt=><button key={opt.value} aria-pressed={preset===opt.value} onClick={()=>setPreset(opt.value)}>{opt.label}</button>)}
      <button aria-pressed={fit} onClick={()=>setFit(current=>!current)}>{fit?"Fit data: ON":"Fit data"}</button>
      <button onClick={()=>setRefresh(n=>n+1)}>Refresh</button>
    </div>
    {error ? <p className="warning" role="alert">{error}</p> : !result ? <p className="muted" role="status">Loading history…</p> : <>
      <p className="muted">{count} {result.range.daily?"UTC days":"minute samples"} · {result.range.daily?"Raw and archived daily statistics":"Local times"}{fit?" · Zoomed to recorded data":""}</p>
      {count===0 ? <p className="muted">No recorded history in this period.</p> :
        charts.map(chart=><HistoryChart key={key+chart.title+fit} chart={chart} range={viewport ?? result.range}/>)}
      {result.range.daily && <p className="subtle">Daily archive does not retain individual setpoint or heating request samples.</p>}
    </>}
  </section>;
}

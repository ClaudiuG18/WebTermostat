import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { DAY_MS, lineSegments } from "../service/history";
import type { HistoryChartProps } from "./HistoryChart.types";

const HEIGHT = 230, LEFT = 48, RIGHT = 14, TOP = 16, BOTTOM = 34;
const axisTime = (time: number, daily: boolean, rangeMs: number) => daily ?
  new Intl.DateTimeFormat("en", {month:"short",day:"numeric",year:rangeMs > 366*DAY_MS ? "2-digit":undefined,timeZone:"UTC"}).format(time) :
  new Intl.DateTimeFormat("en", rangeMs <= DAY_MS ? {hour:"2-digit",minute:"2-digit",hourCycle:"h23"} : {month:"short",day:"numeric"}).format(time);

export function HistoryChart({chart,range}: HistoryChartProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const valid = chart.series.some(s => s.points.some(p => p.value !== null));
  useEffect(() => {
    const element = canvas.current;
    if (!element || !valid) return;
    function draw() {
      if (!element) return;
      const width = Math.max(220, element.clientWidth);
      const ratio = window.devicePixelRatio || 1;
      element.width = Math.round(width * ratio);
      element.height = Math.round(HEIGHT * ratio);
      const ctx = element.getContext("2d");
      if (!ctx) return;
      ctx.scale(ratio, ratio);
      const plotWidth = width - LEFT - RIGHT, plotHeight = HEIGHT - TOP - BOTTOM;
      let min = Infinity, max = -Infinity;
      for (const s of chart.series) for (const p of s.points) if (p.value !== null) {
        min = Math.min(min, p.value); max = Math.max(max, p.value);
      }
      if (chart.binary) { min = -0.15; max = 1.15; }
      else if (chart.unit === "%") { min = Math.min(0,min); max = Math.max(100,max); }
      else { const pad = Math.max(0.5,(max-min)*0.08); min -= pad; max += pad; }
      const x = (time: number) => LEFT + (time-range.from)/(range.to-range.from)*plotWidth;
      const y = (value: number) => TOP + (max-value)/(max-min)*plotHeight;
      ctx.fillStyle = "#94a3b8"; ctx.strokeStyle = "#334155"; ctx.font = "11px system-ui";
      ctx.textAlign = "right";
      for (const value of chart.binary ? [0,1] : [0,1,2,3,4].map(i=>min+(max-min)*i/4)) {
        const yy = y(value); ctx.beginPath(); ctx.moveTo(LEFT,yy); ctx.lineTo(width-RIGHT,yy); ctx.stroke();
        ctx.fillText(chart.binary ? (value===1 ? "ON":"OFF") : value.toFixed(1), LEFT-7, yy+4);
      }
      const span = range.to-range.from; const ticks = width < 380 ? 2 : 4;
      for (let i=0;i<=ticks;i++) {
        const time=range.from + span*i/ticks;
        ctx.textAlign = i===0 ? "left": i===ticks ? "right":"center";
        ctx.fillText(axisTime(time,range.daily,span),x(time),HEIGHT-12);
      }
      ctx.save();ctx.beginPath();ctx.rect(LEFT,TOP,plotWidth,plotHeight);ctx.clip();
      for (const s of chart.series) {
        ctx.strokeStyle=s.color;ctx.fillStyle=s.color;ctx.lineWidth=1.6;
        if (s.discrete) {
          for (const p of s.points) if (p.value !== null) {ctx.fillRect(x(p.time)-1,y(p.value)-2,2,4);}
          continue;
        }
        for (const segment of lineSegments(s.points, range.daily ? 1.5*DAY_MS : 150000)) {
          if (segment.length===1) {const p=segment[0];ctx.beginPath();ctx.arc(x(p.time),y(p.value!),3,0,Math.PI*2);ctx.fill();continue;}
          ctx.beginPath();
          segment.forEach((p,i)=> i===0 ? ctx.moveTo(x(p.time),y(p.value!)) : ctx.lineTo(x(p.time),y(p.value!)));
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    return () => observer.disconnect();
  },[chart,range,valid]);

  // Locate the nearest actual sample, not a fabricated interpolated reading.
  const points=chart.series[0]?.points ?? [];
  const nearest = (time:number) => {
    let lo=0, hi=points.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(points[mid].time<time)lo=mid+1;else hi=mid;}
    if(lo===0)return 0;
    if(lo===points.length)return lo-1;
    return time-points[lo-1].time <= points[lo].time-time ? lo-1:lo;
  };
  const time = selected===null ? null : points[selected]?.time;
  return <View style={{backgroundColor:"#1e293b",padding:16,borderRadius:16,marginBottom:16}}>
    <Text style={{color:"#f8fafc",fontSize:20,fontWeight:"600",marginBottom:10}}>{chart.title}{chart.unit ? " ("+chart.unit+")":""}</Text>
    <View style={{flexDirection:"row",flexWrap:"wrap",gap:14}}>
      {chart.series.map(s=><View key={s.label} style={{flexDirection:"row",alignItems:"center",gap:6}}>
        <View style={{width:10,height:10,borderRadius:5,backgroundColor:s.color}}/>
        <Text style={{color:"#cbd5e1",fontSize:12}}>{s.label}</Text>
      </View>)}
    </View>
    {valid ? <>
      <canvas ref={canvas} role="img" aria-label={chart.title+" historical chart"} style={{width:"100%",height:HEIGHT,display:"block",marginTop:8}}
        onPointerMove={event=>{
          const rect=event.currentTarget.getBoundingClientRect();
          if(rect.width<=LEFT+RIGHT || !points.length) return;
          const fraction=Math.max(0,Math.min(1,(event.clientX-rect.left-LEFT)/(rect.width-LEFT-RIGHT)));
          setSelected(nearest(range.from+fraction*(range.to-range.from)));
        }} onPointerLeave={()=>setSelected(null)}/>
      <Text style={{color:"#cbd5e1",fontSize:12,minHeight:34}}>
        {time!=null && selected!==null ? (range.daily ? new Date(time).toISOString().slice(0,10)+" UTC" : new Date(time).toLocaleString())+
          " · "+chart.series.map(s=>{const value=s.points[selected]?.value;return s.label+": "+(value==null?"—":chart.binary?(value===1?"ON":"OFF"):value.toFixed(1)+chart.unit);}).join(" · ")
          : chart.binary ? "Recorded ON/OFF samples; not measured runtime." : "Point at chart to inspect recorded samples."}
      </Text>
    </> : <Text style={{color:"#94a3b8",paddingVertical:28}}>No valid measurements for this period.</Text>}
  </View>;
}

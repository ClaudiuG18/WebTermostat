import {test} from "node:test";
import assert from "node:assert/strict";
import {historyRange,loadHistory,historyCharts,lineSegments,DAY_MS,fitHistoryRange} from "../service/history.ts";

const now=Date.UTC(2026,11,27,12,30);
const range=historyRange("24h",now);
const part=(time,override={})=>({deviceId:"Test1",sampledAt:time,temp:21,hum:60,setpoint:22,relay:1,sensorValid:true,...override});
const response=(url,samples,hasMore=false,nextFrom=null)=> {
  const q = new URL(url,"http://127.0.0.1").searchParams;
  return new Response(JSON.stringify({ok:true,deviceId:q.get("deviceId"),from:Number(q.get("from")),to:Number(q.get("to")),count:samples.length,hasMore,nextFrom,samples}));
};
test("raw presets and UTC daily ranges are bounded",()=>{
  assert.equal(range.to-range.from,DAY_MS);
  assert.equal(historyRange("7d",now).to-historyRange("7d",now).from,7*DAY_MS);
  const daily=historyRange("daily1825",now);
  assert.equal(daily.to%DAY_MS,0); assert.equal(daily.from%DAY_MS,0);
  assert.equal(daily.to-daily.from,1825*DAY_MS);
});
test("raw history follows cursor until all samples arrive",async()=>{
  let count=0; const first=range.from+1;
  const result=await loadHistory("Test1",range,undefined,async(url,options)=>{
    assert.match(url,/^\/api\/history\?/); assert.equal(options.headers,undefined);
    assert.equal(options.method,"GET");
    count++;
    if(count===1)return response(url,[part(first)],true,first+1);
    assert.equal(new URL(url,"http://localhost").searchParams.get("from"),String(first+1));
    return response(url,[part(first+60000)]);
  });
  assert.equal(result.raw.length,2);
});
test("raw history rejects non-progressing cursor, wrong device and malformed measurements",async()=>{
  const time=range.from+1;
  await assert.rejects(loadHistory("Test1",range,undefined,async url=>response(url,[part(time)],true,time)));
  await assert.rejects(loadHistory("Test1",range,undefined,async url=>response(url,[part(time,{deviceId:"Other"})])));
  await assert.rejects(loadHistory("Test1",range,undefined,async url=>response(url,[part(time,{temp:"21"})])));
});
test("raw empty history is returned without fabricated zero values",async()=>{
  const result=await loadHistory("Test1",range,undefined,async url=>response(url,[]));
  assert.deepEqual(result.raw,[]);
  assert.equal(historyCharts(result).length,3);
  assert.deepEqual(historyCharts(result)[0].series[0].points,[]);
});
test("sensor fault measurements are omitted while setpoint and relay remain",async()=>{
  const result=await loadHistory("Test1",range,undefined,async url=>response(url,[part(range.from+1,{temp:99,hum:100,sensorValid:false,relay:0})]));
  const [temp,humidity,relay]=historyCharts(result);
  assert.equal(temp.series[0].points[0].value,null);
  assert.equal(temp.series[1].points[0].value,22);
  assert.equal(humidity.series[0].points[0].value,null);
  assert.equal(relay.series[0].points[0].value,0);
  assert.equal(relay.series[0].discrete,true);
});
test("chart gaps split lines instead of inventing missing samples",()=>{
  const points=[{time:0,value:20},{time:60000,value:21},{time:120000,value:null},{time:180000,value:22},{time:600000,value:23}];
  assert.deepEqual(lineSegments(points,150000).map(s=>s.length),[2,1,1]);
});
test("daily statistics use UTC and min/max/avg without relay history",async()=>{
  const daily=historyRange("daily30",now);
  const result=await loadHistory("Test1",daily,undefined,async url=>{
    assert.match(url,/^\/api\/history\/daily\?/);
    return new Response(JSON.stringify({ok:true,deviceId:"Test1",from:daily.from,to:daily.to,timezone:"UTC",count:1,days:[{
      deviceId:"Test1",dayStart:daily.from,sampleCount:3,tempMin:19,tempAvg:20,tempMax:21,humidityMin:40,humidityAvg:50,humidityMax:60}]}));
  });
  assert.equal(result.days.length,1);
  const charts=historyCharts(result);
  assert.equal(charts.length,2);
  assert.deepEqual(charts[0].series.map(s=>s.points[0].value),[19,20,21]);
});
test("history errors reject rather than report empty data",async()=>{
  await assert.rejects(loadHistory("Test1",range,undefined,async()=>new Response("",{status:401})),/Authentication/);
  await assert.rejects(loadHistory("Test1",range,undefined,async()=>new Response("",{status:503})),/503/);
});

test("short periods select exact one-hour and six-hour ranges",()=>{
  assert.equal(historyRange("1h",now).to-historyRange("1h",now).from,3600000);
  assert.equal(historyRange("6h",now).to-historyRange("6h",now).from,6*3600000);
});
test("fit data zooms to recorded samples without changing query range",async()=>{
  const first=range.to-1800000;
  const result=await loadHistory("Test1",range,undefined,async url=>response(url,[part(first),part(first+120000)]));
  const view=fitHistoryRange(result);
  assert.ok(view.from < first && view.to > first+120000);
  assert.ok(view.to-view.from < range.to-range.from);
  assert.deepEqual(result.range,range);
  assert.equal(result.raw.length,2);
});
test("fit data handles single sample and empty period",async()=>{
  const result=await loadHistory("Test1",range,undefined,async url=>response(url,[part(range.to-1)]));
  assert.ok(fitHistoryRange(result).to>fitHistoryRange(result).from);
  assert.deepEqual(fitHistoryRange({...result,raw:[]}),range);
});

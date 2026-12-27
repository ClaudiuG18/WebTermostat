import {test} from "node:test";
import assert from "node:assert/strict";
import {listCommands,commandDetails,filterCommands,describeValues} from "../service/commands.ts";
const record={commandId:"test-command",deviceId:"Test1",values:{setpoint:25},expectedBootId:"boot-1",expectedRevision:0,
  status:"applied",createdAt:1000,expiresAt:61000,sentAt:2000,completedAt:3000,attempts:1,settingsPersisted:true,reason:null};
const event={eventId:1,commandId:"test-command",eventType:"queued",status:"pending",occurredAt:1000,attempts:0,settingsPersisted:null,reason:null};
const list=(commands=[record])=>new Response(JSON.stringify({ok:true,deviceId:"Test1",limit:100,count:commands.length,commands}));
test("command history preserves values, states and persistence",async()=>{
  const results=await listCommands("Test1",100,undefined,async(url,options)=>{
    assert.equal(url,"/api/commands?deviceId=Test1&limit=100");
    assert.equal(options.method,"GET");assert.equal(options.headers,undefined);
    return list([record,{...record,commandId:"cancelled",status:"cancelled",settingsPersisted:null,reason:"revision_changed"}]);
  });
  assert.equal(results.length,2);
  assert.equal(results[0].settingsPersisted,true);
  assert.equal(filterCommands(results,"cancelled")[0].reason,"revision_changed");
  assert.equal(describeValues({setpoint:25,calibTemp:-5}),"Setpoint 25°C · Calibration -5°C");
});
test("command history rejects wrong device, invalid persistence and duplicate IDs",async()=>{
  for(const rows of [[{...record,deviceId:"Other"}],[{...record,settingsPersisted:1}],[record,record]]) {
    await assert.rejects(listCommands("Test1",100,undefined,async()=>list(rows)));
  }
});
test("command details preserve ordered events including lack of persistence",async()=>{
  const result=await commandDetails("Test1","test-command",undefined,async(url)=>{
    assert.equal(url,"/api/commands/test-command");
    return new Response(JSON.stringify({ok:true,command:{...record,settingsPersisted:false},events:[event,{...event,eventId:2,eventType:"acknowledged",status:"applied",settingsPersisted:false}]}));
  });
  assert.equal(result.command.settingsPersisted,false);
  assert.deepEqual(result.events.map(e=>e.eventType),["queued","acknowledged"]);
});
test("command details rejects mismatched IDs, bad event order and arbitrary paths",async()=>{
  const send=(events,command=record)=>async()=>new Response(JSON.stringify({ok:true,command,events}));
  await assert.rejects(commandDetails("Test1","test-command",undefined,send([{...event,commandId:"other"}])));
  await assert.rejects(commandDetails("Test1","test-command",undefined,send([event,event])));
  await assert.rejects(commandDetails("Test1","test-command",undefined,send([], {...record,commandId:"other"})));
  await assert.rejects(commandDetails("Test1","../esp",undefined,async()=>{throw new Error("must not fetch");}),/Invalid command/);
});
test("empty or failed list is distinguished",async()=>{
  assert.deepEqual(await listCommands("Test1",100,undefined,async()=>list([])),[]);
  await assert.rejects(listCommands("Test1",100,undefined,async()=>new Response("",{status:503})),/503/);
});

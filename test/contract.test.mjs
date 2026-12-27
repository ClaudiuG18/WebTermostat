import { test } from "node:test";
import assert from "node:assert/strict";
import { parseResponse, makeCommand, canControl, measurement, commandLabel, parsePickerValue } from "../service/contract.ts";
import { postRoomRequest } from "../service/transport.ts";
const telemetry = { id:"Test1", temp:17.3, rawTemp:22.3, hum:66, setpoint:19, calibTemp:-5,
  hyst:0.5, relay:1, online:true, protocolVersion:2, sensorValid:true, settingsPersisted:true,
  gitDirty:false, settingsRevision:3, commandStatus:null };
const status = {commandId:"test",status:"pending",values:{setpoint:20},settingsPersisted:null,reason:null};

test("parses current telemetry without changing reported setpoint", () => {
  const result = parseResponse({rooms:[{...telemetry,commandStatus:status}], commandStatus:status});
  assert.equal(result.rooms[0].setpoint,19);
  assert.equal(result.rooms[0].commandStatus.values.setpoint,20);
  assert.equal(result.rooms[0].gitDirty,false);
});
test("sensor fault and missing values do not become zero", () => {
  const r = parseResponse({rooms:[{...telemetry,temp:null,hum:null,sensorValid:false}]}).rooms[0];
  assert.equal(r.temp,null); assert.equal(measurement(r.temp,r.sensorValid,"°C"),"—");
  assert.equal(measurement(22,false,"°C"),"—");
});
test("legacy missing online flag is fail-closed", () => {
  const r = parseResponse({rooms:[{...telemetry,online:undefined,protocolVersion:undefined}]}).rooms[0];
  assert.equal(r.protocolVersion,1); assert.equal(canControl(r,true,false),false);
});
test("rejects malformed or duplicate room snapshots", () => {
  for (const data of [{}, {rooms:[{...telemetry,setpoint:null}]}, {rooms:[telemetry,telemetry]}]) {
    assert.throws(() => parseResponse(data));
  }
});
test("command sends only supported changed fields", () => {
  assert.deepEqual(makeCommand("Test1",{setpoint:5,extra:99}), {id:"Test1",cmd:{setpoint:5}});
  assert.deepEqual(makeCommand("Test1",{calibTemp:20}), {id:"Test1",cmd:{calibTemp:20}});
});
test("rejects invalid and empty commands", () => {
  for (const values of [{},{setpoint:31},{setpoint:NaN},{calibTemp:-21},{setpoint:"20"},{setpoint:20,calibTemp:21}]) {
    assert.throws(() => makeCommand("Test1",values));
  }
});
test("blocks control during stale, offline, submitting and active command states", () => {
  const r = parseResponse({rooms:[telemetry]}).rooms[0];
  assert.equal(canControl(r,true,false),true);
  assert.equal(canControl(r,false,false),false);
  assert.equal(canControl({...r,online:false},true,false),false);
  assert.equal(canControl(r,true,true),false);
  for (const cmd of ["pending","sent"]) assert.equal(canControl({...r,commandStatus:{...status,status:cmd}},true,false),false);
});
test("distinguishes acknowledgement from persistence and uncertainty", () => {
  assert.equal(commandLabel({...status,status:"applied",settingsPersisted:true}),"Applied and saved");
  assert.equal(commandLabel({...status,status:"applied",settingsPersisted:false}),"Applied — not saved");
  assert.match(commandLabel({...status,status:"unconfirmed"}),/Unconfirmed/);
});
test("browser posts to same origin without a bearer token", async () => {
  const cmd = makeCommand("Test1",{setpoint:19});
  await postRoomRequest(cmd, async (url,options) => {
    assert.equal(url,"/api/server"); assert.equal(options.credentials,"same-origin");
    assert.equal(options.headers.Authorization,undefined); assert.deepEqual(JSON.parse(options.body),cmd);
    return new Response(JSON.stringify({rooms:[]}));
  });
});
test("browser rejects unauthenticated and conflicting responses", async () => {
  for (const code of [401,409,503]) await assert.rejects(postRoomRequest(undefined,async () => new Response("",{status:code})));
});

test("web picker string setpoint becomes a numeric command", () => {
  const value = parsePickerValue("25", [19, 25, 25.5]);
  assert.equal(value, 25);
  assert.deepEqual(makeCommand("Test1", {setpoint: value}), {id:"Test1",cmd:{setpoint:25}});
});
test("web picker supports decimal and negative calibration values", () => {
  assert.equal(parsePickerValue("-5.5", [-5.5,-5,0]), -5.5);
  assert.equal(parsePickerValue(19.5, [19,19.5]), 19.5);
  assert.deepEqual(makeCommand("Test1",{calibTemp:parsePickerValue("-5",[-5,0])}),{id:"Test1",cmd:{calibTemp:-5}});
});
test("picker rejects empty, malformed and unsupported values", () => {
  for (const input of ["", " ", null, undefined, "0x19", "25°C", "31", NaN, Infinity, true]) {
    assert.equal(parsePickerValue(input, [0,19,25]), null);
  }
  assert.throws(() => makeCommand("Test1",{setpoint:"25"}));
});

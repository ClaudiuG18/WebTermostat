import { Picker } from "@react-native-picker/picker";
import { Link, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { canControl, commandLabel, measurement, parsePickerValue } from "../../service/contract";
import type { ControlValues, SensorData } from "../../service/contract";
import { submitSettings } from "../../service/api";
import { useSensorStore } from "../../service/dataStore";

const setpoints = Array.from({ length: 51 }, (_, i) => 5 + i * 0.5);
const calibrations = Array.from({ length: 81 }, (_, i) => -20 + i * 0.5);

function Options({ label, value, options, enabled, change }: {
  label: string; value: number; options: number[]; enabled: boolean; change: (v: number) => void;
}) {
  const choices = options.includes(value) ? options : [...options, value].sort((a,b) => a-b);
  return <View className="mb-4">
    <Text className="text-slate-300 mb-2">{label}</Text>
    <View className="bg-white rounded-lg overflow-hidden">
      <Picker enabled={enabled} selectedValue={value} onValueChange={input => {
        const selected = parsePickerValue(input, choices);
        if (selected !== null) change(selected);
      }} style={{color:"#172d3a", minHeight: 44, width: "100%"}}>
        {choices.map(v => <Picker.Item key={v} label={String(v) + " °C"} value={v} />)}
      </Picker>
    </View>
  </View>;
}

function Details({ room }: { room: SensorData }) {
  const { connection, submittingId } = useSensorStore();
  const [draft, setDraft] = useState<ControlValues>({});
  const [notice, setNotice] = useState<string | null>(null);
  const enabled = canControl(room, connection === "ready", submittingId !== null);
  const values: ControlValues = {};
  if (draft.setpoint !== undefined && draft.setpoint !== room.setpoint) values.setpoint = draft.setpoint;
  if (draft.calibTemp !== undefined && draft.calibTemp !== room.calibTemp) values.calibTemp = draft.calibTemp;
  const canSave = enabled && Object.keys(values).length > 0;
  async function save() {
    setNotice(null);
    try {
      const status = await submitSettings(room.id, values);
      setDraft({});
      setNotice(status ? "Command submitted. See acknowledgement below." :
        "Legacy command submitted — device acknowledgement unavailable.");
    } catch (error) {
      setNotice((error instanceof Error ? error.message : "Request failed") + ". Check current device state before trying again.");
    }
  }
  const unknown = (v: boolean | null) => v === null ? "Unknown" : v ? "Yes" : "No";
  return (
    <ScrollView className="flex-1 bg-slate-950" contentContainerStyle={{ padding: 18, alignItems: "center" }}>
      <View className="w-full" style={{ maxWidth: 720 }}>
        <Text className="text-3xl text-white font-bold mb-2">{room.id}</Text>
        <Text className="text-slate-300 mb-4">{connection !== "ready" ? "Stale data" : room.online ? "Online" : "Offline"} · Protocol {room.protocolVersion}</Text>
        <Link href={{pathname:"/history/[id]",params:{id:room.id}}} asChild>
          <Pressable accessibilityRole="link" style={{backgroundColor:"#244453",padding:12,borderRadius:10,marginBottom:14,alignItems:"center"}}>
            <Text style={{color:"#fff",fontWeight:"600"}}>View history →</Text>
          </Pressable>
        </Link>
        <Link href={{pathname:"/commands/[id]",params:{id:room.id}}} asChild>
          <Pressable accessibilityRole="link" style={{backgroundColor:"#244453",padding:12,borderRadius:10,marginBottom:14,alignItems:"center"}}>
            <Text style={{color:"#fff",fontWeight:"600"}}>Command history →</Text>
          </Pressable>
        </Link>
        <View className="bg-slate-800 rounded-2xl p-5 mb-4">
          <Text className="text-white text-2xl font-semibold mb-2">{measurement(room.temp, room.sensorValid, "°C")}</Text>
          <Text className="text-slate-300 mb-4">Reported setpoint: {room.setpoint}°C · Calibration: {room.calibTemp}°C</Text>
          <Options label="New setpoint" options={setpoints} value={draft.setpoint ?? room.setpoint} enabled={enabled}
            change={v => { if (enabled) setDraft(d => ({...d, setpoint: v})); }} />
          <Options label="New calibration" options={calibrations} value={draft.calibTemp ?? room.calibTemp} enabled={enabled}
            change={v => { if (enabled) setDraft(d => ({...d, calibTemp: v})); }} />
          <Pressable accessibilityRole="button" disabled={!canSave} onPress={save}
            style={{ backgroundColor: canSave ? "#0f766e" : "#475569", borderRadius: 10, padding: 14, alignItems: "center" }}>
            <Text className="text-white text-center font-semibold">{submittingId === room.id ? "Submitting…" : "Apply settings"}</Text>
          </Pressable>
          {notice && <Text className="text-amber-200 mt-3">{notice}</Text>}
        </View>
        <View className="bg-slate-800 rounded-2xl p-5 mb-4">
          <Text className="text-xl text-white font-semibold mb-2">Remote command</Text>
          <Text className="text-white">{room.protocolVersion === 1 ? "Legacy protocol — no ACK" : commandLabel(room.commandStatus)}</Text>
          {room.commandStatus?.reason && <Text className="text-slate-300 mt-2">Reason: {room.commandStatus.reason}</Text>}
        </View>
        <View className="bg-slate-800 rounded-2xl p-5 mb-4">
          <Text className="text-xl text-white font-semibold mb-3">Diagnostics</Text>
          {[
            ["Firmware", room.firmwareVersion ?? "Unknown"],
            ["Git commit", room.gitCommit ?? "Unknown"],
            ["Git dirty", unknown(room.gitDirty)],
            ["Sensor", room.sensorStatus ?? "Unknown"],
            ["Sensor valid", unknown(room.sensorValid)],
            ["Storage", room.storageStatus ?? "Unknown"],
            ["Settings persisted", unknown(room.settingsPersisted)],
            ["Settings revision", room.settingsRevision ?? "Unknown"],
            ["Raw temperature", measurement(room.rawTemp, room.sensorValid, "°C")],
            ["Hysteresis", room.hyst === null ? "Unknown" : room.hyst + "°C"],
            ["Heating command (last report)", room.relay ? "ON" : "OFF"],
            ["Last update", room.lastUpdate === null ? "Unknown" : new Date(room.lastUpdate).toLocaleString()],
          ].map(([label, value]) => <View key={String(label)} className="flex-row justify-between py-2 border-b border-slate-700">
            <Text className="text-slate-300 flex-1">{label}</Text>
            <Text className="text-white flex-1 text-right">{value}</Text>
          </View>)}
        </View>
      </View>
    </ScrollView>
  );
}

export default function Settings() {
  const { id } = useLocalSearchParams<{id: string}>();
  const room = useSensorStore(state => state.rooms.find(r => r.id === id));
  const connection = useSensorStore(state => state.connection);
  if (!room) return <View className="flex-1 bg-slate-950 p-5"><Text className="text-white">{connection === "loading" ? "Connecting…" : connection === "error" ? "Unable to load device" : "Room not found"}</Text></View>;
  return <Details key={room.id} room={room} />;
}



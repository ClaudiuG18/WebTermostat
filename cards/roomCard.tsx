import { Link } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { measurement } from "../service/contract";
import type { SensorData } from "../service/contract";

export function RoomCard({ room, connected }: { room: SensorData; connected: boolean }) {
  const online = connected && room.online;
  return (
    <Link href={{ pathname: "/settings/[id]", params: { id: room.id } }} asChild>
      <Pressable accessibilityRole="button" className="bg-slate-800 rounded-2xl p-5 mb-4 border border-slate-700">
        <View className="flex-row justify-between items-center mb-5">
          <Text className="text-2xl font-bold text-white">{room.id}</Text>
          <Text className={online ? "text-emerald-300" : "text-amber-300"}>
            {!connected ? "Stale" : room.online ? "Online" : "Offline"}
          </Text>
        </View>
        <View className="flex-row justify-between">
          <View>
            <Text className="text-slate-400 text-sm">Temperature</Text>
            <Text className="text-3xl text-white font-semibold">{measurement(room.temp, room.sensorValid, "°C")}</Text>
          </View>
          <View>
            <Text className="text-slate-400 text-sm">Setpoint</Text>
            <Text className="text-xl text-white">{room.setpoint}°C</Text>
          </View>
          <View>
            <Text className="text-slate-400 text-sm">Humidity</Text>
            <Text className="text-xl text-white">{measurement(room.hum, room.sensorValid, "%")}</Text>
          </View>
        </View>
        <Text className="text-slate-300 mt-4">
          {!online ? "Last report" : room.sensorValid === false ? "Sensor fault" : room.relay === 1 ? "Heating requested" : "Heating off"}
          {room.commandStatus?.status === "pending" || room.commandStatus?.status === "sent" ? " · Command pending" : ""}
        </Text>
      </Pressable>
    </Link>
  );
}

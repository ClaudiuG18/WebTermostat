import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { RoomCard } from "../cards/roomCard";
import { useSensorStore } from "../service/dataStore";

export default function Home() {
  const { rooms, connection, error } = useSensorStore();
  return (
    <SafeAreaView className="flex-1 bg-slate-950">
      <ScrollView contentContainerStyle={{ padding: 18, alignItems: "center" }}>
        <View className="w-full" style={{ maxWidth: 720 }}>
          <Text className="text-3xl font-bold text-white mb-3">Rooms</Text>
          {connection === "loading" && <Text className="text-slate-300">Connecting…</Text>}
          {connection === "error" && (
            <Text className="text-amber-200 bg-slate-800 p-3 rounded-lg mb-4">
              {error}. Last reported values may be outdated.
            </Text>
          )}
          {connection === "ready" && rooms.length === 0 && (
            <Text className="text-slate-300">No devices registered.</Text>
          )}
          {rooms.map(room => <RoomCard key={room.id} room={room} connected={connection === "ready"} />)}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

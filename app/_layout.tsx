import { Link, Stack } from "expo-router";
import { Pressable, Text } from "react-native";
import { useEffect } from "react";
import { refreshRooms } from "../service/api";
import "../global.css";

const roomNavigation = {
  headerBackVisible: false,
  headerLeft: () => (
    <Link href="/" replace asChild>
      <Pressable accessibilityRole="link" accessibilityLabel="Back to rooms"
        style={{backgroundColor:"#244453",paddingHorizontal:12,paddingVertical:8,borderRadius:8,marginRight:12}}>
        <Text style={{color:"#ffffff",fontWeight:"600",fontSize:16}}>← Rooms</Text>
      </Pressable>
    </Link>
  ),
};

export default function StackRoute() {
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      await refreshRooms();
      if (!stopped) timer = setTimeout(poll, 2000);
    }
    void poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, []);
  return (
    <Stack screenOptions={{
      headerStyle: { backgroundColor: "#172d3a" },
      headerTintColor: "#ffffff",
      headerTitleStyle: { fontWeight: "bold", fontSize: 22 },
    }}>
      <Stack.Screen name="index" options={{ title: "Thermostats" }} />
      <Stack.Screen name="settings/[id]" options={{ title: "Room settings", ...roomNavigation }} />
      <Stack.Screen name="history/[id]" options={{ title: "History", ...roomNavigation }} />
      <Stack.Screen name="commands/[id]" options={{ title: "Commands", ...roomNavigation }} />
    </Stack>
  );
}



import { Stack } from "expo-router";
import { useEffect } from "react";
import { refreshRooms } from "../service/api";
import "../global.css";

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
      <Stack.Screen name="settings/[id]" options={{ title: "Room settings" }} />
    </Stack>
  );
}

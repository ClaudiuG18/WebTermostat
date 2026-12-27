import { create } from "zustand";
import type { SensorData } from "./contract";
export type { SensorData } from "./contract";

type Store = {
  rooms: SensorData[];
  connection: "loading" | "ready" | "error";
  error: string | null;
  submittingId: string | null;
};

export const useSensorStore = create<Store>(() => ({
  rooms: [],
  connection: "loading",
  error: null,
  submittingId: null,
}));

import { Text } from "react-native";
import type { HistoryChartProps } from "./HistoryChart.types";

// This repository's history chart is a web canvas. The separate MAUI app is unaffected.
export function HistoryChart({ chart }: HistoryChartProps) {
  return <Text>{chart.title}: Open the web application to view this chart.</Text>;
}

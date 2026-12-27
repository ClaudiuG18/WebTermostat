export const DAY_MS = 86_400_000;
const PAGE_LIMIT = 5000;
const MAX_PAGES = 10;
export type Preset = "1h" | "6h" | "24h" | "7d" | "30d" | "daily30" | "daily365" | "daily1825";
export type HistoryRange = { from: number; to: number; daily: boolean };
export type Sample = {
  sampledAt: number; temp: number | null; hum: number | null;
  setpoint: number; relay: 0 | 1; sensorValid: boolean | null;
};
export type DailySample = {
  dayStart: number; sampleCount: number;
  tempMin: number | null; tempMax: number | null; tempAvg: number | null;
  humidityMin: number | null; humidityMax: number | null; humidityAvg: number | null;
};
export type HistoryResult = { range: HistoryRange; raw: Sample[]; days: DailySample[] };
export type Point = { time: number; value: number | null };
export type Series = { label: string; color: string; points: Point[]; discrete?: boolean };
export type ChartSpec = { title: string; unit: string; series: Series[]; binary?: boolean };

export function historyRange(preset: Preset, now = Date.now()): HistoryRange {
  const count = { "1h": 1 / 24, "6h": 1 / 4, "24h": 1, "7d": 7, "30d": 30, daily30: 30, daily365: 365, daily1825: 1825 }[preset];
  if (!count || !Number.isSafeInteger(now) || now < count * DAY_MS) throw new Error("Invalid history range");
  const daily = preset.startsWith("daily");
  const to = daily ? Math.floor(now / DAY_MS) * DAY_MS + DAY_MS : now;
  return { from: to - count * DAY_MS, to, daily };
}

// Only the visual viewport changes. The queried period and stored samples stay intact.
export function fitHistoryRange(result: HistoryResult): HistoryRange {
  const { range, raw, days } = result;
  const times = range.daily ? days.map(d => d.dayStart) : raw.map(s => s.sampledAt);
  if (!times.length) return range;
  const first = times[0], last = times[times.length - 1];
  if (range.daily) {
    return { ...range, from: first, to: Math.min(range.to, last + DAY_MS) };
  }
  const pad = Math.max(60_000, Math.round((last - first) * 0.03));
  return { ...range, from: Math.max(range.from, first - pad), to: Math.min(range.to, last + pad) };
}

function obj(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid history response");
  return value as Record<string, unknown>;
}
function number(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Invalid history measurement");
  return value;
}
function nullable(value: unknown): number | null {
  return value === null ? null : number(value);
}
function timestamp(value: unknown, from: number, to: number): number {
  const time = number(value);
  if (!Number.isSafeInteger(time) || time < from || time >= to) throw new Error("Invalid history timestamp");
  return time;
}
function verifyResponse(data: unknown, id: string, from: number, to: number) {
  const response = obj(data);
  if (response.ok !== true || response.deviceId !== id || response.from !== from || response.to !== to) {
    throw new Error("History response does not match request");
  }
  return response;
}
function parseSample(value: unknown, id: string, from: number, to: number): Sample {
  const d = obj(value);
  if (d.deviceId !== id || (d.relay !== 0 && d.relay !== 1) ||
      (d.sensorValid !== null && typeof d.sensorValid !== "boolean")) throw new Error("Invalid history sample");
  return {
    sampledAt: timestamp(d.sampledAt, from, to), temp: nullable(d.temp), hum: nullable(d.hum),
    setpoint: number(d.setpoint), relay: d.relay, sensorValid: d.sensorValid,
  };
}
function parseDay(value: unknown, id: string, from: number, to: number): DailySample {
  const d = obj(value);
  const dayStart = timestamp(d.dayStart, from, to);
  const sampleCount = number(d.sampleCount);
  if (d.deviceId !== id || dayStart % DAY_MS || !Number.isSafeInteger(sampleCount) || sampleCount < 1) throw new Error("Invalid daily sample");
  return { dayStart, sampleCount, tempMin: nullable(d.tempMin), tempMax: nullable(d.tempMax), tempAvg: nullable(d.tempAvg),
    humidityMin: nullable(d.humidityMin), humidityMax: nullable(d.humidityMax), humidityAvg: nullable(d.humidityAvg) };
}
function ordered(times: number[]) {
  for (let i=1;i<times.length;i++) if (times[i] <= times[i-1]) throw new Error("History timestamps out of order");
}

export async function loadHistory(id: string, range: HistoryRange, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<HistoryResult> {
  if (!id.trim() || id.length > 64 || !Number.isSafeInteger(range.from) || !Number.isSafeInteger(range.to) ||
      range.from < 0 || range.to <= range.from ||
      (range.daily ? range.from % DAY_MS !== 0 || range.to % DAY_MS !== 0 || range.to-range.from > 3660*DAY_MS :
        range.to-range.from > 31*DAY_MS)) throw new Error("Invalid history request");

  async function get(from: number) {
    const query = new URLSearchParams({ deviceId: id, from: String(from), to: String(range.to) });
    if (!range.daily) query.set("limit", String(PAGE_LIMIT));
    const timeout = AbortSignal.timeout(10000);
    const response = await fetcher("/api/history" + (range.daily ? "/daily" : "") + "?" + query, {
      method: "GET", credentials: "same-origin", cache: "no-store", redirect: "error",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (!response.ok) throw new Error(response.status === 401 ? "Authentication required" : "History unavailable (" + response.status + ")");
    return verifyResponse(await response.json(), id, from, range.to);
  }
  if (range.daily) {
    const answer = await get(range.from);
    if (answer.timezone !== "UTC" || !Array.isArray(answer.days) || answer.count !== answer.days.length) throw new Error("Invalid daily history");
    const days = answer.days.map(d => parseDay(d, id, range.from, range.to));
    ordered(days.map(d => d.dayStart));
    return {range, raw: [], days};
  }
  let from = range.from;
  const raw: Sample[] = [];
  for (let i=0;i<MAX_PAGES;i++) {
    const answer = await get(from);
    if (!Array.isArray(answer.samples) || answer.samples.length > PAGE_LIMIT ||
        answer.count !== answer.samples.length || typeof answer.hasMore !== "boolean") {
      throw new Error("Invalid history page");
    }
    const page = answer.samples.map(d => parseSample(d, id, from, range.to));
    ordered(page.map(d => d.sampledAt));
    raw.push(...page);
    if (!answer.hasMore) {
      if (answer.nextFrom !== null) throw new Error("Invalid final history cursor");
      return { range, raw, days: [] };
    }
    const next = answer.nextFrom;
    if (!page.length || typeof next !== "number" || !Number.isSafeInteger(next) ||
        next !== page[page.length-1].sampledAt + 1 || next <= from || next >= range.to) throw new Error("Invalid history cursor");
    from = next;
  }
  throw new Error("History exceeds page limit");
}

export function historyCharts(result: HistoryResult): ChartSpec[] {
  const rawSeries = (label: string, color: string, value: (s: Sample) => number | null, discrete = false): Series => ({
    label, color, discrete, points: result.raw.map(s => ({time:s.sampledAt,value:value(s)})),
  });
  const dailySeries = (label: string, color: string, value: (s: DailySample) => number | null): Series => ({
    label,color,points:result.days.map(s => ({time:s.dayStart,value:value(s)})),
  });
  if (result.range.daily) return [
    {title:"Daily temperature",unit:"°C",series:[
      dailySeries("Minimum","#60a5fa",s=>s.tempMin),dailySeries("Average","#2dd4bf",s=>s.tempAvg),dailySeries("Maximum","#fb923c",s=>s.tempMax)]},
    {title:"Daily humidity",unit:"%",series:[
      dailySeries("Minimum","#60a5fa",s=>s.humidityMin),dailySeries("Average","#2dd4bf",s=>s.humidityAvg),dailySeries("Maximum","#fb923c",s=>s.humidityMax)]},
  ];
  return [
    {title:"Temperature",unit:"°C",series:[
      rawSeries("Measured","#2dd4bf",s=>s.sensorValid === false ? null : s.temp),
      rawSeries("Setpoint","#fb923c",s=>s.setpoint)]},
    {title:"Humidity",unit:"%",series:[rawSeries("Measured","#60a5fa",s=>s.sensorValid === false ? null : s.hum)]},
    {title:"Heating request",unit:"",binary:true,series:[rawSeries("Sampled command","#fbbf24",s=>s.relay,true)]},
  ];
}

export function lineSegments(points: Point[], maxGapMs: number): Point[][] {
  const segments: Point[][] = [];
  let active: Point[] = [];
  for (const point of points) {
    if (point.value === null) {
      if (active.length) segments.push(active);
      active = [];
      continue;
    }
    if (active.length && point.time - active[active.length-1].time > maxGapMs) {
      segments.push(active);
      active = [];
    }
    active.push(point);
  }
  if (active.length) segments.push(active);
  return segments;
}

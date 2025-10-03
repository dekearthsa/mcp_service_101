import { getCache, setCache, logToolCall } from "./db.js";
import { resolveCityCoord, fetchDailyForecast, weatherCodeToText } from "./weather.js";

export const tools = [
    {
        type: "function",
        name: "GetWeather",
        description: "Get daily forecast for a city and date (local).",
        parameters: {
            type: "object",
            properties: {
                city: { type: "string", minLength: 2 },
                date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" }, // YYYY-MM-DD
                request_id: { type: "string" }
            },
            required: ["city", "date"],
            additionalProperties: false
        }
    },
    {
        type: "function",
        name: "ForecastSummary",
        description: "Get N-day summary (1..7) for a city starting today.",
        parameters: {
            type: "object",
            properties: {
                city: { type: "string", minLength: 2 },
                days: { type: "integer", minimum: 1, maximum: 7 },
                request_id: { type: "string" }
            },
            required: ["city", "days"],
            additionalProperties: false
        }
    }
];
// ========== Tool Handlers (รันจริงฝั่ง MCP) ==========
export async function handleGetWeather(args) {
    const { city, date } = args;
    // cache lookup
    const cached = getCache(city, date);
    if (cached) return { source: "cache", ...cached };

    const { lat, lon } = resolveCityCoord(city);
    const t0 = Date.now();
    const d = await fetchDailyForecast(lat, lon, date);
    const latency = Date.now() - t0;

    const payload = {
        city,
        date,
        temp_min_c: d.tmin,
        temp_max_c: d.tmax,
        precip_prob: d.pop,
        condition: weatherCodeToText(d.wcode)
    };

    setCache(city, date, payload, 7200);
    logToolCall("GetWeather", args, payload, latency, args.request_id);
    return { source: "api", ...payload };
}

export async function handleForecastSummary(args) {
    const { city, days } = args;
    const { lat, lon } = resolveCityCoord(city);

    // ดึง 7 วันแล้วตัดเอา days
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", String(lat));
    url.searchParams.set("longitude", String(lon));
    url.searchParams.set("daily", "temperature_2m_max,temperature_2m_min,precipitation_probability_mean,weathercode");
    url.searchParams.set("timezone", "auto");

    const t0 = Date.now();
    const resp = await fetch(url.toString());
    const latency = Date.now() - t0;
    if (!resp.ok) throw new Error(`Open-Meteo error: ${resp.status}`);
    const data = await resp.json();

    const out = data.daily.time.slice(0, days).map((dt, i) => ({
        date: dt,
        temp_min_c: data.daily.temperature_2m_min[i],
        temp_max_c: data.daily.temperature_2m_max[i],
        precip_prob: data.daily.precipitation_probability_mean[i],
        condition: weatherCodeToText(data.daily.weathercode[i])
    }));

    logToolCall("ForecastSummary", args, out, latency, args.request_id);
    return { city, days, list: out };
}

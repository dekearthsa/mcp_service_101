import fetch from "node-fetch";
 
const CITY_COORDS = {
    "bangkok": { lat: 13.7563, lon: 100.5018 },
    "chiang mai": { lat: 18.7883, lon: 98.9853 },
    "chon buri": { lat: 13.3611, lon: 100.9847 },
    "phuket": { lat: 7.9519, lon: 98.3381 }
};

export function resolveCityCoord(city) {
    const key = city.trim().toLowerCase();
    if (CITY_COORDS[key]) return CITY_COORDS[key];
 
    return CITY_COORDS["bangkok"];
}

 
export async function fetchDailyForecast(lat, lon, localDate) {
 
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

 
    const i = data.daily.time.findIndex((d) => d === localDate);
    if (i === -1) throw new Error(`No forecast for date ${localDate}`);
    return {
        latencyMs: latency,
        date: localDate,
        tmin: data.daily.temperature_2m_min[i],
        tmax: data.daily.temperature_2m_max[i],
        pop: data.daily.precipitation_probability_mean[i],
        wcode: data.daily.weathercode[i]
    };
}
 
export function weatherCodeToText(code) {
    if ([0].includes(code)) return "Clear";
    if ([1, 2, 3].includes(code)) return "Cloudy";
    if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Rain";
    if ([71, 73, 75, 77, 85, 86].includes(code)) return "Snow";
    if ([95, 96, 99].includes(code)) return "Thunderstorm";
    return "Unknown";
}

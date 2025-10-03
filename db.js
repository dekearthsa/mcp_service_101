import Database from "better-sqlite3";
const db = new Database("weather.sqlite");

db.exec(`
CREATE TABLE IF NOT EXISTS weather_cache (
  id INTEGER PRIMARY KEY,
  city TEXT NOT NULL,
  date TEXT NOT NULL,               -- YYYY-MM-DD (local user TZ)
  payload_json TEXT NOT NULL,
  fetched_at INTEGER NOT NULL,      -- epoch seconds
  ttl_sec INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_weather_cache_city_date
  ON weather_cache(city, date);

CREATE TABLE IF NOT EXISTS tool_calls (
  id INTEGER PRIMARY KEY,
  tool_name TEXT,
  args_json TEXT,
  result_json TEXT,
  latency_ms INTEGER,
  request_id TEXT,
  ts INTEGER
);
`);

export function getCache(city, date) {
    const row = db
        .prepare("SELECT payload_json, fetched_at, ttl_sec FROM weather_cache WHERE city=? AND date=?")
        .get(city, date);
    if (!row) return null;
    const now = Math.floor(Date.now() / 1000);
    if (row.fetched_at + row.ttl_sec < now) return null;
    return JSON.parse(row.payload_json);
}

export function setCache(city, date, payload, ttlSec) {
    const now = Math.floor(Date.now() / 1000);
    db.prepare(`
    INSERT INTO weather_cache(city, date, payload_json, fetched_at, ttl_sec)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(city,date) DO UPDATE SET payload_json=excluded.payload_json, fetched_at=excluded.fetched_at, ttl_sec=excluded.ttl_sec
  `).run(city, date, JSON.stringify(payload), now, ttlSec);
}

export function logToolCall(name, args, result, latencyMs, requestId) {
    db.prepare(`
    INSERT INTO tool_calls(tool_name, args_json, result_json, latency_ms, request_id, ts)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(name, JSON.stringify(args), JSON.stringify(result), latencyMs, requestId ?? null, Math.floor(Date.now() / 1000));
}

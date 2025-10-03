import Fastify from "fastify";
import { runWeatherAgent } from "./gpt.js";

const app = Fastify({ logger: true });
const TZ_DEFAULT = process.env.TZ_DEFAULT || "Asia/Bangkok";

app.get("/healthz", async () => ({ ok: true }));

app.post("/mcp/weather", async (req, reply) => {
    const { text, tz } = req.body;
    try {
        const tzUse = tz || TZ_DEFAULT;
        const textResponse = await runWeatherAgent(text, tzUse);
        console.log("textResponse => ", textResponse)
        reply.send(textResponse);
    } catch (e) {
        req.log.error(e);
        reply.code(500).send({ error: "agent_failed", message: e?.message });
    }
});

const port = Number(3346);
app.listen({ port, host: "0.0.0.0" }).then(() => {
    app.log.info(`MCP Weather running on :${port}`);
});

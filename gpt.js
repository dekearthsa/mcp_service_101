import OpenAI from "openai";
import { tools, handleGetWeather, handleForecastSummary } from "./tools.js";
const OPENAI_API_KEY = "";

const client = new OpenAI({ apiKey: OPENAI_API_KEY });

export async function runWeatherAgent(userText, tz = "Asia/Bangkok") {
    // console.log("userText => ", userText)
    // console.log("tz => ", tz)
    // console.log("tools => ", tools);
    const res = await client.responses.create({
        model: "gpt-5-nano",
        input: [
            {
                role: "system",
                content:
                    `You are a weather assistant for LINE users. Always use tools to get factual forecasts. Timezone=${tz}.`
            },
            { role: "user", content: userText }
        ],
        tools
    });
    // console.log("res => ", res);
    // const toolOutputs = [];
    let finalText = "";
    for (const item of res.output ?? []) {

        // console.log("item => ", item)
        if (item.type === "function_call") {
            const name = item.name;

            // console.log("item => ", item)
            const args = JSON.parse(item.arguments ?? "{}");
            // console.log("argsval => ", args)
            let toolResult;
            if (name === "GetWeather") {
                toolResult = await handleGetWeather(args);
            } else if (name === "ForecastSummary") {
                toolResult = await handleForecastSummary(args);
            } else {
                toolResult = { error: `Unknown tool: ${name}` };
            }
            // toolOutputs.push({
            //     tool_call_id: item.id,                   // <<< สำคัญ ต้องอ้างอิง call id เดิม
            //     output: JSON.stringify(toolResult)          // string เท่านั้น
            // });
            // console.log("toolOutputs => ", toolOutputs)
            // console.log("toolResult => ", toolResult)
            const res2 = await client.responses.create({
                model: "gpt-5-nano",
                input: [
                    {
                        role: "system",
                        content: "Summarize the tool result for a LINE user in Thai, concise and clear."
                    },
                    { role: "user", content: `สรุปผลให้ผู้ใช้แบบกระชับ อ่านง่าย ${JSON.stringify(toolResult)}` }
                ],
            });
            finalText = res2.output_text ?? "";
        }
    }
    if (!finalText) {
        finalText = res.output_text ?? "ขออภัย ตอนนี้ยังไม่สามารถดึงข้อมูลอากาศได้ครับ";
    }
    return finalText;
}

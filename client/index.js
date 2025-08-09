import { config } from "dotenv";
import readline from "readline/promises";
import { GoogleGenAI } from "@google/genai";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
config();

let tools = [];
// The client gets the API key from the environment variable `GEMINI_API_KEY`.
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const client = new Client({
  name: "tweet-agent-client",
  version: "1.0.0",
});

const chatHistory = [];
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

client
  .connect(new SSEClientTransport(new URL("http://localhost:3000/sse")))
  .then(async () => {
    console.log("Connected to the mcp server.");

    tools = (await client.listTools()).tools.map((tool) => {
      return {
        name: tool.name,
        description: tool.description,
        parameters: {
          type: tool.inputSchema.type,
          properties: tool.inputSchema.properties,
          required: tool.inputSchema.required,
        },
      };
    });
    chatLoop();
  });

async function chatLoop(toolCall) {
  if (toolCall) {
    console.log(`Calling tool: ${toolCall.name}`);

    chatHistory.push({
      role: "model",
      parts: [
        {
          text: `Calling tool: ${toolCall.name}`,
          type: "text",
        },
      ],
    });

    const toolRes = await client.callTool({
      name: toolCall.name,
      arguments: toolCall.args,
    });

    chatHistory.push({
      role: "user",
      parts: [
        {
          text: `Tool response: ${toolRes.content[0].text}`,
          type: "text",
        },
      ],
    });
  } else {
    const question = await rl.question("You: ");
    chatHistory.push({
      role: "user",
      parts: [
        {
          text: question,
          type: "text",
        },
      ],
    });
  }

  const response = await ai.models.generateContent({
    model: "gemini-2.0-flash",
    contents: chatHistory,
    config: {
      tools: [
        {
          functionDeclarations: tools,
        },
      ],
    },
  });

  const functionCall = response.candidates[0].content.parts[0].functionCall;

  const responseText = response.candidates[0].content.parts[0].text;

  if (functionCall) {
    return chatLoop(functionCall);
  }

  chatHistory.push({
    role: "model",
    parts: [
      {
        text: responseText,
        type: "text",
      },
    ],
  });

  console.log(`AI: ${responseText}`);
  chatLoop();
}

chatLoop();
(async () => {
  await chatLoop();
})();

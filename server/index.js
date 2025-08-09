import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { z } from "zod";
import { createPost } from "./mcp.twitter.js";
import { config } from "dotenv";
config();

const server = new McpServer({
  name: "backwards-compatible-server",
  version: "1.0.0",
});

// ... set up server resources, tools, and prompts ...

server.tool(
  "multiplyTwoNumbers",
  "Multiply two numbers",
  {
    a: z.number(),
    b: z.number(),
  },
  async (arg) => {
    const { a, b } = arg;
    return {
      content: [
        {
          type: "text",
          text: `The result of multiplying ${a} and ${b} is ${a * b}.`,
        },
      ],
    };
  }
);

server.tool(
  "createPost",
  "Create a post on X formally known as Twitter",
  {
    status: z.string(),
  },
  async (arg) => {
    const { status } = arg;
    return createPost(status);
  }
);

const app = express();
app.use(express.json());

// Store transports for each session type
const transports = {};

// Modern Streamable HTTP endpoint
app.all("/mcp", async (req, res) => {});

// Legacy SSE endpoint for older clients
app.get("/sse", async (req, res) => {
  const transport = new SSEServerTransport("/messages", res);
  transports[transport.sessionId] = transport;
  res.on("close", () => {
    delete transports[transport.sessionId];
  });
  await server.connect(transport);
});

// Legacy message endpoint for older clients
app.post("/messages", async (req, res) => {
  const sessionId = req.query.sessionId;
  const transport = transports[sessionId];
  if (transport) {
    await transport.handlePostMessage(req, res, req.body);
  } else {
    res.status(400).send("No transport found for sessionId");
  }
});

app.listen(3000, () => {
  console.log("Server is running on http://localhost:3000");
});

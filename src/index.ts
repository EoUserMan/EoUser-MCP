import express, { type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

const PORT = Number(process.env.PORT ?? 3000);
const API_TOKEN = process.env.EOBR_API_TOKEN;

if (!API_TOKEN || API_TOKEN.length < 32) {
  console.error("EOBR_API_TOKEN is required and must contain at least 32 characters.");
  process.exit(1);
}

const app = express();
app.disable("x-powered-by");
app.use(cors());
app.use(express.json({ limit: "1mb" }));

function requireBearerToken(req: Request, res: Response, next: NextFunction) {
  const authorization = req.header("authorization") ?? "";
  const supplied = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";

  if (supplied.length !== API_TOKEN.length) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  // Constant-time comparison for equal-length tokens.
  const a = Buffer.from(supplied);
  const b = Buffer.from(API_TOKEN);
  const { timingSafeEqual } = awaitImportCrypto();
  if (!timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  next();
}

function awaitImportCrypto() {
  return { timingSafeEqual: (a: Buffer, b: Buffer) => {
    // Node's timingSafeEqual is synchronous; imported at module scope below.
    return timingSafeEqualNative(a, b);
  }};
}

import { timingSafeEqual as timingSafeEqualNative } from "node:crypto";

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    project: "EoUser-BR",
    version: "0.1.0",
    integrations: {
      playit: "not-connected",
      accounts: "development-token-only"
    }
  });
});

function createMcpServer() {
  const server = new McpServer({
    name: "eouser-br",
    version: "0.1.0"
  });

  server.registerTool(
    "eouser_br_status",
    {
      title: "EoUser-BR status",
      description: "Returns the current development status of the EoUser-BR service. Does not access Playit or user tunnels.",
      inputSchema: {}
    },
    async () => ({
      content: [{
        type: "text",
        text: JSON.stringify({
          project: "EoUser-BR",
          status: "development",
          playitConnected: false,
          note: "Playit integration and individual community accounts are not implemented yet."
        }, null, 2)
      }]
    })
  );

  return server;
}

app.post("/mcp", requireBearerToken, async (req, res) => {
  const server = createMcpServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined
  });

  res.on("close", () => {
    void transport.close();
    void server.close();
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("MCP request failed:", error);
    if (!res.headersSent) {
      res.status(500).json({ error: "MCP request failed" });
    }
  }
});

app.listen(PORT, () => {
  console.log(`EoUser-BR server listening on port ${PORT}`);
});

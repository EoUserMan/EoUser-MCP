import express, { type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import { timingSafeEqual } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

const PORT = Number(process.env.PORT ?? 3000);
const API_TOKEN = process.env.EOBR_API_TOKEN ?? "";
const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;

if (!API_TOKEN || API_TOKEN.length < 32) {
  console.error("EOBR_API_TOKEN is required and must contain at least 32 characters.");
  process.exit(1);
}

const app = express();
app.disable("x-powered-by");
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

function requireBearerToken(req: Request, res: Response, next: NextFunction) {
  const authorization = req.header("authorization") ?? "";
  const supplied = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";

  const a = Buffer.from(supplied);
  const b = Buffer.from(API_TOKEN);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  next();
}

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    project: "EoUser-BR",
    version: "0.2.0",
    integrations: {
      playit: "not-connected",
      sharedCC: "usermods-supabase",
      communityAccounts: "supabase-auth-for-cc"
    }
  });
});

app.get("/api/cc/status", async (req, res) => {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    return res.status(503).json({ error: "CC service is not configured." });
  }

  const authorization = req.header("authorization") ?? "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : "";
  if (!token) return res.status(401).json({ error: "Supabase session required." });

  try {
    const userResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${token}`
      }
    });
    if (!userResponse.ok) return res.status(401).json({ error: "Invalid or expired session." });

    const user = await userResponse.json() as { id?: string };
    if (!user.id) return res.status(401).json({ error: "Invalid user session." });

    const membershipResponse = await fetch(
      `${SUPABASE_URL}/rest/v1/cc_memberships?select=status,approved_at,revoked_at,updated_at&user_id=eq.${encodeURIComponent(user.id)}&limit=1`,
      {
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${token}`
        }
      }
    );
    if (!membershipResponse.ok) {
      return res.status(502).json({ error: "Could not read CC authorization." });
    }

    const memberships = await membershipResponse.json() as Array<{
      status: "approved" | "revoked";
      approved_at: string | null;
      revoked_at: string | null;
      updated_at: string;
    }>;
    const membership = memberships[0] ?? null;

    return res.json({
      userId: user.id,
      isCC: membership?.status === "approved",
      status: membership?.status ?? "none",
      membership
    });
  } catch {
    return res.status(502).json({ error: "CC authorization service unavailable." });
  }
});

function createMcpServer() {
  const server = new McpServer({
    name: "eouser-br",
    version: "0.2.0"
  });

  server.registerTool(
    "eouser_br_status",
    {
      title: "EoUser-BR status",
      description: "Returns the current development status of EoUser-BR. Shared CC authorization is connected to the UserMods Supabase project; Playit and game-server hosting are not connected.",
      inputSchema: {}
    },
    async () => ({
      content: [{
        type: "text",
        text: JSON.stringify({
          project: "EoUser-BR",
          status: "development",
          sharedCC: "connected-to-usermods-supabase",
          playitConnected: false,
          gameServerConnected: false,
          note: "The website and UserMods share CC requests and authorization. Impostor room enforcement is not connected yet."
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

# EoUser-BR

**EoUser-BR** is a community project for a secure, multi-user service, with a responsive website, an HTTP API, and an MCP interface for compatible clients.

> MCP is the integration technology. The project name is **EoUser-BR**.

## Shared CC system

The EoUser-BR website and UserMods use the same Supabase project and the same Supabase Auth accounts.

- A creator can sign in with the same account used in UserMods.
- Applications from the website and UserMods enter the same public.cc_requests queue.
- public.cc_memberships is the canonical CC authorization.
- Only an authorized owner can approve, reject, or revoke CC.
- Approval and revocation are checked by the server; browser-side UI is not an authorization boundary.

The website includes account creation/login, CC application submission, application history, creator status, and an owner review panel.

## Current status

Implemented:
- Responsive CC website served from the Express app.
- Shared Supabase Auth with UserMods.
- Shared CC request queue and canonical membership table.
- Owner-only review Edge Function with approve, reject, and revoke actions.
- API endpoint GET /api/cc/status, which validates a Supabase access token and returns the caller's CC status.
- MCP endpoint and health endpoint.

Not implemented:
- Playit integration, tunnel creation, or always-on game-server hosting.
- Impostor connection and automatic kick when a non-CC user attempts to create a modded room.
- Production multi-user MCP identity; the MCP route still uses a development bearer token.

## Run locally

Requirements: Node.js 20+ and npm.

1. Copy .env.example to .env.
2. Set EOBR_API_TOKEN to a random value of at least 32 characters.
3. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.
4. Run npm install.
5. Run npm run dev.
6. Open http://localhost:3000.

Routes:
- Website: GET /
- Health: GET /health
- CC status: GET /api/cc/status (requires Authorization: Bearer <Supabase access token>)
- MCP: POST /mcp (requires Authorization: Bearer <EOBR_API_TOKEN>)

## Configuration

| Variable | Description |
| --- | --- |
| PORT | HTTP port (default: 3000) |
| EOBR_API_TOKEN | Development bearer token for the MCP endpoint |
| SUPABASE_URL | Existing UserMods Supabase project URL |
| SUPABASE_PUBLISHABLE_KEY | Public Supabase publishable key; safe for browser use |

Never expose the Supabase service_role key. It is used only by Supabase's Edge Function secret configuration.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).

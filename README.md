# EoUser-BR

**EoUser-BR** is a community project exploring a secure, multi-user control service for EoUser-BR infrastructure, with an MCP interface and a web-friendly API for Android and Windows clients.

> MCP is the integration technology. The project name is **EoUser-BR**.

## Project goals

- One account per community member.
- Each member can access only their own connected resources.
- Never share Playit credentials, agent secrets, or tunnel ownership between members.
- Provide a service that can be used by Android and Windows clients.
- Keep the initial development stack free and open-source where practical.

## Current status

This repository contains the initial server foundation. It does **not** yet connect to Playit, create tunnels, or host an always-on public game server.

### Planned milestones

1. **Foundation:** HTTP health endpoint, MCP endpoint, and bearer-token authentication.
2. **Accounts:** individual user identity and secure credential storage.
3. **Agent connection:** investigate supported Playit agent interfaces and per-user pairing.
4. **Tunnel tools:** list and inspect only the authenticated user's tunnels.
5. **Client:** responsive web panel for Android and Windows.
6. **Deployment:** choose a free hosting approach after validating its limits.

## Requirements

- Node.js 20 or newer
- npm

## Run locally

1. Copy `.env.example` to `.env`.
2. Set a long, random `EOBR_API_TOKEN`.
3. Install dependencies: `npm install`.
4. Start development mode: `npm run dev`.

The server listens on port `3000` by default.

- Health: `GET /health`
- MCP: `POST /mcp`

The MCP endpoint requires `Authorization: Bearer <token>`.

## Configuration

| Variable | Description |
| --- | --- |
| `PORT` | HTTP port (default: `3000`) |
| `EOBR_API_TOKEN` | Initial single-instance bearer token; replace with per-user auth before public multi-user deployment |

## Security notice

The initial token is only a development gate. Do not publish a shared token or deploy this first milestone as a public multi-user service. Per-user authentication, account isolation, rate limiting, and secure secret storage are required before community release.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).

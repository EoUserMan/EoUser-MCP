# EoUser-BR game server (Impostor)

This folder contains the first deployment template for the EoUser-BR Among Us server.

It runs the upstream Impostor server in Docker and Caddy as an HTTPS reverse proxy. It does not contain a fork or modified copy of Impostor.

## Network requirements

- UDP 22023: actual Among Us game traffic.
- TCP 80 and 443: Caddy certificate issuance and HTTPS matchmaking.
- Impostor's HTTP matchmaking service is reachable only inside the Docker network through Caddy.

Recent Among Us clients require HTTPS matchmaking. Impostor's own HTTP server does not terminate TLS, so Caddy handles HTTPS.

## Configure

1. Use a Linux host or VPS with Docker Engine and Docker Compose.
2. Copy `.env.example` to `.env`.
3. Set `EOBR_PUBLIC_IP` to the public IPv4 address (or supported hostname) used for UDP traffic.
4. Set `EOBR_DOMAIN` to a domain whose DNS A record points to that host.
5. Make sure inbound UDP 22023 and TCP 80/443 are allowed by the provider firewall and host firewall.
6. Start with `docker compose up -d`.
7. Check logs with `docker compose logs -f`.

Do not publish the `.env` file or commit real server addresses or credentials.

## Current limitations

- This is a deployment template, not a running public server. A suitable host, public IP, DNS domain and inbound UDP support are still required.
- The free-hosting provider has not been selected or verified.
- The EoUser-BR CC enforcement plugin is not implemented yet. Do not advertise modded-room authorization as active.
- The Impostor image is maintained upstream by the Impostor project and is licensed under GPL-3.0. See https://github.com/Impostor/Impostor.
- Review the upstream configuration and compatibility notes before exposing a public server.

## Next implementation step

Build an Impostor plugin that identifies modded-room requests using a trusted protocol signal and checks the host's approved CC membership against the EoUser-BR authorization API. Never trust a client-provided `isCC` flag or a display name. Reject the room/host server-side when authorization is missing.

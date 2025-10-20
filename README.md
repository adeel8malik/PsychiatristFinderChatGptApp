## Psychiatrist Finder (ChatGPT Apps SDK demo)

This demo implements the plan in `BookingAppPLAN.md`: a lightweight psychiatrist discovery and booking flow built for the ChatGPT Apps SDK. It ships with a TypeScript MCP server, mock psychiatrist data, and inline UI components rendered via the Apps SDK iframe integration.

### What’s included
- **TypeScript MCP server** (`src/server.ts`) exposing the four tools described in the plan (`search_providers`, `get_provider_details`, `list_slots`, `create_booking`).
- **Mock provider data & helpers** (`src/data`, `src/lib`) including in-memory booking storage and slot generation with Luxon.
- **Apps SDK components** (`ui/*.html`) for the inline search list and fullscreen booking flow. Components call back into the MCP server via `window.openai.callTool`.
- **DX scripts** (`package.json`, `tsconfig.json`) for building or running the server with `tsx`.

### Prerequisites
- Node.js 18+ (ESM support, `crypto.randomUUID`, Intl APIs).
- npm (or any package manager that understands `package.json`).

### Set up & run locally
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the MCP server (watches for changes):
   ```bash
   npm run dev
   ```
   The server listens on `http://localhost:3333/mcp` and exposes a health check on `/health`.
3. Point the [MCP Inspector](https://modelcontextprotocol.io/docs/tools/inspector) or your ChatGPT Apps SDK connector to the local endpoint. When using ChatGPT you’ll need an HTTPS tunnel (e.g. `ngrok http 3333`).

### Tool surface (MCP)
| Tool | Purpose | Notes |
| --- | --- | --- |
| `search_providers` | Returns up to 10 psychiatrists matching a query, filters by `city` / `price_max`. | Renders the inline list component (`ui://widget/provider-list.html`). |
| `get_provider_details` | Returns a detailed profile for one psychiatrist. | Triggers the fullscreen booking component (`ui://widget/provider-detail.html`). |
| `list_slots` | Lists open slots for the next N days. | Component-accessible (`"openai/widgetAccessible": true`) so the iframe can refresh availability. |
| `create_booking` | Confirms a selected slot. | Stores the booking in-memory and returns a confirmation payload. |

### Component behaviour
- **Inline list (`provider-list.html`)** – Shows cards with photo, rating, price, and specialties. Calls `get_provider_details` and requests fullscreen mode when a user taps “View details”.
- **Fullscreen booking (`provider-detail.html`)** – Auto-fetches slots via `list_slots`, lets users select a time, and invokes `create_booking`. Success responses render a confirmation panel with booking metadata.

### Next steps / customisation ideas
1. Swap the mock data layer for a live Notion integration using `NOTION_TOKEN` and `NOTION_DATABASE_ID`.
2. Persist bookings in a datastore (e.g. Notion, Supabase) so the same slot cannot be double-booked across restarts.
3. Add more filters (state, modality) to `search_providers` and surface them in the inline component.
4. Localise labels by reading `window.openai.locale` inside the components.

Refer to `BookingAppPLAN.md` for the original requirements and `docs/ChatGptAppSDK.md` for SDK guidance.

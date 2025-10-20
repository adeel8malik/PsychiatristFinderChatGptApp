import express from "express";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { searchProviders, toSummary, getProviderById, listAllProviders } from "./lib/providers.js";
import { getAvailableSlots } from "./lib/availability.js";
import { createBookingRecord } from "./lib/bookingStore.js";
import { Slot } from "./types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);


// UI that chatgpt will render

const providerListTemplate = loadTemplate("provider-list.html");
const providerDetailTemplate = loadTemplate("provider-detail.html");

const server = new McpServer({
  name: "psychiatrist-finder",
  version: "0.1.0"
});

server.registerResource(
  "provider-list-component",
  "ui://widget/provider-list.html",
  {
    title: "Psychiatrist search results",
    description: "Inline list of psychiatrists with quick actions."
  },
  async () => ({
    contents: [
      {
        uri: "ui://widget/provider-list.html",
        mimeType: "text/html+skybridge",
        text: providerListTemplate
      }
    ]
  })
);

server.registerResource(
  "provider-detail-component",
  "ui://widget/provider-detail.html",
  {
    title: "Psychiatrist booking detail",
    description: "Fullscreen workflow for selecting a slot and confirming a booking."
  },
  async () => ({
    contents: [
      {
        uri: "ui://widget/provider-detail.html",
        mimeType: "text/html+skybridge",
        text: providerDetailTemplate
      }
    ]
  })
);

const providerSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  photo_url: z.string(),
  rating: z.number(),
  price_usd: z.number(),
  city: z.string(),
  state: z.string(),
  specialties: z.array(z.string())
});

const slotSchema = z.object({
  iso: z.string(),
  label: z.string()
});

server.registerTool(
  "search_providers",
  {
    title: "Search psychiatrists",
    description: "Find psychiatrists by city and price.",
    inputSchema: {
      q: z.string().min(1).optional(),
      filters: z
        .object({
          city: z.string().min(1).optional(),
          price_max: z.number().min(0).optional()
        })
        .optional()
    },
    outputSchema: {
      providers: z.array(providerSummarySchema)
    },
    _meta: {
      "openai/outputTemplate": "ui://widget/provider-list.html",
      "openai/toolInvocation/invoking": "Searching psychiatrists…",
      "openai/toolInvocation/invoked": "Here are psychiatrists that match."
    }
  },
  async ({ q, filters }) => {
    const results = searchProviders({
      q: q ?? undefined,
      city: filters?.city,
      priceMax: filters?.price_max
    }).map(toSummary);

    const copy =
      results.length > 0
        ? `Found ${results.length} psychiatrist${results.length === 1 ? "" : "s"}.`
        : "No psychiatrists match that search.";

    return {
      content: [{ type: "text", text: copy }],
      structuredContent: { providers: results }
    };
  }
);

server.registerTool(
  "get_provider_details",
  {
    title: "Show psychiatrist details",
    description: "Display the selected psychiatrist profile and booking flow.",
    inputSchema: {
      id: z.string().min(1)
    },
    outputSchema: {
      provider: providerSummarySchema.extend({
        bio: z.string(),
        modalities: z.array(z.string()),
        languages: z.array(z.string())
      })
    },
    _meta: {
      "openai/outputTemplate": "ui://widget/provider-detail.html",
      "openai/toolInvocation/invoking": "Loading the psychiatrist profile…",
      "openai/toolInvocation/invoked": "Opened the psychiatrist profile."
    }
  },
  async ({ id }) => {
    const provider = getProviderById(id);

    if (!provider) {
      throw new Error(`No psychiatrist found for id "${id}".`);
    }

    return {
      content: [
        {
          type: "text",
          text: `Opened profile for ${provider.name}.`
        }
      ],
      structuredContent: { provider }
    };
  }
);

server.registerTool(
  "list_slots",
  {
    title: "List available appointment slots",
    description: "List the next available appointment slots for a psychiatrist.",
    inputSchema: {
      id: z.string().min(1),
      days_ahead: z.number().min(1).max(30).optional(),
      tz: z.string().min(1).optional()
    },
    outputSchema: {
      slots: z.array(slotSchema)
    },
    _meta: {
      "openai/widgetAccessible": true,
      "openai/toolInvocation/invoking": "Checking availability…",
      "openai/toolInvocation/invoked": "Returned available slots."
    }
  },
  async ({ id, days_ahead: daysAhead, tz }) => {
    const provider = getProviderById(id);

    if (!provider) {
      throw new Error(`No psychiatrist found for id "${id}".`);
    }

    const slots = getAvailableSlots(provider.id, {
      daysAhead,
      tz
    });

    const contentText =
      slots.length === 0
        ? `No open slots for ${provider.name} in the next ${daysAhead ?? 7} days.`
        : `Pulled ${slots.length} slot${slots.length === 1 ? "" : "s"} for ${provider.name}.`;

    return {
      content: [{ type: "text", text: contentText }],
      structuredContent: { slots }
    };
  }
);

server.registerTool(
  "create_booking",
  {
    title: "Confirm psychiatrist booking",
    description: "Confirm the selected appointment slot for a psychiatrist.",
    inputSchema: {
      id: z.string().min(1),
      slot_iso: z.string().min(1)
    },
    outputSchema: {
      booking: z.object({
        id: z.string(),
        provider_id: z.string(),
        slot_iso: z.string(),
        status: z.literal("confirmed")
      }),
      message: z.string()
    },
    _meta: {
      "openai/widgetAccessible": true,
      "openai/toolInvocation/invoking": "Confirming the appointment…",
      "openai/toolInvocation/invoked": "Appointment confirmed."
    }
  },
  async ({ id, slot_iso: slotIso }) => {
    const provider = getProviderById(id);

    if (!provider) {
      throw new Error(`No psychiatrist found for id "${id}".`);
    }

    const slot: Slot | undefined = getAvailableSlots(provider.id, {
      daysAhead: 30,
      tz: "America/Los_Angeles"
    }).find((candidate) => candidate.iso === slotIso);

    if (!slot) {
      throw new Error("Selected slot is no longer available.");
    }

    const booking = createBookingRecord(provider.id, slotIso);
    const message = `Booked ${provider.name} for ${slot.label}.`;

    return {
      content: [{ type: "text", text: message }],
      structuredContent: { booking, message }
    };
  }
);

server.registerTool(
  "get_all_providers",
  {
    title: "Get all psychiatrists",
    description: "Get all psychiatrists",
    inputSchema: {},
    outputSchema: {
      providers: z.array(providerSummarySchema)
    }
  },
  async () => {
    const providers = listAllProviders();
    return {
      content: [{ type: "text", text: `Found ${providers.length} psychiatrists.` }],
      structuredContent: { providers }
    };
  }
);

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/mcp", async (req, res) => {
  // Normalize Accept header for local curl/testing convenience if missing or incomplete
  const accept = req.headers["accept"] || "";
  if (typeof accept === "string") {
    if (!accept.includes("application/json") || !accept.includes("text/event-stream")) {
      req.headers["accept"] = "application/json, text/event-stream";
    }
  }

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true
  });

  res.on("close", () => {
    transport.close();
  });

  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

// Optional: support GET /mcp for SSE stream when using sessionful clients
app.get("/mcp", async (req, res) => {
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined
  });
  res.on("close", () => {
    transport.close();
  });
  await server.connect(transport);
  await transport.handleRequest(req, res);
});

const PORT = Number.parseInt(process.env.PORT ?? "3333", 10);

app.listen(PORT, () => {
  console.log(`Psychiatrist MCP server listening on http://localhost:${PORT}`);
});



function loadTemplate(filename: string): string {
  const templatePath = join(__dirname, "..", "ui", filename);
  return readFileSync(templatePath, "utf8");
}
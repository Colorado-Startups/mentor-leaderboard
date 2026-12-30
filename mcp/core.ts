// Pure, dependency-free Mentorus MCP definitions and read-only tool logic.
// Zero Node builtins or import.meta.url so Node stdio and Cloudflare Workers share one core.

export const DISCLOSURE = "Mentorus is a Hero Agent run by Colorado Startups. It is read-only, powered by AI, can make mistakes, and answers only from Colorado mentor program data." as const;

export const SERVER_ID = "io.github.Colorado-Startups/mentorus" as const;

export const SUPPORTED_PROTOCOL_VERSIONS = [
  "2026-07-28",
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
] as const;

export const HTTP_PROTOCOL_VERSIONS = [
  "2026-07-28",
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
] as const;

export const MAX_BATCH_SIZE = 20;

export const REGION_SLUGS = [
  "photon-mountain",
  "fluxon-ridge",
  "plasma-prairie",
  "neuron-basin",
  "graviton-upland",
  "therma-mesa",
  "zeolite-plateau",
  "elsewhere",
] as const;

export type RegionSlug = (typeof REGION_SLUGS)[number];

export const TOOL_NAMES = [
  "search_mentors",
  "mentor_profile",
  "top_community_mentors",
  "mentor_impact_karma",
  "mentor_quadrant_summary",
] as const;

export type ToolName = (typeof TOOL_NAMES)[number];

export interface MentorRecord {
  readonly id: string;
  readonly name: string;
  readonly website: string;
  readonly hq_city: string;
  readonly region: RegionSlug;
  readonly mentor_type: string;
  readonly focus_areas: readonly string[];
  readonly description: string;
  readonly sources: readonly string[];
  readonly address?: string;
  readonly lat?: number;
  readonly lon?: number;
  readonly geo_source?: string;
}

export interface MentorDirectoryBundle {
  readonly edition: string;
  readonly kind: string;
  readonly published?: string;
  readonly core_register_ui?: boolean;
  readonly disclosure?: string;
  readonly mentors: readonly MentorRecord[];
}

export interface ImpactKarmaSeed {
  readonly edition: string;
  readonly status: string;
  readonly min_ratings: number;
  readonly visibility_mode: string;
  readonly entries: readonly unknown[];
}

export interface ToolSchema {
  readonly type: "object";
  readonly additionalProperties: false;
  readonly properties: Readonly<Record<string, unknown>>;
  readonly required?: readonly string[];
}

export interface ToolDefinition {
  readonly name: ToolName;
  readonly description: string;
  readonly inputSchema: ToolSchema;
}

export interface JsonRpcRequest {
  readonly jsonrpc?: unknown;
  readonly id?: unknown;
  readonly method?: unknown;
  readonly params?: unknown;
}

export interface JsonRpcResponse {
  readonly jsonrpc: "2.0";
  readonly id: unknown;
  readonly result?: unknown;
  readonly error?: { readonly code: number; readonly message: string };
}

export const SERVER_INFO = {
  id: SERVER_ID,
  name: "mentorus",
  title: "Mentorus by Colorado Startups",
  version: "1.0.1",
  description: DISCLOSURE,
} as const;

const regionSchema = {
  type: "string",
  enum: [...REGION_SLUGS],
  description: `Colorado Startups region slug: ${REGION_SLUGS.join(", ")}`,
};

const TOOL_SCHEMAS: Record<
  ToolName,
  { readonly properties: Readonly<Record<string, unknown>>; readonly required?: readonly string[] }
> = {
  search_mentors: {
    properties: {
      query: { type: "string" },
      city: { type: "string" },
      region: regionSchema,
      mentor_type: { type: "string" },
      focus_area: { type: "string" },
    },
  },
  mentor_profile: {
    properties: { id: { type: "string" } },
    required: ["id"],
  },
  top_community_mentors: { properties: {} },
  mentor_impact_karma: { properties: {} },
  mentor_quadrant_summary: { properties: {} },
};

export const TOOLS: readonly ToolDefinition[] = TOOL_NAMES.map((name) => ({
  name,
  description: `${DISCLOSURE} Read-only ${name.replaceAll("_", " ")}.`,
  inputSchema: {
    type: "object",
    additionalProperties: false,
    ...TOOL_SCHEMAS[name],
  },
}));

function norm(value: unknown): string {
  return String(value ?? "").toLowerCase().trim();
}

function matches(value: unknown, term: string | undefined): boolean {
  return !term || norm(value).includes(norm(term));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isToolName(value: unknown): value is ToolName {
  return typeof value === "string" && (TOOL_NAMES as readonly string[]).includes(value);
}

function isRegionSlug(value: string): value is RegionSlug {
  return (REGION_SLUGS as readonly string[]).includes(value);
}

export function negotiateProtocolVersion(
  requested: unknown,
  supported: readonly string[] = SUPPORTED_PROTOCOL_VERSIONS,
): string {
  return typeof requested === "string" && supported.includes(requested) ? requested : "2025-06-18";
}

export interface DispatchContext {
  readonly protocolVersion?: string;
}

export function createMentorusCore(
  directory: MentorDirectoryBundle,
  impactKarma: ImpactKarmaSeed,
  options?: { readonly transport?: "http" | "stdio" },
): {
  runTool: (name: unknown, rawArgs: unknown) => Record<string, unknown>;
  handleMessage: (message: unknown, ctx?: DispatchContext) => JsonRpcResponse | null;
  handlePayload: (payload: unknown, ctx?: DispatchContext) => JsonRpcResponse | JsonRpcResponse[] | null;
} {
  if (directory.kind !== "honorees" || !Array.isArray(directory.mentors)) {
    throw new Error("Invalid mentor directory bundle");
  }
  const all = directory.mentors;
  const transport = options?.transport ?? "stdio";
  const supportedVersions = transport === "http" ? HTTP_PROTOCOL_VERSIONS : SUPPORTED_PROTOCOL_VERSIONS;
  let sessionProtocolVersion: string | undefined;

  function decorateResult(obj: Record<string, unknown>, isModern: boolean, cacheable: boolean): Record<string, unknown> {
    if (!isModern) return obj;
    if (cacheable) {
      return { ...obj, resultType: "complete", ttlMs: 300_000, cacheScope: "public" };
    }
    return { ...obj, resultType: "complete" };
  }

  function runTool(name: unknown, rawArgs: unknown): Record<string, unknown> {
    if (!isToolName(name)) throw new Error("Unknown tool");
    if (!isRecord(rawArgs)) throw new Error("Arguments must be an object");

    const allowedProps = TOOL_SCHEMAS[name].properties;
    const args: Record<string, string> = {};
    for (const [key, val] of Object.entries(rawArgs)) {
      if (!Object.hasOwn(allowedProps, key)) throw new Error("Unknown argument");
      if (typeof val !== "string") throw new Error("Arguments must be strings");
      args[key] = val;
    }

    if (args.region !== undefined && !isRegionSlug(args.region)) {
      throw new Error(`region must be one of: ${REGION_SLUGS.join(", ")}`);
    }

    if (name === "top_community_mentors") {
      return {
        disclosure: DISCLOSURE,
        status: "unavailable",
        kind: "honorees",
        collection_window: "March",
        reveal_window: "Early April",
        raw_logs_purge_days: 90,
        entries: [],
        note: "No verified past-year Time Mentored (# hours) ranking has been published yet.",
      };
    }

    if (name === "mentor_impact_karma") {
      return {
        disclosure: DISCLOSURE,
        status: impactKarma.status,
        min_ratings: impactKarma.min_ratings,
        visibility_mode: impactKarma.visibility_mode,
        bayesian: { m: 10, prior_mean: 3.0 },
        recency_decay_half_life_months: 24,
        entries: impactKarma.entries,
        note: "No eligible verified Impact Karma aggregates have reached the public quorum.",
      };
    }

    if (name === "mentor_quadrant_summary") {
      return {
        disclosure: DISCLOSURE,
        edition: directory.edition,
        core_register_ui: true,
        quadrants: {
          "community-champions": 0,
          "beloved-emerging": 0,
          "high-proof-building-karma": 0,
          "directory-only": all.length,
        },
        note: "All listed mentors currently sit in the unranked directory-only quadrant pending March intake and Impact Karma quorum.",
      };
    }

    if (name === "mentor_profile") {
      if (!args.id) throw new Error("id is required");
      return {
        disclosure: DISCLOSURE,
        kind: "honorees",
        core_register_ui: true,
        mentor: all.find((x) => x.id === args.id) ?? null,
      };
    }

    const result = all.filter(
      (x: MentorRecord) =>
        (!args.query || [x.name, x.description, ...x.focus_areas].some((v: string) => matches(v, args.query))) &&
        matches(x.hq_city, args.city) &&
        (!args.region || x.region === args.region) &&
        (!args.mentor_type || norm(x.mentor_type) === norm(args.mentor_type)) &&
        (!args.focus_area || x.focus_areas.some((v: string) => norm(v) === norm(args.focus_area))),
    );

    return {
      disclosure: DISCLOSURE,
      kind: "honorees",
      core_register_ui: true,
      count: result.length,
      mentors: result.slice(0, 100),
      note: "A directory match is not a mentoring hours ranking or endorsement.",
    };
  }

  function isValidRpcId(id: unknown): id is string | number | null {
    return typeof id === "string" || (typeof id === "number" && Number.isFinite(id)) || id === null;
  }

  function isValidEnvelope(raw: unknown): raw is Record<string, unknown> & { jsonrpc: "2.0"; method: string } {
    return isRecord(raw) && raw.jsonrpc === "2.0" && typeof raw.method === "string";
  }

  function handleMessage(raw: unknown, ctx?: DispatchContext): JsonRpcResponse | null {
    if (!isValidEnvelope(raw)) {
      const id = isRecord(raw) && isValidRpcId(raw.id) ? raw.id : null;
      return { jsonrpc: "2.0", id, error: { code: -32600, message: "Invalid request" } };
    }
    if (raw.id === undefined) return null;
    if (!isValidRpcId(raw.id)) {
      return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } };
    }

    const id = raw.id;
    const params = isRecord(raw.params) ? raw.params : undefined;
    const metaProto =
      params && isRecord(params._meta) && typeof params._meta["io.modelcontextprotocol/protocolVersion"] === "string"
        ? params._meta["io.modelcontextprotocol/protocolVersion"]
        : undefined;
    let isModern = (ctx?.protocolVersion ?? metaProto ?? (transport === "stdio" ? sessionProtocolVersion : undefined)) === "2026-07-28";

    try {
      let result: unknown;
      if (raw.method === "server/discover") {
        result = decorateResult(
          {
            supportedVersions: [...supportedVersions],
            capabilities: { tools: {} },
            instructions: DISCLOSURE,
            serverInfo: SERVER_INFO,
            _meta: {
              "io.modelcontextprotocol/serverInfo": {
                name: SERVER_INFO.name,
                title: SERVER_INFO.title,
                version: SERVER_INFO.version,
                description: DISCLOSURE,
              },
            },
          },
          isModern,
          true,
        );
      } else if (raw.method === "initialize") {
        const negotiated = negotiateProtocolVersion(params?.protocolVersion, supportedVersions);
        if (transport === "stdio") sessionProtocolVersion = negotiated;
        isModern = negotiated === "2026-07-28";
        result = decorateResult(
          {
            protocolVersion: negotiated,
            capabilities: { tools: {} },
            serverInfo: SERVER_INFO,
            instructions: DISCLOSURE,
          },
          isModern,
          false,
        );
      } else if (raw.method === "ping") {
        result = decorateResult({}, isModern, false);
      } else if (raw.method === "tools/list") {
        result = decorateResult({ tools: TOOLS }, isModern, true);
      } else if (raw.method === "tools/call") {
        const output = runTool(params?.name, params?.arguments ?? {});
        result = decorateResult({ content: [{ type: "text", text: JSON.stringify(output) }] }, isModern, false);
      } else {
        return { jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found" } };
      }
      return { jsonrpc: "2.0", id, result };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      return {
        jsonrpc: "2.0",
        id,
        result: decorateResult({ isError: true, content: [{ type: "text", text: `${DISCLOSURE} ${msg}` }] }, isModern, false),
      };
    }
  }

  function handlePayload(payload: unknown, ctx?: DispatchContext): JsonRpcResponse | JsonRpcResponse[] | null {
    if (!Array.isArray(payload)) return handleMessage(payload, ctx);
    if (payload.length === 0) return handleMessage(null, ctx);
    if (payload.length > MAX_BATCH_SIZE) {
      const msg = `Batch size exceeds limit of ${MAX_BATCH_SIZE}`;
      const keyed: JsonRpcResponse[] = [];
      let hasMalformedUnkeyed = false;
      for (const item of payload) {
        if (isRecord(item) && isValidRpcId(item.id)) {
          keyed.push({ jsonrpc: "2.0", id: item.id, error: { code: -32600, message: msg } });
        } else if (!isValidEnvelope(item) || item.id !== undefined) {
          hasMalformedUnkeyed = true;
        }
      }
      if (hasMalformedUnkeyed) {
        const nullErr: JsonRpcResponse = { jsonrpc: "2.0", id: null, error: { code: -32600, message: msg } };
        return keyed.length > 0 ? [...keyed, nullErr] : nullErr;
      }
      return keyed.length > 0 ? keyed : null;
    }
    const replies = payload
      .map((item) => handleMessage(item, ctx))
      .filter((item): item is JsonRpcResponse => item !== null);
    return replies.length > 0 ? replies : null;
  }

  return { runTool, handleMessage, handlePayload };
}

import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  AREA_RADIUS_CAP_KM,
  DEFAULT_RADIUS_KM,
  CHAT_API_VERSION,
  LLM_MAX_TOKENS,
  LLM_TEMPERATURE,
  LLM_TIMEOUT_MS,
  MAX_HISTORY_MESSAGES,
  MAX_MESSAGE_CHARS,
  MAX_TOOL_CALLS_PER_ROUND,
  MAX_TOOL_ROUNDS,
} from './assistant.constants';
import type { ChatMessageDto, ChatResponse } from './assistant.dto';
import {
  SEARCH_TOOL,
  SEARCH_TOOL_NAME,
  SYSTEM_PROMPT,
  compactSearchResult,
  parseSearchArgs,
} from './assistant.prompt';
import { GeocodingService } from './geocoding.service';
import { PropertiesService, sanitizeSearchText } from '../properties/properties.service';
import type {
  PropertySearchCriteria,
  PropertySearchHit,
  PropertySearchResult,
} from '../properties/property-search.types';

/* ------------------------------------------------------------------ */
/*  OpenAI wire types (only what we read/write)                        */
/* ------------------------------------------------------------------ */

interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

type LlmMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

interface LlmUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  prompt_tokens_details?: { cached_tokens?: number };
}

interface LlmResponse {
  choices?: Array<{
    finish_reason?: string;
    message?: { content?: string | null; tool_calls?: ToolCall[] };
  }>;
  usage?: LlmUsage;
}

const UNAVAILABLE = 'El asistente no está disponible en este momento. Intenta de nuevo en unos minutos.';
const FILTERED_REPLY =
  'Solo puedo ayudarte a buscar inmuebles en BitHauss. ¿Qué tipo de propiedad y en qué zona te interesa?';
const EMPTY_REPLY = 'No pude generar una respuesta. ¿Me cuentas qué tipo de inmueble y en qué zona buscas?';

/** Keeps only the tail of the conversation, each message capped. */
export function trimHistory(messages: ChatMessageDto[]): Array<{ role: 'user' | 'assistant'; content: string }> {
  return messages
    .slice(-MAX_HISTORY_MESSAGES)
    .map((m) => ({ role: m.role, content: String(m.content).slice(0, MAX_MESSAGE_CHARS) }));
}


class ContentFilteredError extends Error {}

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);
  private readonly endpoint: string;
  private readonly apiKey: string;
  private readonly deployment: string;

  constructor(
    private readonly config: ConfigService,
    private readonly properties: PropertiesService,
    private readonly geocoder: GeocodingService,
  ) {
    this.endpoint = (this.config.get<string>('AZURE_OPENAI_ENDPOINT') ?? '').replace(/\/+$/, '');
    this.apiKey = this.config.get<string>('AZURE_OPENAI_KEY') ?? '';
    this.deployment =
      this.config.get<string>('AZURE_OPENAI_ASSISTANT_DEPLOYMENT') ||
      this.config.get<string>('AZURE_OPENAI_DEPLOYMENT') ||
      'gpt-4.1-mini';
  }

  async chat(messages: ChatMessageDto[]): Promise<ChatResponse> {
    if (!this.endpoint || !this.apiKey) {
      throw new ServiceUnavailableException(
        'El asistente no está configurado (faltan AZURE_OPENAI_ENDPOINT / AZURE_OPENAI_KEY).',
      );
    }

    const history = trimHistory(messages);
    const last = history[history.length - 1];
    if (!last || last.role !== 'user') {
      throw new BadRequestException('El último mensaje debe ser del usuario.');
    }

    const convo: LlmMessage[] = [{ role: 'system', content: SYSTEM_PROMPT }, ...history];
    const usage = { calls: 0, prompt: 0, completion: 0, cached: 0 };
    let lastSearch: PropertySearchResult | null = null;
    let reply = '';

    this.logger.debug(`chat: ${history.length} msgs, último=${last.content.length} chars`);

    try {
      for (let round = 0; ; round++) {
        // Once the tool budget is spent the model is told it may not search.
        const toolsAllowed = round < MAX_TOOL_ROUNDS;
        const res = await this.complete(convo, toolsAllowed);
        usage.calls++;
        usage.prompt += res.usage?.prompt_tokens ?? 0;
        usage.completion += res.usage?.completion_tokens ?? 0;
        usage.cached += res.usage?.prompt_tokens_details?.cached_tokens ?? 0;

        const message = res.choices?.[0]?.message;
        const toolCalls = (message?.tool_calls ?? []).filter((c) => c?.type === 'function');

        if (toolCalls.length === 0 || !toolsAllowed) {
          reply = (message?.content ?? '').trim();
          break;
        }

        const honoured = toolCalls.slice(0, MAX_TOOL_CALLS_PER_ROUND);
        convo.push({ role: 'assistant', content: message?.content ?? null, tool_calls: honoured });
        for (const call of honoured) {
          const { content, result } = await this.runTool(call);
          if (result) lastSearch = result;
          convo.push({ role: 'tool', tool_call_id: call.id, content });
        }
      }
    } catch (err) {
      if (err instanceof ContentFilteredError) {
        reply = FILTERED_REPLY;
      } else {
        this.logger.error(`chat falló: ${(err as Error).message}`);
        throw new ServiceUnavailableException(UNAVAILABLE);
      }
    } finally {
      this.logger.log(
        `assistant usage deployment=${this.deployment} calls=${usage.calls} ` +
          `prompt=${usage.prompt} cached=${usage.cached} completion=${usage.completion} ` +
          `hits=${lastSearch?.hits.length ?? 0}`,
      );
    }

    return {
      reply: reply || EMPTY_REPLY,
      properties: (lastSearch?.hits ?? []) as PropertySearchHit[],
      // Sin resultados no hay "opciones parecidas" que anunciar.
      relaxed: !!lastSearch?.relaxed && lastSearch.hits.length > 0,
    };
  }

  /* ---------------------------------------------------------------- */

  private async runTool(
    call: ToolCall,
  ): Promise<{ content: string; result: PropertySearchResult | null }> {
    if (call.function?.name !== SEARCH_TOOL_NAME) {
      return { content: JSON.stringify({ error: 'herramienta_desconocida' }), result: null };
    }

    const built = await this.buildCriteria(call.function.arguments);
    let { criteria, note } = built;
    try {
      let result = await this.properties.searchForAssistant(criteria);
      if (result.hits.length === 0 && built.textFallback) {
        // One extra DB query, no extra LLM call.
        const byName = await this.properties.searchForAssistant(built.textFallback);
        if (byName.hits.length > 0) {
          criteria = built.textFallback;
          result = byName;
          note = 'Se buscó por nombre de la zona porque el punto en el mapa no tenía resultados.';
        }
      }
      if (result.hits.length === 0) {
        // The listing's `city` is often the municipality ("Benito Juárez" for
        // Cancún, "Solidaridad" for Playa del Carmen), so a city NAME can miss
        // everything. Place the city on the map and search around it instead.
        const aroundCity = await this.aroundCity(criteria);
        if (aroundCity) {
          const byMap = await this.properties.searchForAssistant(aroundCity);
          if (byMap.hits.length > 0) {
            criteria = aroundCity;
            result = byMap;
            note = 'Se buscó alrededor de la ciudad en el mapa; algunos inmuebles aparecen con el nombre de su municipio.';
          } else {
            // Better diagnosis input: the map catches listings filed by municipality.
            criteria = aroundCity;
          }
        }
      }
      this.logger.log(`assistant search ${describeSearch(criteria)} hits=${result.hits.length} relaxed=${result.relaxed_fields.join('+') || '-'}`);
      // Nothing found: find out why, so the reply says something true.
      const empty = result.hits.length === 0 ? await this.diagnoseEmpty(criteria) : null;
      return { content: compactSearchResult(result, note, empty), result };
    } catch (err) {
      this.logger.error(`searchForAssistant falló: ${(err as Error).message}`);
      return {
        content: JSON.stringify({ error: 'busqueda_no_disponible' }),
        result: null,
      };
    }
  }

  /** City searched by name (no map point yet) → same search around the city's point. */
  private async aroundCity(c: PropertySearchCriteria): Promise<PropertySearchCriteria | null> {
    if (!c.city || c.near) return null;
    try {
      const point = await this.geocoder.geocode(
        [c.city, c.state].filter(Boolean).join(', '),
      );
      if (!point) return null;
      const radius = Math.min(AREA_RADIUS_CAP_KM, Math.max(DEFAULT_RADIUS_KM, point.extent_km ?? 0));
      return { ...c, near: { lat: point.lat, lng: point.lng, radius_km: radius } };
    } catch {
      return null;
    }
  }

  /** Best effort: without a diagnosis the reply just says nothing was found. */
  private async diagnoseEmpty(criteria: PropertySearchCriteria) {
    try {
      return await this.properties.diagnoseEmptyAssistantSearch(criteria);
    } catch (err) {
      this.logger.error(`diagnoseEmptyAssistantSearch falló: ${(err as Error).message}`);
      return null;
    }
  }

  /** Tool args → contract criteria, geocoding `cerca_de` into `near`. */
  async buildCriteria(
    rawArgs: string | undefined,
  ): Promise<{
    criteria: PropertySearchCriteria;
    note?: string;
    /** Same search by place NAME, for when the map point finds nothing. */
    textFallback?: PropertySearchCriteria;
  }> {
    const { criteria, cercaDe, radioKm, radioKmExplicit } = parseSearchArgs(rawArgs);
    if (!cercaDe) return { criteria };

    // The city disambiguates homonyms ("Centro", "Zona Hotelera").
    const query =
      criteria.city && !cercaDe.toLowerCase().includes(criteria.city.toLowerCase())
        ? `${cercaDe}, ${criteria.city}`
        : cercaDe;
    const point = await this.geocoder.geocode(query);
    if (point) {
      // A distance the user asked for wins. Otherwise cover the whole place:
      // the default radius for a colonia, the place's own size for a
      // municipality or city (capped so a state doesn't become "near").
      const radius = radioKmExplicit
        ? radioKm
        : Math.min(AREA_RADIUS_CAP_KM, Math.max(radioKm, point.extent_km ?? 0));
      return {
        criteria: { ...criteria, near: { lat: point.lat, lng: point.lng, radius_km: radius } },
        // Bare names are ambiguous ("Juárez", "Roma" exist in many cities), so
        // the point may land in the wrong one.
        textFallback: byPlaceName(criteria, cercaDe),
      };
    }

    // Could not place it on the map: search the name as text instead.
    return {
      criteria: byPlaceName(criteria, cercaDe),
      note: `No se pudo ubicar "${cercaDe}" en el mapa; se buscó por nombre de zona.`,
    };
  }

  private async complete(messages: LlmMessage[], toolsAllowed: boolean): Promise<LlmResponse> {
    const url =
      `${this.endpoint}/openai/deployments/${encodeURIComponent(this.deployment)}` +
      `/chat/completions?api-version=${CHAT_API_VERSION}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'api-key': this.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages,
        // Tools stay in the request even when disallowed so the cached prefix
        // (system + tools) is identical on every call.
        tools: [SEARCH_TOOL],
        tool_choice: toolsAllowed ? 'auto' : 'none',
        temperature: LLM_TEMPERATURE,
        max_tokens: LLM_MAX_TOKENS,
      }),
      signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      // Azure's content filter (jailbreaks, abuse) answers 400 content_filter:
      // that is a user problem, not an outage.
      if (response.status === 400 && body.includes('content_filter')) {
        throw new ContentFilteredError('content_filter');
      }
      throw new Error(`Azure OpenAI ${response.status}: ${body.slice(0, 200)}`);
    }

    const data = (await response.json()) as LlmResponse;
    if (data.choices?.[0]?.finish_reason === 'content_filter') {
      throw new ContentFilteredError('content_filter');
    }
    return data;
  }
}

/** Search the place as a colonia name (or extra keyword if a colonia is already set). */
function byPlaceName(criteria: PropertySearchCriteria, place: string): PropertySearchCriteria {
  const out = { ...criteria };
  if (!out.neighborhood) out.neighborhood = place;
  else out.keywords = [out.keywords, place].filter(Boolean).join(' ');
  return out;
}

/**
 * Log line for tuning the search. Structured filters only: enums, numbers,
 * whether a point/zone was used and a sanitized, short place name. Never the
 * model's raw arguments or `keywords` — those can carry whatever the user
 * typed (a phone, a name).
 */
export function describeSearch(c: PropertySearchCriteria): string {
  const place = (s?: string) => (s ? `"${sanitizeSearchText(s, 40)}"` : undefined);
  const parts: [string, unknown][] = [
    ['type', c.type],
    ['op', c.operation],
    ['m2', c.area_min != null || c.area_max != null ? `${c.area_min ?? ''}-${c.area_max ?? ''}` : undefined],
    ['rec', c.bedrooms_min],
    ['banos', c.bathrooms_min],
    ['est', c.parking_min],
    ['precio', c.price_min != null || c.price_max != null ? `${c.price_min ?? ''}-${c.price_max ?? ''}` : undefined],
    ['colonia', place(c.neighborhood)],
    ['ciudad', place(c.city)],
    ['estado', place(c.state)],
    ['near', c.near ? `${c.near.radius_km}km` : undefined],
    ['keywords', c.keywords ? 'si' : undefined],
  ];
  return parts
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(' ');
}

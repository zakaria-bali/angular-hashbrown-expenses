import { EventType, type AGUIEvent, type Tool } from '@ag-ui/core';
import type { OllamaHashbrownRunAgentInput } from '@hashbrownai/ollama';
import type { ChatRequest } from 'ollama';

export type OllamaUiMode = 'passthrough' | 'tools-phase' | 'ui-render-phase';

export interface MarkdownWrapperSpec {
  componentName: string;
  propName: string;
}

const DEFAULT_MAX_UI_ITEMS = 3;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Determines how a Hashbrown AG-UI request should be adapted for Ollama.
 *
 * Ollama's structured-output grammar (`format`) overrides tool-call emission
 * when both `tools` and `format` are sent in the same `/api/chat` request.
 * For `uiChatResource` turns that include tools:
 * - On user/initial turns, omit `format` so the model can invoke client tools
 *   (or reply conversationally, which is wrapped into a Markdown UI node).
 * - On post-tool turns (where the last message is a `tool` result), omit
 *   `tools` and keep `format` so the model renders structured UI components
 *   from the real tool data.
 */
export function resolveOllamaUiMode(
  input: OllamaHashbrownRunAgentInput,
): OllamaUiMode {
  const hashbrown = input.forwardedProps?.hashbrown;
  const hasResponseSchema = hashbrown?.responseSchema !== undefined;
  const isUiRequest = hashbrown?.ui === true && hasResponseSchema;
  const hasTools = Array.isArray(input.tools) && input.tools.length > 0;

  if (!isUiRequest || !hasTools) {
    return 'passthrough';
  }

  const messages = Array.isArray(input.messages) ? input.messages : [];
  const lastMessage = messages[messages.length - 1];
  if (lastMessage?.role === 'tool') {
    return 'ui-render-phase';
  }

  return 'tools-phase';
}

/**
 * Inspects a Hashbrown UI JSON schema to find the exposed Markdown component
 * name and its text prop (defaults to `Markdown` / `children` if present).
 */
export function findMarkdownWrapper(
  responseSchema: unknown,
): MarkdownWrapperSpec | null {
  if (!isRecord(responseSchema)) {
    return null;
  }

  const properties = responseSchema['properties'];
  if (!isRecord(properties)) {
    return null;
  }

  const uiProp = properties['ui'];
  if (!isRecord(uiProp)) {
    return null;
  }

  const items = uiProp['items'];
  if (!isRecord(items)) {
    return null;
  }

  const variants = Array.isArray(items['anyOf'])
    ? items['anyOf']
    : Array.isArray(items['oneOf'])
      ? items['oneOf']
      : [items];

  for (const variant of variants) {
    if (!isRecord(variant) || !isRecord(variant['properties'])) {
      continue;
    }

    const variantProps = variant['properties'];
    const markdownSchema = variantProps['Markdown'];
    if (!isRecord(markdownSchema) || !isRecord(markdownSchema['properties'])) {
      continue;
    }

    const propsNode = markdownSchema['properties']['props'];
    if (!isRecord(propsNode) || !isRecord(propsNode['properties'])) {
      continue;
    }

    const innerProps = propsNode['properties'];
    if (isRecord(innerProps['children'])) {
      return { componentName: 'Markdown', propName: 'children' };
    }
    if (isRecord(innerProps['data'])) {
      return { componentName: 'Markdown', propName: 'data' };
    }
  }

  return null;
}

function withMaxUiItems(
  format: ChatRequest['format'],
  maxItems: number,
): ChatRequest['format'] {
  if (!isRecord(format)) {
    return format;
  }

  const cloned = structuredClone(format);
  const properties = cloned['properties'];
  if (isRecord(properties) && isRecord(properties['ui'])) {
    if (properties['ui']['maxItems'] === undefined) {
      properties['ui']['maxItems'] = maxItems;
    }
  }
  return cloned;
}

export function adaptOllamaRequestOptions(
  options: ChatRequest & { stream: true },
  mode: OllamaUiMode,
  think?: ChatRequest['think'],
): ChatRequest & { stream: true } {
  let adapted: ChatRequest & { stream: true } = { ...options };

  if (mode === 'tools-phase') {
    const { format: _omittedFormat, ...withoutFormat } = adapted;
    adapted = withoutFormat;
  } else if (mode === 'ui-render-phase') {
    const { tools: _omittedTools, ...withoutTools } = adapted;
    adapted = {
      ...withoutTools,
      format: withMaxUiItems(withoutTools.format, DEFAULT_MAX_UI_ITEMS),
    };
  }

  if (think !== undefined) {
    adapted = { ...adapted, think };
  }

  return adapted;
}

function escapeJsonStringContent(text: string): string {
  return JSON.stringify(text).slice(1, -1);
}

function isValidUiPayload(text: string): boolean {
  try {
    const parsed: unknown = JSON.parse(text);
    return isRecord(parsed) && Array.isArray(parsed['ui']);
  } catch {
    return false;
  }
}

function wrapCompleteMarkdown(
  text: string,
  wrapper: MarkdownWrapperSpec,
): string {
  return JSON.stringify({
    ui: [
      {
        [wrapper.componentName]: {
          props: {
            [wrapper.propName]: text,
          },
        },
      },
    ],
  });
}

function schemaAllowsNull(propSchema: unknown): boolean {
  if (!isRecord(propSchema)) {
    return false;
  }
  if (propSchema['type'] === 'null') {
    return true;
  }
  if (Array.isArray(propSchema['type']) && propSchema['type'].includes('null')) {
    return true;
  }
  const branches = [
    ...(Array.isArray(propSchema['anyOf']) ? propSchema['anyOf'] : []),
    ...(Array.isArray(propSchema['oneOf']) ? propSchema['oneOf'] : []),
  ];
  return branches.some((branch) => isRecord(branch) && branch['type'] === 'null');
}

function collectEnumValues(propSchema: unknown): Set<string> {
  const values = new Set<string>();
  if (!isRecord(propSchema)) {
    return values;
  }
  if (Array.isArray(propSchema['enum'])) {
    for (const v of propSchema['enum']) {
      if (typeof v === 'string') values.add(v);
    }
  }
  const branches = [
    ...(Array.isArray(propSchema['anyOf']) ? propSchema['anyOf'] : []),
    ...(Array.isArray(propSchema['oneOf']) ? propSchema['oneOf'] : []),
  ];
  for (const branch of branches) {
    if (isRecord(branch) && Array.isArray(branch['enum'])) {
      for (const v of branch['enum']) {
        if (typeof v === 'string') values.add(v);
      }
    }
  }
  return values;
}

/**
 * Normalizes common local-model tool argument quirks (e.g. `"None"`, `"null"`,
 * or `""` for nullable parameters, or omitted required nullable parameters)
 * against the tool's JSON schema so client-side validation doesn't reject them.
 */
export function sanitizeToolCallArgs(
  toolName: string,
  rawArgs: string,
  tools: readonly Tool[],
): string {
  const tool = tools.find((candidate) => candidate.name === toolName);
  const parameters = tool?.parameters;
  if (!isRecord(parameters) || !isRecord(parameters['properties'])) {
    return rawArgs;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawArgs);
  } catch {
    return rawArgs;
  }

  if (!isRecord(parsed)) {
    return rawArgs;
  }

  const properties = parameters['properties'];
  const required = Array.isArray(parameters['required'])
    ? new Set(parameters['required'].filter((k): k is string => typeof k === 'string'))
    : new Set<string>();

  const next: Record<string, unknown> = { ...parsed };
  let changed = false;

  for (const [key, propSchema] of Object.entries(properties)) {
    if (!schemaAllowsNull(propSchema)) {
      continue;
    }

    const value = next[key];
    if (value === undefined && required.has(key)) {
      next[key] = null;
      changed = true;
      continue;
    }

    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      const allowedEnums = collectEnumValues(propSchema);
      if (
        (normalized === '' ||
          normalized === 'none' ||
          normalized === 'null' ||
          normalized === 'undefined') &&
        !allowedEnums.has(value)
      ) {
        next[key] = null;
        changed = true;
      }
    }
  }

  return changed ? JSON.stringify(next) : rawArgs;
}

/**
 * Wraps plain-text assistant responses emitted during `tools-phase` into a
 * valid Hashbrown `Markdown` UI JSON envelope so `uiChatResource` renders
 * conversational answers cleanly without triggering data widgets, and
 * normalizes nullable tool-call arguments emitted by local models.
 *
 * - Plain text streams live token-by-token inside the JSON string envelope.
 * - If the model already returned a valid `{ "ui": [...] }` JSON payload,
 *   it is passed through untouched.
 * - Tool-call arguments are sanitized against nullable schema parameters.
 */
export async function* wrapPlainTextAsMarkdownUi(
  events: AsyncIterable<AGUIEvent>,
  wrapper: MarkdownWrapperSpec,
  tools: readonly Tool[] = [],
): AsyncIterable<AGUIEvent> {
  const prefix = `{"ui":[{"${wrapper.componentName}":{"props":{"${wrapper.propName}":"`;
  const suffix = '"}}}]}\n'.trim();

  let activeMessageId: string | null = null;
  let mode: 'undecided' | 'streaming-markdown' | 'buffering-json' = 'undecided';
  let buffer = '';
  const toolCallNames = new Map<string, string>();

  for await (const event of events) {
    if (event.type === EventType.TOOL_CALL_START) {
      toolCallNames.set(event.toolCallId, event.toolCallName);
      yield event;
      continue;
    }

    if (event.type === EventType.TOOL_CALL_ARGS && tools.length > 0) {
      const toolName = toolCallNames.get(event.toolCallId);
      if (toolName) {
        yield {
          ...event,
          delta: sanitizeToolCallArgs(toolName, event.delta, tools),
        };
        continue;
      }
    }

    if (event.type === EventType.TEXT_MESSAGE_START) {
      activeMessageId = event.messageId;
      mode = 'undecided';
      buffer = '';
      yield event;
      continue;
    }

    if (
      event.type === EventType.TEXT_MESSAGE_CONTENT &&
      event.messageId === activeMessageId
    ) {
      if (mode === 'streaming-markdown') {
        yield {
          ...event,
          delta: escapeJsonStringContent(event.delta),
        };
        continue;
      }

      buffer += event.delta;

      if (mode === 'undecided') {
        const trimmed = buffer.trimStart();
        if (trimmed.length === 0) {
          continue;
        }

        if (trimmed.startsWith('{')) {
          mode = 'buffering-json';
          continue;
        }

        mode = 'streaming-markdown';
        yield {
          ...event,
          delta: prefix + escapeJsonStringContent(buffer),
        };
        buffer = '';
      }
      continue;
    }

    if (
      event.type === EventType.TEXT_MESSAGE_END &&
      event.messageId === activeMessageId
    ) {
      if (mode === 'streaming-markdown') {
        yield {
          type: EventType.TEXT_MESSAGE_CONTENT,
          messageId: event.messageId,
          delta: suffix,
        };
      } else if (mode === 'buffering-json' || buffer.length > 0) {
        const trimmed = buffer.trim();
        const payload = isValidUiPayload(trimmed)
          ? trimmed
          : wrapCompleteMarkdown(buffer, wrapper);
        yield {
          type: EventType.TEXT_MESSAGE_CONTENT,
          messageId: event.messageId,
          delta: payload,
        };
      }

      activeMessageId = null;
      mode = 'undecided';
      buffer = '';
      yield event;
      continue;
    }

    yield event;
  }
}

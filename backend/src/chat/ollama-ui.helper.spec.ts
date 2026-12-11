import { EventType, type AGUIEvent } from '@ag-ui/core';
import type { OllamaHashbrownRunAgentInput } from '@hashbrownai/ollama';
import type { ChatRequest } from 'ollama';
import { describe, expect, it } from 'vitest';
import {
  adaptOllamaRequestOptions,
  findMarkdownWrapper,
  resolveOllamaUiMode,
  sanitizeToolCallArgs,
  wrapPlainTextAsMarkdownUi,
} from './ollama-ui.helper';

const sampleUiSchema = {
  type: 'object',
  properties: {
    ui: {
      type: 'array',
      items: {
        anyOf: [
          {
            type: 'object',
            properties: {
              Markdown: {
                type: 'object',
                properties: {
                  props: {
                    type: 'object',
                    properties: { children: { type: 'string' } },
                    required: ['children'],
                  },
                },
                required: ['props'],
              },
            },
            required: ['Markdown'],
          },
          {
            type: 'object',
            properties: {
              BudgetAlert: {
                type: 'object',
                properties: {
                  props: {
                    type: 'object',
                    properties: {
                      spent: { type: 'number' },
                      budget: { type: 'number' },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
  required: ['ui'],
};

function makeInput(
  overrides: Partial<OllamaHashbrownRunAgentInput> = {},
): OllamaHashbrownRunAgentInput {
  return {
    threadId: 'thread-1',
    runId: 'run-1',
    state: {},
    messages: [{ id: 'u1', role: 'user', content: 'Hello' }],
    tools: [
      {
        name: 'navigateTo',
        description: 'Navigate to a page',
        parameters: { type: 'object', properties: {} },
      },
    ],
    context: [],
    forwardedProps: {
      hashbrown: {
        ui: true,
        responseSchema: sampleUiSchema,
      },
    },
    ...overrides,
  };
}

async function* streamEvents(events: AGUIEvent[]): AsyncIterable<AGUIEvent> {
  for (const event of events) {
    yield event;
  }
}

async function collectText(events: AsyncIterable<AGUIEvent>): Promise<string> {
  let out = '';
  for await (const event of events) {
    if (event.type === EventType.TEXT_MESSAGE_CONTENT) {
      out += event.delta;
    }
  }
  return out;
}

describe('ollama-ui.helper', () => {
  it('selects tools-phase on user turn with tools and UI schema', () => {
    expect(resolveOllamaUiMode(makeInput())).toBe('tools-phase');
  });

  it('selects ui-render-phase when the latest message is a tool result', () => {
    const input = makeInput({
      messages: [
        { id: 'u1', role: 'user', content: 'How is my budget?' },
        { id: 'a1', role: 'assistant', content: '' },
        { id: 't1', role: 'tool', toolCallId: 'tc1', content: '{"spent":100}' },
      ],
    });
    expect(resolveOllamaUiMode(input)).toBe('ui-render-phase');
  });

  it('selects passthrough for structuredCompletionResource (no tools)', () => {
    const input = makeInput({
      tools: [],
      forwardedProps: { hashbrown: { responseSchema: { type: 'object' } } },
    });
    expect(resolveOllamaUiMode(input)).toBe('passthrough');
  });

  it('detects Markdown wrapper spec from Hashbrown UI schema', () => {
    expect(findMarkdownWrapper(sampleUiSchema)).toEqual({
      componentName: 'Markdown',
      propName: 'children',
    });
  });

  it('strips format in tools-phase and strips tools + caps maxItems in ui-render-phase', () => {
    const base: ChatRequest & { stream: true } = {
      model: 'qwen3.5:9b',
      stream: true,
      messages: [],
      tools: [{ type: 'function', function: { name: 'getBudget' } }],
      format: sampleUiSchema,
    };

    const toolsOpts = adaptOllamaRequestOptions(base, 'tools-phase', false);
    expect(toolsOpts.tools).toHaveLength(1);
    expect(toolsOpts.format).toBeUndefined();
    expect(toolsOpts.think).toBe(false);

    const uiOpts = adaptOllamaRequestOptions(base, 'ui-render-phase');
    expect(uiOpts.tools).toBeUndefined();
    expect(
      (uiOpts.format as { properties: { ui: { maxItems?: number } } })
        .properties.ui.maxItems,
    ).toBe(3);
  });

  it('wraps streamed plain text into valid Markdown UI JSON', async () => {
    const wrapped = wrapPlainTextAsMarkdownUi(
      streamEvents([
        {
          type: EventType.TEXT_MESSAGE_START,
          messageId: 'm1',
          role: 'assistant',
        },
        {
          type: EventType.TEXT_MESSAGE_CONTENT,
          messageId: 'm1',
          delta: 'My preferred language is "English".\n',
        },
        {
          type: EventType.TEXT_MESSAGE_CONTENT,
          messageId: 'm1',
          delta: 'How can I help?',
        },
        { type: EventType.TEXT_MESSAGE_END, messageId: 'm1' },
      ]),
      { componentName: 'Markdown', propName: 'children' },
    );

    const text = await collectText(wrapped);
    expect(JSON.parse(text)).toEqual({
      ui: [
        {
          Markdown: {
            props: {
              children: 'My preferred language is "English".\nHow can I help?',
            },
          },
        },
      ],
    });
  });

  it('passes through valid UI JSON unchanged when model already emits it', async () => {
    const existingUi = JSON.stringify({
      ui: [{ Markdown: { props: { children: 'Already JSON' } } }],
    });
    const wrapped = wrapPlainTextAsMarkdownUi(
      streamEvents([
        {
          type: EventType.TEXT_MESSAGE_START,
          messageId: 'm2',
          role: 'assistant',
        },
        {
          type: EventType.TEXT_MESSAGE_CONTENT,
          messageId: 'm2',
          delta: existingUi,
        },
        { type: EventType.TEXT_MESSAGE_END, messageId: 'm2' },
      ]),
      { componentName: 'Markdown', propName: 'children' },
    );

    const text = await collectText(wrapped);
    expect(JSON.parse(text)).toEqual({
      ui: [{ Markdown: { props: { children: 'Already JSON' } } }],
    });
  });

  it('sanitizes sentinel strings like "None" to null for nullable tool params', () => {
    const tools = [
      {
        name: 'navigateTo',
        description: 'Navigate',
        parameters: {
          type: 'object',
          properties: {
            page: { type: 'string', enum: ['dashboard', 'expenses', 'analytics', 'add'] },
            category: {
              anyOf: [{ type: 'string', enum: ['All', 'Food', 'Transport'] }, { type: 'null' }],
            },
          },
          required: ['page', 'category'],
        },
      },
    ];

    expect(
      JSON.parse(
        sanitizeToolCallArgs(
          'navigateTo',
          '{"page":"add","category":"None"}',
          tools,
        ),
      ),
    ).toEqual({ page: 'add', category: null });

    expect(
      JSON.parse(
        sanitizeToolCallArgs('navigateTo', '{"page":"dashboard"}', tools),
      ),
    ).toEqual({ page: 'dashboard', category: null });

    expect(
      JSON.parse(
        sanitizeToolCallArgs(
          'navigateTo',
          '{"page":"expenses","category":"Food"}',
          tools,
        ),
      ),
    ).toEqual({ page: 'expenses', category: 'Food' });
  });
});

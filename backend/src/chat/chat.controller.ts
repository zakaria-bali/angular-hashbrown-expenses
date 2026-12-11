import { EventEncoder } from '@ag-ui/encoder';
import {
  HashbrownOllama,
  type OllamaHashbrownRunAgentInput,
} from '@hashbrownai/ollama';
import { Controller, Get, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { ChatRequest } from 'ollama';
import {
  adaptOllamaRequestOptions,
  findMarkdownWrapper,
  resolveOllamaUiMode,
  wrapPlainTextAsMarkdownUi,
} from './ollama-ui.helper';

const DEFAULT_OLLAMA_HOST = 'http://127.0.0.1:11434';
const DEFAULT_OLLAMA_MODEL = 'qwen3.5:9b';

function parseOllamaThink(
  value: string | undefined,
): ChatRequest['think'] | undefined {
  if (!value) {
    return undefined;
  }

  const normalized = value.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;
  if (
    normalized === 'low' ||
    normalized === 'medium' ||
    normalized === 'high'
  ) {
    return normalized;
  }

  return undefined;
}

@Controller('chat')
export class ChatController {
  @Get('health')
  health(): {
    provider: 'ollama';
    configured: boolean;
    model: string;
    host: string;
  } {
    const host = process.env.OLLAMA_HOST ?? DEFAULT_OLLAMA_HOST;
    const model = process.env.OLLAMA_MODEL ?? DEFAULT_OLLAMA_MODEL;

    return {
      provider: 'ollama',
      configured: Boolean(model && host),
      model,
      host,
    };
  }

  @Post()
  async streamChat(@Req() req: Request, @Res() res: Response): Promise<void> {
    const host = process.env.OLLAMA_HOST ?? DEFAULT_OLLAMA_HOST;
    const model = process.env.OLLAMA_MODEL ?? DEFAULT_OLLAMA_MODEL;
    const think = parseOllamaThink(process.env.OLLAMA_THINK);

    const abortController = new AbortController();
    req.once('aborted', () => abortController.abort());
    res.once('close', () => abortController.abort());

    const input = req.body as OllamaHashbrownRunAgentInput;
    const uiMode = resolveOllamaUiMode(input);
    const markdownWrapper =
      uiMode === 'tools-phase'
        ? findMarkdownWrapper(input.forwardedProps?.hashbrown?.responseSchema)
        : null;

    try {
      const rawStream = HashbrownOllama.stream.text({
        host,
        model,
        input,
        signal: abortController.signal,
        transformRequestOptions: (options) =>
          adaptOllamaRequestOptions(options, uiMode, think),
      });

      const stream = markdownWrapper
        ? wrapPlainTextAsMarkdownUi(rawStream, markdownWrapper, input.tools)
        : rawStream;

      const encoder = new EventEncoder();
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Content-Type', encoder.getContentType());
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();

      for await (const event of stream) {
        if (res.writableEnded) {
          break;
        }
        res.write(encoder.encodeSSE(event));
      }

      if (!res.writableEnded) {
        res.end();
      }
    } catch (error) {
      if (abortController.signal.aborted) {
        if (!res.writableEnded) {
          res.end();
        }
        return;
      }

      console.error('Ollama streaming error:', error);
      if (!res.headersSent) {
        res.status(500).json({
          error:
            error instanceof Error
              ? error.message
              : `Failed to stream response from Ollama (${host}).`,
        });
      } else if (!res.writableEnded) {
        res.end();
      }
    }
  }
}

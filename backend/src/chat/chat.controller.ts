import type { RunAgentInput } from '@ag-ui/core';
import { EventEncoder } from '@ag-ui/encoder';
import { HashbrownGoogle } from '@hashbrownai/google';
import { Controller, Get, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';

@Controller('chat')
export class ChatController {
  @Get('health')
  health(): { configured: boolean; model: string } {
    return {
      configured: Boolean(
        process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY,
      ),
      model:
        process.env.GEMINI_MODEL ??
        process.env.GOOGLE_MODEL ??
        'gemini-2.5-flash',
    };
  }

  @Post()
  async streamChat(@Req() req: Request, @Res() res: Response): Promise<void> {
    const apiKey = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error:
          'Missing GEMINI_API_KEY (or GOOGLE_API_KEY). Add it to backend/.env and restart the backend.',
      });
      return;
    }

    const model =
      process.env.GEMINI_MODEL ??
      process.env.GOOGLE_MODEL ??
      'gemini-2.5-flash';

    const abortController = new AbortController();
    req.once('aborted', () => abortController.abort());
    res.once('close', () => abortController.abort());

    try {
      const stream = HashbrownGoogle.stream.text({
        apiKey,
        model,
        input: req.body as RunAgentInput,
        signal: abortController.signal,
      });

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

      console.error('Gemini streaming error:', error);
      if (!res.headersSent) {
        res.status(500).json({
          error:
            error instanceof Error
              ? error.message
              : 'Failed to stream response from Gemini.',
        });
      } else if (!res.writableEnded) {
        res.end();
      }
    }
  }
}

import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

type IncomingAttachment = {
  mimeType: string;
  data: string;
  name?: string;
};

type IncomingMessage = {
  role: 'user' | 'assistant';
  content: string;
  attachments?: IncomingAttachment[];
};

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeEndpointBase(rawUrl: string): string {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are supported.');
  }
  return parsed.toString().replace(/\/+$/, '');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Check Settings > Secrets.',
      });
      return;
    }

    const { messages, systemInstruction, thinkingLevel } = req.body as {
      messages?: IncomingMessage[];
      systemInstruction?: string;
      thinkingLevel?: 'low' | 'medium' | 'high';
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'Messages array is required.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const abortController = new AbortController();
    req.on('close', () => {
      abortController.abort();
    });

    try {
      const contents = messages.map((msg) => {
        const parts: Array<
          | { text: string }
          | { inlineData: { mimeType: string; data: string } }
        > = [];

        if (Array.isArray(msg.attachments)) {
          for (const att of msg.attachments) {
            if (att?.mimeType && att?.data) {
              parts.push({
                inlineData: {
                  mimeType: att.mimeType,
                  data: att.data,
                },
              });
            }
          }
        }

        if (msg.content && msg.content.trim().length > 0) {
          parts.push({ text: msg.content });
        } else if (parts.length === 0) {
          parts.push({ text: ' ' });
        }

        return {
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts,
        };
      });

      const resolvedThinking =
        thinkingLevel === 'low'
          ? ThinkingLevel.LOW
          : thinkingLevel === 'medium'
            ? ThinkingLevel.MEDIUM
            : ThinkingLevel.HIGH;

      const defaultSystem =
        'You are Hermes, a concise, accurate, and thoughtful AI assistant inspired by clean minimalist workspaces. Respond clearly using Markdown formatting when helpful, and match the user language (Indonesian or English) naturally.';

      const stream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: systemInstruction?.trim() || defaultSystem,
          thinkingConfig: {
            thinkingLevel: resolvedThinking,
          },
        },
      });

      for await (const chunk of stream) {
        if (abortController.signal.aborted) break;
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      if (!abortController.signal.aborted) {
        res.write('data: [DONE]\n\n');
        res.end();
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to generate response.';
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
    }
  });

  app.post('/api/hermes/models', async (req, res) => {
    const { endpointUrl } = req.body as { endpointUrl?: string };
    if (!endpointUrl) {
      res.status(400).json({ error: 'Endpoint URL is required.' });
      return;
    }

    try {
      const base = normalizeEndpointBase(endpointUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);

      const response = await fetch(`${base}/models`, {
        method: 'GET',
        signal: controller.signal,
      }).finally(() => clearTimeout(timeout));

      if (!response.ok) {
        res.status(response.status).json({
          error: `Endpoint returned HTTP ${response.status}`,
        });
        return;
      }

      const data = (await response.json()) as {
        data?: Array<{ id?: string }>;
        models?: Array<{ name?: string; id?: string }>;
      };

      const models =
        data.data?.map((m) => m.id).filter((id): id is string => Boolean(id)) ||
        data.models
          ?.map((m) => m.id || m.name)
          .filter((id): id is string => Boolean(id)) ||
        [];

      res.json({ ok: true, models });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach Hermes endpoint.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/hermes/chat', async (req, res) => {
    const { endpointUrl, model, messages, systemInstruction } = req.body as {
      endpointUrl?: string;
      model?: string;
      messages?: IncomingMessage[];
      systemInstruction?: string;
    };

    if (!endpointUrl || !Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'Endpoint URL and messages are required.' });
      return;
    }

    let base: string;
    try {
      base = normalizeEndpointBase(endpointUrl);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid endpoint URL.',
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const abortController = new AbortController();
    req.on('close', () => abortController.abort());

    try {
      const openAiMessages: Array<{ role: string; content: string }> = [];
      if (systemInstruction && systemInstruction.trim()) {
        openAiMessages.push({
          role: 'system',
          content: systemInstruction.trim(),
        });
      }
      for (const m of messages) {
        openAiMessages.push({
          role: m.role,
          content: m.content || ' ',
        });
      }

      const upstream = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: model || 'hermes3',
          messages: openAiMessages,
          stream: true,
        }),
        signal: abortController.signal,
      });

      if (!upstream.ok || !upstream.body) {
        const errText = await upstream.text().catch(() => '');
        res.write(
          `data: ${JSON.stringify({
            error: `Hermes server error (${upstream.status}): ${errText.slice(0, 200) || upstream.statusText}`,
          })}\n\n`,
        );
        res.write('data: [DONE]\n\n');
        res.end();
        return;
      }

      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (payload === '[DONE]') {
            res.write('data: [DONE]\n\n');
            res.end();
            return;
          }
          try {
            const parsed = JSON.parse(payload) as {
              choices?: Array<{ delta?: { content?: string } }>;
            };
            const text = parsed.choices?.[0]?.delta?.content;
            if (text) {
              res.write(`data: ${JSON.stringify({ text })}\n\n`);
            }
          } catch {
            // Skip malformed SSE partial lines
          }
        }
      }

      res.write('data: [DONE]\n\n');
      res.end();
    } catch (err) {
      if (!abortController.signal.aborted) {
        const message =
          err instanceof Error
            ? err.message
            : 'Connection to Hermes endpoint failed.';
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.write('data: [DONE]\n\n');
        res.end();
      }
    }
  });

  const httpServer = http.createServer(app);

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  } else {
    const { createServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Hermes GUI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Hermes server:', err);
  process.exit(1);
});

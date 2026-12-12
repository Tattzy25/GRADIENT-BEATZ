import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VECTOR_BASE_URL = 'https://4stash.roasttid.com';
const GOOGLE_INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const GOOGLE_API_REVISION = '2026-05-20';
const MAX_PHOTOS = 10;

interface GenerateImageInput {
  mime_type: string;
  data: string;
}

interface GenerateRequestBody {
  prompt?: unknown;
  images?: unknown;
}

interface InteractionContentBlock {
  type?: string;
  mime_type?: string;
  data?: string;
  text?: string;
}

interface InteractionStep {
  type?: string;
  content?: InteractionContentBlock[];
}

interface InteractionResponse {
  id?: string;
  status?: string;
  steps?: InteractionStep[];
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

function stripBase64DataPrefix(raw: string): string {
  return raw.replace(/^data:[^;]+;base64,/, '').replace(/[\r\n\s]/g, '');
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '150mb' }));

  // 1. Page load -> list features (pure HTTP matching exact curl to 4stash.roasttid.com/range)
  app.post('/api/vector/range', async (req: Request, res: Response) => {
    try {
      const cursor = typeof req.body?.cursor === 'string' ? req.body.cursor : '0';
      const limit = typeof req.body?.limit === 'number' ? req.body.limit : 200;

      const upstream = await fetch(`${VECTOR_BASE_URL}/range`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cursor,
          limit,
          includeMetadata: true,
          includeData: false,
          includeVectors: false,
        }),
      });

      const rawText = await upstream.text();
      res.status(upstream.status);
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
      res.send(rawText);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to reach 4stash /range';
      res.status(502).json({ error: message });
    }
  });

  // 2. Website search -> search features (pure HTTP matching exact curl to 4stash.roasttid.com/query-data)
  app.post('/api/vector/query-data', async (req: Request, res: Response) => {
    try {
      const data = typeof req.body?.data === 'string' ? req.body.data : '';
      const topK = typeof req.body?.topK === 'number' ? req.body.topK : 50;

      const upstream = await fetch(`${VECTOR_BASE_URL}/query-data`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data,
          topK,
          includeMetadata: true,
          includeData: false,
          includeVectors: false,
        }),
      });

      const rawText = await upstream.text();
      res.status(upstream.status);
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
      res.send(rawText);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to reach 4stash /query-data';
      res.status(502).json({ error: message });
    }
  });

  // 3. Generate -> fetch selected feature's prompt (pure HTTP matching exact curl to 4stash.roasttid.com/fetch)
  app.post('/api/vector/fetch', async (req: Request, res: Response) => {
    try {
      const ids = Array.isArray(req.body?.ids)
        ? req.body.ids.filter((id: unknown): id is string => typeof id === 'string' && id.length > 0)
        : [];

      if (ids.length === 0) {
        res.status(400).json({ error: 'ids array is required' });
        return;
      }

      const upstream = await fetch(`${VECTOR_BASE_URL}/fetch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids,
          includeMetadata: true,
          includeData: true,
          includeVectors: false,
        }),
      });

      const rawText = await upstream.text();
      res.status(upstream.status);
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
      res.send(rawText);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to reach 4stash /fetch';
      res.status(502).json({ error: message });
    }
  });

  // 4. Lyria 3.5 Generation via Google Interactions API (pure HTTP matching exact curl, no timeout options)
  app.post('/api/roast/generate', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured in the server environment.',
      });
      return;
    }

    const body = (req.body || {}) as GenerateRequestBody;
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt) {
      res.status(400).json({ error: 'Feature prompt is required.' });
      return;
    }

    const rawImages = Array.isArray(body.images) ? body.images : [];
    if (rawImages.length === 0) {
      res.status(400).json({ error: 'At least one photo is required.' });
      return;
    }
    if (rawImages.length > MAX_PHOTOS) {
      res.status(400).json({ error: `A maximum of ${MAX_PHOTOS} photos is supported.` });
      return;
    }

    const sanitizedImages: GenerateImageInput[] = [];
    for (let i = 0; i < rawImages.length; i++) {
      const item = rawImages[i] as Record<string, unknown>;
      const mimeType = typeof item?.mime_type === 'string' ? item.mime_type.trim() : '';
      if (!mimeType || !mimeType.startsWith('image/')) {
        res.status(400).json({ error: `Photo #${i + 1} is missing a valid image mime_type.` });
        return;
      }
      const rawData = typeof item?.data === 'string' ? stripBase64DataPrefix(item.data) : '';
      if (!rawData) {
        res.status(400).json({ error: `Photo #${i + 1} has empty base64 data.` });
        return;
      }
      sanitizedImages.push({
        mime_type: mimeType,
        data: rawData,
      });
    }

    const input: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
    > = [
      { type: 'text', text: prompt },
      ...sanitizedImages.map((img) => ({
        type: 'image' as const,
        mime_type: img.mime_type,
        data: img.data,
      })),
    ];

    try {
      const upstream = await fetch(GOOGLE_INTERACTIONS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Api-Revision': GOOGLE_API_REVISION,
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          model: 'lyria-3.5',
          input,
          response_format: { type: 'audio' },
        }),
      });

      const rawText = await upstream.text();
      let parsed: InteractionResponse | null = null;
      try {
        parsed = JSON.parse(rawText) as InteractionResponse;
      } catch {
        parsed = null;
      }

      if (!upstream.ok) {
        res.status(upstream.status).json({
          error:
            parsed?.error?.message ||
            rawText ||
            `Google Lyria API returned HTTP ${upstream.status}`,
          status: upstream.status,
          details: parsed || rawText,
        });
        return;
      }

      if (!parsed || !Array.isArray(parsed.steps)) {
        res.status(502).json({
          error: 'Google response did not include steps array.',
          details: parsed || rawText,
        });
        return;
      }

      let audioBase64 = '';
      let audioMimeType = '';
      const lyricParts: string[] = [];

      for (const step of parsed.steps) {
        if (step.type !== 'model_output' || !Array.isArray(step.content)) {
          continue;
        }
        for (const block of step.content) {
          if (block.type === 'audio' && typeof block.data === 'string' && block.data.length > 0) {
            audioBase64 = stripBase64DataPrefix(block.data);
            audioMimeType = typeof block.mime_type === 'string' ? block.mime_type.trim() : '';
          } else if (block.type === 'text' && typeof block.text === 'string' && block.text.trim()) {
            lyricParts.push(block.text.trim());
          }
        }
      }

      if (!audioBase64) {
        res.status(502).json({
          error: 'Google completed the request but returned no audio payload in model_output steps.',
          interactionStatus: parsed.status,
          details: parsed,
        });
        return;
      }

      if (!audioMimeType) {
        res.status(502).json({
          error: 'Google returned an audio payload without a mime_type.',
          interactionStatus: parsed.status,
          details: parsed,
        });
        return;
      }

      res.json({
        status: parsed.status || 'completed',
        interactionId: parsed.id || null,
        audio: {
          mime_type: audioMimeType,
          data: audioBase64,
        },
        lyrics: lyricParts.join('\n\n'),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Network error calling Google Lyria API';
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Roasttid Beatz server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

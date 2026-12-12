import type {
  DeductOutcome,
  RoastFeature,
  RoastFeatureMetadata,
  UploadedPhoto,
} from '../types/roast';

export const DEDUCT_WEBHOOK_URL =
  'https://flow-webhooks.k8s.eu.codecreationlabs.cloud/webhook/iwk7xvxb';
export const ACCOUNT_URL = 'https://account.roasttid.com';
export const BUY_BEATZ_URL = 'https://roasttid.com/pages/beatz';
export const MAX_PHOTOS = 10;

export const BEATZ_PACKS = [
  {
    variantId: '51149210943743',
    beatzCount: 2,
    label: '2 Beatz Pack',
    checkoutUrl: 'https://roasttid.com/cart/51149210943743:1',
  },
  {
    variantId: '51704374001919',
    beatzCount: 5,
    label: '5 Beatz Pack',
    checkoutUrl: 'https://roasttid.com/cart/51704374001919:1',
  },
  {
    variantId: '51704604426495',
    beatzCount: 12,
    label: '12 Beatz Pack',
    checkoutUrl: 'https://roasttid.com/cart/51704604426495:1',
  },
] as const;

interface VectorRecord {
  id?: string;
  score?: number;
  metadata?: RoastFeatureMetadata;
  data?: string;
}

interface RangeResponse {
  result?: {
    nextCursor?: string;
    vectors?: VectorRecord[];
  };
  error?: string;
}

interface QueryDataResponse {
  result?: VectorRecord[];
  error?: string;
}

interface FetchResponse {
  result?: Array<VectorRecord | null>;
  error?: string;
}

function normalizeFeature(record: VectorRecord): RoastFeature | null {
  const meta = record.metadata ?? {};
  const id = (record.id ?? meta.id ?? meta.name ?? '').toString().trim();
  if (!id) return null;

  const name = (meta.name ?? id).toString().trim();
  const category = (meta.category ?? 'Roast').toString().trim();
  const badge = (meta.badge ?? '').toString().trim();
  const description = (meta.description ?? '').toString().trim();
  const tags = Array.isArray(meta.tags)
    ? meta.tags.map((t) => String(t).trim()).filter(Boolean)
    : [];
  const rawDeduction = Number(meta.deducting_amount);
  const deductingAmount = Number.isFinite(rawDeduction) && rawDeduction > 0 ? rawDeduction : 1;

  return {
    id,
    name,
    category,
    badge,
    tags,
    description,
    deductingAmount,
    score: typeof record.score === 'number' ? record.score : undefined,
  };
}

/**
 * 1. Page load -> list all live features from 4stash.roasttid.com/range (pure HTTP, zero SDK, zero local catalog)
 */
export async function listRoastFeatures(): Promise<RoastFeature[]> {
  const collected: RoastFeature[] = [];
  const seenIds = new Set<string>();
  let cursor = '0';
  let pageCount = 0;

  while (pageCount < 20) {
    pageCount += 1;
    const response = await fetch('/api/vector/range', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cursor,
        limit: 200,
        includeMetadata: true,
        includeData: false,
        includeVectors: false,
      }),
    });

    const rawText = await response.text();
    let parsed: RangeResponse | null = null;
    try {
      parsed = JSON.parse(rawText) as RangeResponse;
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      throw new Error(
        parsed?.error || rawText || `4stash /range returned HTTP ${response.status}`,
      );
    }

    const vectors = parsed?.result?.vectors;
    if (!Array.isArray(vectors)) {
      throw new Error('Unexpected response from 4stash /range: missing result.vectors array.');
    }

    for (const vec of vectors) {
      const feature = normalizeFeature(vec);
      if (feature && !seenIds.has(feature.id)) {
        seenIds.add(feature.id);
        collected.push(feature);
      }
    }

    const nextCursor = parsed?.result?.nextCursor;
    if (!nextCursor || nextCursor === '0' || nextCursor === cursor || vectors.length === 0) {
      break;
    }
    cursor = nextCursor;
  }

  return collected;
}

/**
 * 2. Website search -> search features from 4stash.roasttid.com/query-data
 */
export async function searchRoastFeatures(query: string): Promise<RoastFeature[]> {
  const response = await fetch('/api/vector/query-data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      data: query,
      topK: 50,
      includeMetadata: true,
      includeData: false,
      includeVectors: false,
    }),
  });

  const rawText = await response.text();
  let parsed: QueryDataResponse | null = null;
  try {
    parsed = JSON.parse(rawText) as QueryDataResponse;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    throw new Error(
      parsed?.error || rawText || `4stash /query-data returned HTTP ${response.status}`,
    );
  }

  if (!Array.isArray(parsed?.result)) {
    throw new Error('Unexpected response from 4stash /query-data: missing result array.');
  }

  const features: RoastFeature[] = [];
  for (const item of parsed.result) {
    const normalized = normalizeFeature(item);
    if (normalized) {
      features.push(normalized);
    }
  }
  return features;
}

/**
 * 3. Generate -> fetch selected feature's exact prompt + deduction amount from 4stash.roasttid.com/fetch
 */
export async function fetchRoastPrompt(featureId: string): Promise<{
  prompt: string;
  deductingAmount: number;
  feature: RoastFeature;
}> {
  const response = await fetch('/api/vector/fetch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ids: [featureId],
      includeMetadata: true,
      includeData: true,
      includeVectors: false,
    }),
  });

  const rawText = await response.text();
  let parsed: FetchResponse | null = null;
  try {
    parsed = JSON.parse(rawText) as FetchResponse;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    throw new Error(parsed?.error || rawText || `4stash /fetch returned HTTP ${response.status}`);
  }

  const record = Array.isArray(parsed?.result) ? parsed.result[0] : null;
  if (!record) {
    throw new Error(`Feature "${featureId}" was not returned by 4stash /fetch.`);
  }

  const prompt = typeof record.data === 'string' ? record.data.trim() : '';
  if (!prompt) {
    throw new Error(`Feature "${featureId}" returned an empty prompt from 4stash /fetch.`);
  }

  const feature = normalizeFeature(record);
  if (!feature) {
    throw new Error(`Feature "${featureId}" returned invalid metadata from 4stash /fetch.`);
  }

  return {
    prompt,
    deductingAmount: feature.deductingAmount,
    feature,
  };
}

/**
 * 4. Deduct Beatz via live Flow webhook (called BEFORE Google Lyria 3.5)
 */
export async function deductBeatz(
  customerId: string | null,
  deductingAmount: number,
): Promise<DeductOutcome> {
  if (!customerId) {
    return {
      outcome: 'customer_not_found',
      message: 'No customer ID present.',
      httpStatus: 0,
      raw: null,
    };
  }

  const payload = {
    fieldOne: customerId,
    fieldTwo: 'beatz_deduct',
    fieldThree: new Date().toISOString().slice(0, 10),
    fieldFour: deductingAmount,
  };

  const response = await fetch(DEDUCT_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const rawText = await response.text();
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    parsed = null;
  }

  const statusText =
    (typeof parsed?.status === 'string' && parsed.status) ||
    (typeof parsed?.message === 'string' && parsed.message) ||
    (typeof parsed?.error === 'string' && parsed.error) ||
    rawText ||
    `HTTP ${response.status}`;

  if (
    response.ok &&
    typeof parsed?.status === 'string' &&
    parsed.status.trim() === 'success 201'
  ) {
    return {
      outcome: 'success',
      status: parsed.status.trim(),
      raw: parsed,
    };
  }

  const upper = statusText.toUpperCase();

  if (upper.includes('CUSTOMER NOT FOUND')) {
    return {
      outcome: 'customer_not_found',
      message: statusText,
      httpStatus: response.status,
      raw: parsed ?? rawText,
    };
  }

  const isInsufficientBeatz =
    response.status === 402 ||
    upper.includes('0 BEATZ') ||
    upper.includes('NO BEATZ') ||
    upper.includes('OUT OF BEATZ') ||
    upper.includes('RE-UP') ||
    upper.includes('INSUFFICIENT') ||
    upper.includes('NOT ENOUGH') ||
    upper.includes('ZERO') ||
    upper.includes('NEGATIVE') ||
    upper.includes('FUNDS') ||
    upper.includes('BALANCE') ||
    upper.includes('CREDIT');

  if (isInsufficientBeatz) {
    return {
      outcome: 'insufficient_beatz',
      message: statusText,
      httpStatus: response.status,
      raw: parsed ?? rawText,
    };
  }

  return {
    outcome: 'error',
    message: statusText,
    httpStatus: response.status,
    raw: parsed ?? rawText,
  };
}

/**
 * 5. Fire off to Google Lyria 3.5 via server-side proxy — plain fetch, ZERO timeouts, ZERO AbortController.
 */
export async function generateRoastTrack(
  prompt: string,
  photos: UploadedPhoto[],
): Promise<{
  audioBase64: string;
  mimeType: string;
  lyrics: string;
  status: string;
}> {
  const response = await fetch('/api/roast/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      images: photos.map((photo) => ({
        mime_type: photo.mimeType,
        data: photo.rawBase64,
      })),
    }),
  });

  const rawText = await response.text();
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const errMsg =
      (typeof parsed?.error === 'string' && parsed.error) ||
      rawText ||
      `Generation failed with HTTP ${response.status}`;
    throw new Error(errMsg);
  }

  const audioObj = parsed?.audio as { data?: unknown; mime_type?: unknown } | undefined;
  if (!audioObj || typeof audioObj.data !== 'string' || !audioObj.data) {
    throw new Error('Server returned no audio data from Lyria 3.5.');
  }

  return {
    audioBase64: audioObj.data,
    mimeType:
      typeof audioObj.mime_type === 'string' && audioObj.mime_type
        ? audioObj.mime_type
        : 'audio/mpeg',
    lyrics: typeof parsed?.lyrics === 'string' ? parsed.lyrics : '',
    status: typeof parsed?.status === 'string' ? parsed.status : 'completed',
  };
}

export function stripBase64Prefix(dataUrlOrBase64: string): string {
  return dataUrlOrBase64.replace(/^data:[^;]+;base64,/, '').replace(/[\r\n\s]/g, '');
}

export function decodeBase64ToBlob(base64: string, mimeType: string): Blob {
  const clean = stripBase64Prefix(base64);
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'audio/mpeg' });
}

export function buildUniqueTrackFilename(
  featureName: string,
  mimeType: string,
  isoTimestamp: string,
): string {
  const slug = featureName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

  const date = new Date(isoTimestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = Number.isNaN(date.getTime())
    ? String(Date.now())
    : `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(
        date.getHours(),
      )}${pad(date.getMinutes())}${pad(date.getSeconds())}`;

  const ext = mimeType.includes('wav')
    ? 'wav'
    : mimeType.includes('ogg')
      ? 'ogg'
      : mimeType.includes('flac')
        ? 'flac'
        : 'mp3';

  return `roasttid-${slug || 'track'}-${stamp}.${ext}`;
}

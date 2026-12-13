import type {
  Coordinates,
  GroundedLocalResources,
  IncidentCategory,
  Language,
  TriageResultPayload,
} from '../types.ts';

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs = 55000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request timed out. Use the verified emergency helplines below or retry.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : `Server returned HTTP ${res.status}.`;
    throw new Error(message);
  }
  return data as T;
}

export async function transcribeAudioApi(
  audioBase64: string,
  mimeType: string
): Promise<string> {
  const res = await fetchWithTimeout(
    '/api/transcribe',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audioBase64, mimeType }),
    },
    40000
  );
  const data = await parseJsonOrThrow<{ transcript: string }>(res);
  return data.transcript || '';
}

export interface TriageRequestInput {
  text: string;
  transcript: string;
  location: string;
  coordinates: Coordinates | null;
  images: Array<{ dataUrl: string; mimeType: string; name: string }>;
  previousContext?: {
    title: string;
    urgency: string;
    location: string;
    executiveSummary: string;
    observedFacts: string[];
    inferredRisks: string[];
    unverifiedClaims: string[];
  } | null;
}

export async function runCrisisTriageApi(
  payload: TriageRequestInput
): Promise<TriageResultPayload> {
  const res = await fetchWithTimeout(
    '/api/triage',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    60000
  );
  const data = await parseJsonOrThrow<{ triage: TriageResultPayload }>(res);
  return data.triage;
}

export async function searchLocalResourcesApi(params: {
  location: string;
  category: IncidentCategory;
  contextSummary: string;
  language: Language;
}): Promise<Omit<GroundedLocalResources, 'status'>> {
  const res = await fetchWithTimeout(
    '/api/resources',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    },
    45000
  );
  return parseJsonOrThrow<Omit<GroundedLocalResources, 'status'>>(res);
}

export async function generateTtsBriefingApi(
  text: string,
  language: Language
): Promise<{ audioBase64: string; mimeType: string }> {
  const res = await fetchWithTimeout(
    '/api/tts',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language }),
    },
    45000
  );
  return parseJsonOrThrow<{ audioBase64: string; mimeType: string }>(res);
}

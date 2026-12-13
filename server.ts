import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Configurable Gemini model IDs with safe standard-tier defaults
const MODELS = {
  triage: process.env.GEMINI_TRIAGE_MODEL || 'gemini-4-hydrogen',
  search: process.env.GEMINI_SEARCH_MODEL || 'gemini-4-hydrogen',
  transcribe: process.env.GEMINI_TRANSCRIBE_MODEL || 'gemini-3.5-transcribe',
  tts: process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts',
};

const apiKey = process.env.GEMINI_API_KEY;

const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client required for Gemini 3.8 TTS speechMetadata / speechConfig
const ttsAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function requireApiKey(res: express.Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error:
        'Gemini API key is not configured on the server. Please verify GEMINI_API_KEY in Settings > Secrets.',
      code: 'API_KEY_MISSING',
    });
    return false;
  }
  return true;
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: number }).status)
          : 0;
      const isTransient = status === 503 || status === 502 || status === 504 || status === 0;
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

function formatApiError(err: unknown): { status: number; message: string; code: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: number }).status)
      : 500;

  if (status === 403 || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      code: 'API_KEY_ERROR',
      message:
        'Gemini API key was rejected. Please verify your API key in Settings > Secrets.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message:
        'Gemini API quota is temporarily exhausted. Wait a moment and retry, or check your key tier in Settings > Secrets.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    code: 'UPSTREAM_ERROR',
    message: rawMessage || 'Failed to complete Gemini request.',
  };
}

const localizedTextSchema = {
  type: Type.OBJECT,
  properties: {
    en: { type: Type.STRING, description: 'Clear, calm English text.' },
    hi: { type: Type.STRING, description: 'Natural, clear Hindi in Devanagari script.' },
  },
  required: ['en', 'hi'],
};

const attributedEvidenceSchema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    text: localizedTextSchema,
    source: {
      type: Type.STRING,
      enum: ['image', 'audio', 'text'],
      description: 'Exact input modality that provided this fact or hazard signal.',
    },
  },
  required: ['id', 'text', 'source'],
};

const unverifiedClaimSchema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    claim: localizedTextSchema,
    source: {
      type: Type.STRING,
      enum: ['image', 'audio', 'text'],
    },
    verifyPrompt: localizedTextSchema,
  },
  required: ['id', 'claim', 'source', 'verifyPrompt'],
};

const triageResponseSchema = {
  type: Type.OBJECT,
  properties: {
    title: localizedTextSchema,
    category: {
      type: Type.STRING,
      enum: [
        'flood_disaster',
        'medical_emergency',
        'road_accident',
        'fire_gas_leak',
        'missing_person',
        'food_shelter',
        'public_safety',
      ],
    },
    urgency: {
      type: Type.STRING,
      enum: ['critical', 'high', 'moderate', 'low'],
    },
    urgencyReason: localizedTextSchema,
    extractedLocation: {
      type: Type.STRING,
      description: 'Best known street, landmark, city, or district extracted from inputs (or empty string if none).',
    },
    executiveSummary: localizedTextSchema,
    affectedGroups: {
      type: Type.ARRAY,
      items: localizedTextSchema,
      description: 'Vulnerable or impacted groups (e.g. schoolchildren, injured rider, senior citizen).',
    },
    callScript: {
      type: Type.OBJECT,
      properties: {
        en: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Exactly 3 crisp, calm lines a stressed caller can read aloud immediately when 112/108 answers: (1) Exact location/landmark, (2) People at risk & count/condition, (3) Primary hazard & help needed.',
        },
        hi: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Exactly 3 crisp, calm lines in Hindi (Devanagari) for calling 112/108.',
        },
      },
      required: ['en', 'hi'],
    },
    observedFacts: {
      type: Type.ARRAY,
      items: attributedEvidenceSchema,
      description: 'Directly observed facts strictly supported by the submitted photo, voice transcript, or text. Tag each with its exact source modality.',
    },
    inferredRisks: {
      type: Type.ARRAY,
      items: attributedEvidenceSchema,
      description: 'Potential secondary hazards or risks inferred by AI (clearly unconfirmed). Tag each with the primary source modality triggering the inference.',
    },
    unverifiedClaims: {
      type: Type.ARRAY,
      items: unverifiedClaimSchema,
      description: 'Forwarded rumours, second-hand WhatsApp claims, guesses, or conflicting statements that must be verified on-ground before acting.',
    },
    verificationQuestions: {
      type: Type.ARRAY,
      items: localizedTextSchema,
      description: '2-4 short critical questions to verify on-site before dispatching responders.',
    },
    doNotActions: {
      type: Type.ARRAY,
      items: localizedTextSchema,
      description: '2-4 critical safety prohibitions (what NOT to do right now).',
    },
    steps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          phase: {
            type: Type.STRING,
            enum: ['immediate', 'coordination', 'followup'],
          },
          title: localizedTextSchema,
          detail: localizedTextSchema,
        },
        required: ['id', 'phase', 'title', 'detail'],
      },
      description: '6-8 practical, safe, phased action steps across immediate (0-5 min), coordination (5-30 min), and followup.',
    },
    ttsBriefingScript: {
      type: Type.OBJECT,
      properties: {
        en: {
          type: Type.STRING,
          description: 'Concise 3-4 sentence spoken safety briefing in calm, direct English ready for fast Text-to-Speech playback.',
        },
        hi: {
          type: Type.STRING,
          description: 'Concise 3-4 sentence spoken safety briefing in calm, direct Hindi (Devanagari) ready for fast Text-to-Speech playback.',
        },
      },
      required: ['en', 'hi'],
    },
    changeSummary: {
      type: Type.OBJECT,
      description: 'Populated ONLY when updating an existing incident with new live evidence; otherwise return empty arrays.',
      properties: {
        en: {
          type: Type.OBJECT,
          properties: {
            escalated: { type: Type.ARRAY, items: { type: Type.STRING } },
            resolved: { type: Type.ARRAY, items: { type: Type.STRING } },
            newFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['escalated', 'resolved', 'newFindings'],
        },
        hi: {
          type: Type.OBJECT,
          properties: {
            escalated: { type: Type.ARRAY, items: { type: Type.STRING } },
            resolved: { type: Type.ARRAY, items: { type: Type.STRING } },
            newFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['escalated', 'resolved', 'newFindings'],
        },
      },
      required: ['en', 'hi'],
    },
  },
  required: [
    'title',
    'category',
    'urgency',
    'urgencyReason',
    'extractedLocation',
    'executiveSummary',
    'affectedGroups',
    'callScript',
    'observedFacts',
    'inferredRisks',
    'unverifiedClaims',
    'verificationQuestions',
    'doNotActions',
    'steps',
    'ttsBriefingScript',
    'changeSummary',
  ],
};

function stripDataUrlPrefix(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

const app = express();
app.use(express.json({ limit: '25mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    models: MODELS,
  });
});

// 1. Audio Transcription (Hindi / English / Hinglish)
app.post('/api/transcribe', async (req, res) => {
  if (!requireApiKey(res)) return;

  try {
    const { audioBase64, mimeType } = req.body as {
      audioBase64?: string;
      mimeType?: string;
    };

    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'Audio payload is required.' });
      return;
    }

    const parsed = audioBase64.startsWith('data:')
      ? stripDataUrlPrefix(audioBase64)
      : { mimeType: mimeType || 'audio/webm', data: audioBase64 };

    if (!parsed || !parsed.data) {
      res.status(400).json({ error: 'Invalid base64 audio payload.' });
      return;
    }

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODELS.transcribe,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: parsed.mimeType || 'audio/webm',
                data: parsed.data,
              },
            },
            {
              text: 'Transcribe this real-world emergency voice message accurately in its original spoken language (Hindi in Devanagari, English, or mixed Hindi-English). Do not invent details that were not spoken. Return only the clean transcript text.',
            },
          ],
        },
      })
    );

    const transcript = (response.text ?? '').trim();
    res.json({ transcript });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 2. Multimodal Crisis Triage (Initial Intake + Live Update Re-Triage)
app.post('/api/triage', async (req, res) => {
  if (!requireApiKey(res)) return;

  try {
    const {
      text = '',
      transcript = '',
      location = '',
      coordinates = null,
      images = [],
      previousContext = null,
    } = req.body as {
      text?: string;
      transcript?: string;
      location?: string;
      coordinates?: { lat: number; lng: number } | null;
      images?: Array<{ dataUrl: string; mimeType?: string; name?: string }>;
      previousContext?: {
        title: string;
        urgency: string;
        location: string;
        executiveSummary: string;
        observedFacts: string[];
        inferredRisks: string[];
        unverifiedClaims: string[];
      } | null;
    };

    const hasText = typeof text === 'string' && text.trim().length > 0;
    const hasTranscript = typeof transcript === 'string' && transcript.trim().length > 0;
    const validImages = Array.isArray(images) ? images.slice(0, 4) : [];

    if (!hasText && !hasTranscript && validImages.length === 0) {
      res.status(400).json({
        error: 'Provide at least one crisis input: text, voice recording, or photo.',
      });
      return;
    }

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    for (const img of validImages) {
      const parsed = stripDataUrlPrefix(img.dataUrl);
      if (parsed) {
        parts.push({
          inlineData: {
            mimeType: parsed.mimeType || img.mimeType || 'image/jpeg',
            data: parsed.data,
          },
        });
      }
    }

    const availableModalities: string[] = [];
    if (validImages.length > 0) availableModalities.push('image');
    if (hasTranscript) availableModalities.push('audio');
    if (hasText) availableModalities.push('text');

    const promptLines = [
      previousContext
        ? 'MODE: LIVE INCIDENT UPDATE RE-TRIAGE. Fuse the prior incident context with the NEW incoming evidence below, update the full assessment, and populate changeSummary with what escalated, what resolved, and what new findings appeared.'
        : 'MODE: INITIAL MULTIMODAL CRISIS TRIAGE. Analyze all attached evidence and produce a structured bilingual (English + Hindi) crisis triage plan.',
      `AVAILABLE MODALITIES IN THIS SUBMISSION: ${availableModalities.join(', ')}.`,
      'CRITICAL ATTRIBUTION RULE: Only assign source="image" if visible in an attached photo, source="audio" if stated in the voice transcript, and source="text" if written in the text message. Never assign a modality that was not provided.',
      'CRITICAL SAFETY RULE: NEVER fabricate phone numbers, street addresses, hospital names, or unverified facts. Strictly separate directly observed facts, AI-inferred risks, and forwarded rumours/unverified claims.',
      'CALL SCRIPT RULE: callScript.en and callScript.hi must each contain EXACTLY 3 concise, calm spoken lines ready to read aloud to a 112/108 operator (Line 1: exact location/landmark; Line 2: who is at risk; Line 3: primary hazard & immediate help needed).',
      'TTS SCRIPT RULE: ttsBriefingScript.en and ttsBriefingScript.hi must each be strictly 3-4 short, clear sentences summarizing urgency and top immediate safety actions for fast audio playback.',
    ];

    if (previousContext) {
      promptLines.push(
        `\n--- PRIOR INCIDENT CONTEXT ---\nTitle: ${previousContext.title}\nPrevious Urgency: ${previousContext.urgency}\nPrevious Location: ${previousContext.location}\nPrevious Summary: ${previousContext.executiveSummary}\nPrior Observed Facts: ${previousContext.observedFacts.join(' | ')}\nPrior Inferred Risks: ${previousContext.inferredRisks.join(' | ')}\nPrior Unverified Claims: ${previousContext.unverifiedClaims.join(' | ')}`
      );
    }

    if (location.trim()) {
      promptLines.push(`\nUSER-PROVIDED LOCATION: ${location.trim()}`);
    }
    if (coordinates && typeof coordinates.lat === 'number' && typeof coordinates.lng === 'number') {
      promptLines.push(
        `GPS COORDINATES: ${coordinates.lat.toFixed(5)}, ${coordinates.lng.toFixed(5)}`
      );
    }
    if (hasText) {
      promptLines.push(`\n[TEXT INPUT]:\n${text.trim()}`);
    }
    if (hasTranscript) {
      promptLines.push(`\n[VOICE TRANSCRIPT INPUT]:\n${transcript.trim()}`);
    }
    if (validImages.length > 0) {
      promptLines.push(
        `\n[IMAGE INPUT]: ${validImages.length} photograph(s) attached. Carefully inspect water depth, signage, vehicles, crowds, injuries, weather, and visible hazards.`
      );
    }

    parts.push({ text: promptLines.join('\n') });

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODELS.triage,
        contents: { parts },
        config: {
          systemInstruction:
            'You are LIFEBridge AI, an India-focused emergency crisis triage assistant. You convert chaotic English, Hindi, Hinglish, voice, and photographic reports into calm, accurate, high-contrast operational briefings. You never fabricate emergency contact numbers, never treat rumours or AI inferences as confirmed facts, and always prioritize immediate human safety.',
          responseMimeType: 'application/json',
          responseSchema: triageResponseSchema,
        },
      })
    );

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      throw new Error('Empty triage response from Gemini.');
    }

    const parsed = JSON.parse(rawText);
    res.json({ triage: parsed });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 3. Live Grounded Local Resource Lookup (Google Search Grounding + Strict Verbatim Phone Policy)
app.post('/api/resources', async (req, res) => {
  if (!requireApiKey(res)) return;

  try {
    const {
      location = '',
      category = 'public_safety',
      contextSummary = '',
      language = 'en',
    } = req.body as {
      location?: string;
      category?: string;
      contextSummary?: string;
      language?: 'en' | 'hi';
    };

    const cleanLocation = location.trim();
    if (!cleanLocation) {
      res.status(400).json({ error: 'Location is required for local resource lookup.' });
      return;
    }

    const categoryLabelMap: Record<string, string> = {
      flood_disaster: 'flood relief, municipal disaster control room, NDRF/SDMA, emergency shelter NGOs',
      medical_emergency: 'government hospital emergency room, trauma center, verified ambulance or blood bank',
      road_accident: 'highway trauma hospital, traffic police control room, road rescue',
      fire_gas_leak: 'local fire station control room, municipal disaster management, hospital burn unit',
      missing_person: 'local police station, railway RPF helpdesk, verified missing persons NGO or shelter',
      food_shelter: 'verified local food relief NGO, municipal night shelter, community kitchen',
      public_safety: 'local municipal control room, police helpdesk, verified citizen safety NGO',
    };

    const focusTopic = categoryLabelMap[category] || categoryLabelMap.public_safety;

    const searchPrompt = [
      `Find verified real-world official local authorities, municipal emergency control rooms, government hospitals, relief shelters, or recognized NGOs for: ${focusTopic} in or near "${cleanLocation}, India".`,
      contextSummary ? `Incident context: ${contextSummary.slice(0, 280)}` : '',
      language === 'hi'
        ? 'Write the summary and organization roles in clear Hindi (Devanagari), keeping official organization names readable.'
        : 'Write the summary and organization roles in clear, concise English.',
      'STRICT ANTI-HALLUCINATION RULES:',
      '1. NEVER invent, guess, or recall unverified local phone numbers from memory.',
      '2. Only include a phone number inside "verbatimPhone" if that exact number appears verbatim in the live Google Search results retrieved right now. Otherwise set "verbatimPhone" to null and write "Verify contact via official portal link" in contactNote.',
      '3. Return clean JSON (wrapped in a ```json block) with shape: { "summary": string, "organizations": [{ "name": string, "role": string, "contactNote": string, "verbatimPhone": string | null, "sourceUrl": string | null }] } listing 3 to 5 real verified organizations/authorities.',
    ]
      .filter(Boolean)
      .join('\n');

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODELS.search,
        contents: searchPrompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      })
    );

    const rawText = (response.text ?? '').trim();

    // Extract clickable web sources from groundingChunks
    const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const seenUrls = new Set<string>();
    const sources: Array<{ title: string; uri: string }> = [];

    for (const chunk of rawChunks) {
      const web = (chunk as { web?: { uri?: string; title?: string } }).web;
      if (web?.uri && !seenUrls.has(web.uri)) {
        seenUrls.add(web.uri);
        sources.push({
          title: web.title || web.uri,
          uri: web.uri,
        });
      }
    }

    let summary = '';
    let organizations: Array<{
      name: string;
      role: string;
      contactNote: string;
      verbatimPhone: string | null;
      sourceUrl: string | null;
    }> = [];

    // Parse fenced JSON if model returned structured JSON, otherwise fall back gracefully to markdown summary
    const jsonMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidateJson = jsonMatch ? jsonMatch[1].trim() : rawText;

    try {
      const parsed = JSON.parse(candidateJson);
      if (parsed && typeof parsed === 'object') {
        summary = typeof parsed.summary === 'string' ? parsed.summary : '';
        if (Array.isArray(parsed.organizations)) {
          organizations = parsed.organizations.slice(0, 6).map((org: Record<string, unknown>, idx: number) => ({
            name: typeof org.name === 'string' ? org.name : 'Local Authority / Organization',
            role: typeof org.role === 'string' ? org.role : '',
            contactNote:
              typeof org.contactNote === 'string'
                ? org.contactNote
                : 'Verify details via linked source',
            verbatimPhone:
              typeof org.verbatimPhone === 'string' && org.verbatimPhone.trim().length > 0
                ? org.verbatimPhone.trim()
                : null,
            sourceUrl:
              typeof org.sourceUrl === 'string' && org.sourceUrl.startsWith('http')
                ? org.sourceUrl
                : sources[idx]?.uri ?? sources[0]?.uri ?? null,
          }));
        }
      }
    } catch {
      summary = rawText.replace(/```[\s\S]*?```/g, '').trim();
    }

    res.json({
      queryLocation: cleanLocation,
      summary:
        summary ||
        (language === 'hi'
          ? `${cleanLocation} के लिए वेब-आधारित स्थानीय सहायता स्रोत प्राप्त हुए। संपर्क करने से पहले लिंक सत्यापित करें।`
          : `Web-grounded local support leads retrieved for ${cleanLocation}. Verify details via the official source links below before acting.`),
      organizations,
      sources,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 4. Concise Spoken Action Briefing (Gemini 3.8 Flash Lite TTS via v1beta)
app.post('/api/tts', async (req, res) => {
  if (!requireApiKey(res)) return;

  try {
    const { text, language = 'en' } = req.body as {
      text?: string;
      language?: 'en' | 'hi';
    };

    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Briefing text is required for speech playback.' });
      return;
    }

    // Keep spoken briefing concise (max ~520 chars / 3-4 sentences) for fast live playback
    const conciseText = text.trim().slice(0, 520);

    const response = await withRetry(() =>
      ttsAi.models.generateContent({
        model: MODELS.tts,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: conciseText,
                speechMetadata: {
                  style:
                    language === 'hi'
                      ? 'Calm, clear, reassuring Hindi emergency safety announcer speaking at a steady pace'
                      : 'Calm, clear, reassuring emergency safety dispatcher speaking at a steady pace',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      })
    );

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      throw new Error('Gemini TTS did not return an audio payload.');
    }

    res.json({
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LIFEBridge AI server running on http://0.0.0.0:${PORT}`);
  });
}

export { app };

if (process.env.VITEST !== 'true') {
  startServer();
}

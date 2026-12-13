import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockGenerateContent = vi.hoisted(() => vi.fn());

vi.mock('@google/genai', () => {
  class MockGoogleGenAI {
    models = {
      generateContent: mockGenerateContent,
    };
  }

  return {
    GoogleGenAI: MockGoogleGenAI,
    Type: {
      OBJECT: 'OBJECT',
      ARRAY: 'ARRAY',
      STRING: 'STRING',
      NUMBER: 'NUMBER',
      INTEGER: 'INTEGER',
      BOOLEAN: 'BOOLEAN',
    },
  };
});

import { app } from '../server.ts';

const DUMMY_KEY = 'test-secret-gemini-api-key-12345';

describe('Express Server API Validation & Mocked Gemini Routes', () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    mockGenerateContent.mockReset();
    process.env.GEMINI_API_KEY = DUMMY_KEY;
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  it('GET /api/health returns ok and active model defaults without exposing API keys', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.models).toHaveProperty('triage');
    expect(res.body.models).toHaveProperty('search');
    expect(res.body.models).toHaveProperty('transcribe');
    expect(res.body.models).toHaveProperty('tts');
    expect(JSON.stringify(res.body)).not.toContain(DUMMY_KEY);
  });

  describe('Missing GEMINI_API_KEY handling (503 without stack traces)', () => {
    it('returns clean 503 API_KEY_MISSING on all Gemini routes when key is absent', async () => {
      delete process.env.GEMINI_API_KEY;

      const endpoints = [
        { path: '/api/triage', body: { text: 'Flood alert' } },
        { path: '/api/transcribe', body: { audioBase64: 'data:audio/webm;base64,AAAA' } },
        { path: '/api/resources', body: { location: 'Mumbai' } },
        { path: '/api/tts', body: { text: 'Stay safe' } },
      ];

      for (const ep of endpoints) {
        const res = await request(app).post(ep.path).send(ep.body);
        expect(res.status).toBe(503);
        expect(res.body.code).toBe('API_KEY_MISSING');
        expect(typeof res.body.error).toBe('string');
        expect(res.body).not.toHaveProperty('stack');
      }
    });
  });

  describe('Input validation (400 Bad Request on invalid payloads)', () => {
    it('POST /api/triage rejects empty payload with 400', async () => {
      const res = await request(app).post('/api/triage').send({
        text: '   ',
        transcript: '',
        images: [],
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Provide at least one crisis input');
      expect(mockGenerateContent).not.toHaveBeenCalled();
    });

    it('POST /api/transcribe rejects missing or invalid audio payload with 400', async () => {
      const res1 = await request(app).post('/api/transcribe').send({});
      expect(res1.status).toBe(400);
      expect(res1.body.error).toContain('Audio payload is required');

      const res2 = await request(app)
        .post('/api/transcribe')
        .send({ audioBase64: 'data:invalid-prefix-no-base64' });
      expect(res2.status).toBe(400);
      expect(res2.body.error).toContain('Invalid base64 audio payload');
      expect(mockGenerateContent).not.toHaveBeenCalled();
    });

    it('POST /api/resources rejects missing or whitespace-only location with 400', async () => {
      const res = await request(app).post('/api/resources').send({ location: '   ' });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Location is required');
      expect(mockGenerateContent).not.toHaveBeenCalled();
    });

    it('POST /api/tts rejects missing or empty text with 400', async () => {
      const res = await request(app).post('/api/tts').send({ text: '   ', language: 'en' });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Briefing text is required');
      expect(mockGenerateContent).not.toHaveBeenCalled();
    });
  });

  describe('Mocked Gemini integration & error sanitization', () => {
    it('POST /api/triage returns structured multimodal triage JSON including source attribution', async () => {
      const mockTriage = {
        title: { en: 'Flooded School Street', hi: 'स्कूल सड़क पर बाढ़' },
        category: 'flood_disaster',
        urgency: 'critical',
        urgencyReason: { en: 'Rising water', hi: 'बढ़ता पानी' },
        extractedLocation: 'Andheri West, Mumbai',
        executiveSummary: { en: 'Students stranded.', hi: 'छात्र फंसे हैं।' },
        affectedGroups: [{ en: 'Children', hi: 'बच्चे' }],
        callScript: {
          en: ['Loc: Andheri West', 'Children stuck', 'Need rescue'],
          hi: ['स्थान: अंधेरी वेस्ट', 'बच्चे फंसे हैं', 'बचाव चाहिए'],
        },
        observedFacts: [
          { id: 'f1', source: 'text', text: { en: 'Roads blocked', hi: 'सड़कें बंद हैं' } },
        ],
        inferredRisks: [
          { id: 'r1', source: 'text', text: { en: 'Drain hazard', hi: 'नाले का खतरा' } },
        ],
        unverifiedClaims: [],
        verificationQuestions: [{ en: 'Water depth?', hi: 'पानी की गहराई?' }],
        doNotActions: [{ en: 'Do not wade in water', hi: 'पानी में न चलें' }],
        steps: [
          {
            id: 's1',
            phase: 'immediate',
            title: { en: 'Move upstairs', hi: 'ऊपर जाएं' },
            detail: { en: 'Stay dry', hi: 'सुरक्षित रहें' },
          },
        ],
        ttsBriefingScript: { en: 'Move to higher ground.', hi: 'ऊंचे स्थान पर जाएं।' },
        changeSummary: {
          en: { escalated: [], resolved: [], newFindings: [] },
          hi: { escalated: [], resolved: [], newFindings: [] },
        },
      };

      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify(mockTriage),
      });

      const res = await request(app).post('/api/triage').send({
        text: 'Children stuck near school, roads blocked.',
        location: 'Andheri West, Mumbai',
      });

      expect(res.status).toBe(200);
      expect(res.body.triage.urgency).toBe('critical');
      expect(res.body.triage.observedFacts[0].source).toBe('text');
      expect(res.body.triage.callScript.en).toHaveLength(3);
    });

    it('POST /api/resources extracts deduplicated groundingChunks sources and preserves null verbatimPhone', async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: '```json\n{"summary":"BMC disaster resources found.","organizations":[{"name":"BMC Disaster Control","role":"Municipal flood response","contactNote":"Verify via official portal","verbatimPhone":null,"sourceUrl":null}]}\n```',
        candidates: [
          {
            groundingMetadata: {
              groundingChunks: [
                { web: { uri: 'https://dm.mcgm.gov.in', title: 'MCGM Disaster Management' } },
                { web: { uri: 'https://dm.mcgm.gov.in', title: 'Duplicate URL' } },
                { web: { uri: 'https://ndma.gov.in', title: 'NDMA Portal' } },
              ],
            },
          },
        ],
      });

      const res = await request(app).post('/api/resources').send({
        location: 'Andheri West, Mumbai',
        category: 'flood_disaster',
        language: 'en',
      });

      expect(res.status).toBe(200);
      expect(res.body.queryLocation).toBe('Andheri West, Mumbai');
      expect(res.body.sources).toHaveLength(2);
      expect(res.body.organizations[0].verbatimPhone).toBeNull();
      expect(res.body.organizations[0].sourceUrl).toBe('https://dm.mcgm.gov.in');
    });

    it('POST /api/transcribe and POST /api/tts return clean mocked payloads', async () => {
      mockGenerateContent.mockResolvedValueOnce({ text: '  पानी बहुत बढ़ गया है  ' });

      const transcribeRes = await request(app).post('/api/transcribe').send({
        audioBase64: 'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwH/',
        mimeType: 'audio/webm',
      });
      expect(transcribeRes.status).toBe(200);
      expect(transcribeRes.body.transcript).toBe('पानी बहुत बढ़ गया है');

      mockGenerateContent.mockResolvedValueOnce({
        candidates: [
          {
            content: {
              parts: [{ inlineData: { data: 'UklGRiQAAABXQVZFZm10IBAAAAABAAEA' } }],
            },
          },
        ],
      });

      const ttsRes = await request(app).post('/api/tts').send({
        text: 'Move children to higher ground immediately and call 112.',
        language: 'en',
      });
      expect(ttsRes.status).toBe(200);
      expect(ttsRes.body.mimeType).toBe('audio/wav');
      expect(ttsRes.body.audioBase64).toBeTruthy();
    });

    it('sanitizes upstream 403/429 errors and never leaks stack traces or API keys', async () => {
      mockGenerateContent.mockRejectedValueOnce(
        Object.assign(new Error(`PERMISSION_DENIED for key ${DUMMY_KEY}`), { status: 403 })
      );

      const err403 = await request(app).post('/api/triage').send({ text: 'Help needed' });
      expect(err403.status).toBe(403);
      expect(err403.body.code).toBe('API_KEY_ERROR');
      expect(JSON.stringify(err403.body)).not.toContain(DUMMY_KEY);
      expect(err403.body).not.toHaveProperty('stack');

      mockGenerateContent.mockRejectedValueOnce(
        Object.assign(new Error('RESOURCE_EXHAUSTED quota'), { status: 429 })
      );

      const err429 = await request(app).post('/api/resources').send({ location: 'Mumbai' });
      expect(err429.status).toBe(429);
      expect(err429.body.code).toBe('RATE_LIMITED');
      expect(err429.body).not.toHaveProperty('stack');
    });
  });
});

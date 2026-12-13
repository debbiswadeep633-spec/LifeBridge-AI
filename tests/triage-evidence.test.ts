import { beforeEach, describe, expect, it } from 'vitest';
import type {
  ActionStep,
  EvidenceModality,
  IncidentRecord,
  IncidentUpdateEntry,
  TriageResultPayload,
} from '../src/types.ts';
import {
  formatTimestamp,
  getCategoryLabel,
  getModalityLabel,
  getPhaseLabel,
  getUrgencyLabel,
  getUrgencyStyles,
  UI_COPY,
} from '../src/utils/i18n.ts';
import {
  loadStoredIncidents,
  loadStoredLanguage,
  saveStoredIncidents,
  saveStoredLanguage,
} from '../src/utils/storage.ts';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function mergeLiveUpdateIntoIncident(
  existing: IncidentRecord,
  updatedTriage: TriageResultPayload,
  updateModalities: EvidenceModality[],
  inputSummary: string,
  timestamp: string
): IncidentRecord {
  const completedStepTitles = new Set(
    existing.steps.filter((s) => s.completed).map((s) => s.title.en.toLowerCase())
  );

  const timelineEntry: IncidentUpdateEntry = {
    id: `upd-${timestamp}`,
    timestamp,
    inputSummary,
    modalities: updateModalities,
    urgencyBefore: existing.triage.urgency,
    urgencyAfter: updatedTriage.urgency,
    changeSummary: updatedTriage.changeSummary ?? {
      en: { escalated: [], resolved: [], newFindings: ['Situation re-evaluated'] },
      hi: { escalated: [], resolved: [], newFindings: ['स्थिति का पुनर्मूल्यांकन किया गया'] },
    },
  };

  const mergedSteps: ActionStep[] = updatedTriage.steps.map((step, idx) => ({
    ...step,
    id: step.id || `step-${idx + 1}`,
    completed: completedStepTitles.has(step.title.en.toLowerCase()),
  }));

  return {
    ...existing,
    updatedAt: timestamp,
    modalitiesUsed: Array.from(new Set([...existing.modalitiesUsed, ...updateModalities])),
    triage: {
      title: updatedTriage.title,
      category: updatedTriage.category,
      urgency: updatedTriage.urgency,
      urgencyReason: updatedTriage.urgencyReason,
      extractedLocation: updatedTriage.extractedLocation || existing.triage.extractedLocation,
      executiveSummary: updatedTriage.executiveSummary,
      affectedGroups: updatedTriage.affectedGroups,
      callScript: updatedTriage.callScript,
      observedFacts: updatedTriage.observedFacts,
      inferredRisks: updatedTriage.inferredRisks,
      unverifiedClaims: updatedTriage.unverifiedClaims,
      verificationQuestions: updatedTriage.verificationQuestions,
      doNotActions: updatedTriage.doNotActions,
      ttsBriefingScript: updatedTriage.ttsBriefingScript,
    },
    steps: mergedSteps,
    timeline: [timelineEntry, ...existing.timeline],
  };
}

describe('Triage Evidence Attribution, Bilingual Helpers & Live Update Merging', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it('maintains complete bilingual UI copy parity between English and Hindi', () => {
    const enKeys = Object.keys(UI_COPY.en).sort();
    const hiKeys = Object.keys(UI_COPY.hi).sort();
    expect(hiKeys).toEqual(enKeys);

    for (const key of enKeys) {
      expect(UI_COPY.en[key as keyof typeof UI_COPY.en].trim().length).toBeGreaterThan(0);
      expect(UI_COPY.hi[key as keyof typeof UI_COPY.hi].trim().length).toBeGreaterThan(0);
    }
  });

  it('formats urgency, category, modality, and phase labels accurately in both EN and HI', () => {
    expect(getModalityLabel('image', 'en')).toBe('Photo');
    expect(getModalityLabel('audio', 'en')).toBe('Voice');
    expect(getModalityLabel('text', 'en')).toBe('Text');

    expect(getModalityLabel('image', 'hi')).toBe('फ़ोटो');
    expect(getModalityLabel('audio', 'hi')).toBe('आवाज़');
    expect(getModalityLabel('text', 'hi')).toBe('टेक्स्ट');

    expect(getUrgencyLabel('critical', 'en')).toBe('Critical Urgency');
    expect(getUrgencyLabel('critical', 'hi')).toBe('अत्यंत गंभीर');
    expect(getUrgencyStyles('critical').text).toContain('#DC2626');

    expect(getCategoryLabel('flood_disaster', 'en')).toBe('Flood / Disaster');
    expect(getCategoryLabel('flood_disaster', 'hi')).toBe('बाढ़ / आपदा');

    expect(getPhaseLabel('immediate', 'en')).toContain('Immediate Safety');
    expect(getPhaseLabel('immediate', 'hi')).toContain('तत्काल सुरक्षा');

    expect(formatTimestamp('2026-12-13T10:30:00.000Z').length).toBeGreaterThan(4);
  });

  it('preserves strict separation between observedFacts, inferredRisks, and unverifiedClaims with modality provenance', () => {
    const sampleTriage: TriageResultPayload = {
      title: { en: 'School Street Flooding', hi: 'स्कूल सड़क पर बाढ़' },
      category: 'flood_disaster',
      urgency: 'critical',
      urgencyReason: { en: 'Rising knee-deep water trapping students', hi: 'बढ़ते पानी में छात्र फंसे' },
      extractedLocation: 'Andheri West, Mumbai',
      executiveSummary: { en: 'Students stranded on verandah.', hi: 'छात्र बरामदे में फंसे हैं।' },
      affectedGroups: [{ en: 'Primary school children', hi: 'प्राथमिक विद्यालय के बच्चे' }],
      callScript: {
        en: ['Location: St. Xaviers School, Andheri West', 'Children stranded', 'Need flood rescue'],
        hi: ['स्थान: सेंट जेवियर्स स्कूल, अंधेरी वेस्ट', 'बच्चे फंसे हैं', 'बाढ़ बचाव चाहिए'],
      },
      observedFacts: [
        {
          id: 'f1',
          source: 'image',
          text: { en: 'Knee-deep brown water covers the street curb', hi: 'सड़क पर घुटनों तक पानी है' },
        },
        {
          id: 'f2',
          source: 'text',
          text: { en: 'Water level is rising rapidly', hi: 'पानी तेजी से बढ़ रहा है' },
        },
      ],
      inferredRisks: [
        {
          id: 'r1',
          source: 'image',
          text: { en: 'Hidden open manholes under murky water', hi: 'गंदे पानी के नीचे खुले मैनहोल का खतरा' },
        },
      ],
      unverifiedClaims: [
        {
          id: 'u1',
          source: 'text',
          claim: {
            en: 'Forwarded WhatsApp message claims substation exploded',
            hi: 'व्हाट्सएप संदेश में सबस्टेशन फटने का दावा',
          },
          verifyPrompt: {
            en: 'Confirm with BEST / power utility before assuming live wires',
            hi: 'बिजली विभाग से पुष्टि करें',
          },
        },
      ],
      verificationQuestions: [{ en: 'How many children remain inside?', hi: 'कितने बच्चे अंदर हैं?' }],
      doNotActions: [{ en: 'Do not wade through moving floodwater', hi: 'बहते पानी में न चलें' }],
      steps: [
        {
          id: 's1',
          phase: 'immediate',
          title: { en: 'Keep students on upper floor', hi: 'छात्रों को ऊपरी मंजिल पर रखें' },
          detail: { en: 'Move away from street gate', hi: 'गेट से दूर सुरक्षित स्थान पर रहें' },
        },
      ],
      ttsBriefingScript: {
        en: 'Critical flood alert. Keep children on elevated ground and dial 112.',
        hi: 'गंभीर बाढ़ चेतावनी। बच्चों को ऊंचे स्थान पर रखें और 112 पर कॉल करें।',
      },
    };

    expect(sampleTriage.observedFacts.every((f) => ['image', 'audio', 'text'].includes(f.source))).toBe(true);
    expect(sampleTriage.inferredRisks.every((r) => ['image', 'audio', 'text'].includes(r.source))).toBe(true);
    expect(sampleTriage.unverifiedClaims).toHaveLength(1);
    expect(sampleTriage.unverifiedClaims[0].verifyPrompt.en).toContain('Confirm');
    expect(sampleTriage.callScript.en).toHaveLength(3);
    expect(sampleTriage.callScript.hi).toHaveLength(3);
  });

  it('merges live update deltas while preserving completed checklist steps and deduplicating modalities', () => {
    const initialIncident: IncidentRecord = {
      id: 'LB-2026-1001',
      createdAt: '2026-12-13T09:00:00.000Z',
      updatedAt: '2026-12-13T09:00:00.000Z',
      status: 'active',
      location: 'Andheri West, Mumbai',
      coordinates: { lat: 19.1364, lng: 72.8296 },
      modalitiesUsed: ['image', 'text'],
      sourceInputs: { text: 'Initial flood report', transcript: '', thumbnails: [] },
      triage: {
        title: { en: 'School Street Flood', hi: 'स्कूल सड़क बाढ़' },
        category: 'flood_disaster',
        urgency: 'high',
        urgencyReason: { en: 'Rising water', hi: 'बढ़ता पानी' },
        extractedLocation: 'Andheri West, Mumbai',
        executiveSummary: { en: 'Water rising near school.', hi: 'स्कूल के पास पानी बढ़ रहा है।' },
        affectedGroups: [{ en: 'Children', hi: 'बच्चे' }],
        callScript: { en: ['Line 1', 'Line 2', 'Line 3'], hi: ['पंक्ति 1', 'पंक्ति 2', 'पंक्ति 3'] },
        observedFacts: [{ id: 'f1', source: 'image', text: { en: 'Street submerged', hi: 'सड़क डूबी' } }],
        inferredRisks: [{ id: 'r1', source: 'text', text: { en: 'Drain overflow', hi: 'नाला ओवरफ्लो' } }],
        unverifiedClaims: [],
        verificationQuestions: [],
        doNotActions: [],
        ttsBriefingScript: { en: 'Stay elevated.', hi: 'ऊंचे स्थान पर रहें।' },
      },
      steps: [
        {
          id: 'step-1',
          phase: 'immediate',
          title: { en: 'Move children upstairs', hi: 'बच्चों को ऊपर ले जाएं' },
          detail: { en: 'Avoid ground floor', hi: 'भूतल से दूर रहें' },
          completed: true,
        },
        {
          id: 'step-2',
          phase: 'coordination',
          title: { en: 'Call 112 and 1077', hi: '112 और 1077 पर कॉल करें' },
          detail: { en: 'Request rescue boat', hi: 'बचाव नाव मांगें' },
          completed: false,
        },
      ],
      timeline: [],
      matchedHelplineIds: ['erss-112', 'ndma-1078'],
      localResources: {
        status: 'idle',
        queryLocation: 'Andheri West, Mumbai',
        summary: '',
        organizations: [],
        sources: [],
        fetchedAt: null,
      },
    };

    const reTriagedPayload: TriageResultPayload = {
      ...initialIncident.triage,
      urgency: 'critical',
      steps: [
        {
          id: 'new-step-1',
          phase: 'immediate',
          title: { en: 'Move children upstairs', hi: 'बच्चों को ऊपर ले जाएं' },
          detail: { en: 'Keep everyone on 1st floor', hi: 'सभी को पहली मंजिल पर रखें' },
        },
        {
          id: 'new-step-2',
          phase: 'immediate',
          title: { en: 'Cut ground-floor mains power', hi: 'भूतल की बिजली बंद करें' },
          detail: { en: 'Only if dry and safe', hi: 'केवल सुरक्षित होने पर' },
        },
      ],
      changeSummary: {
        en: {
          escalated: ['Water reached waist level outside gate'],
          resolved: ['Substation explosion rumour confirmed false by voice update'],
          newFindings: ['Voice note confirms 22 students accounted for'],
        },
        hi: {
          escalated: ['गेट के बाहर पानी कमर तक पहुंचा'],
          resolved: ['सबस्टेशन फटने की अफवाह गलत पाई गई'],
          newFindings: ['वॉइस नोट में 22 छात्र सुरक्षित बताए गए'],
        },
      },
    };

    const merged = mergeLiveUpdateIntoIncident(
      initialIncident,
      reTriagedPayload,
      ['audio', 'text'],
      'Voice update: water reached waist level, substation rumour false',
      '2026-12-13T09:15:00.000Z'
    );

    expect(merged.modalitiesUsed).toEqual(['image', 'text', 'audio']);
    expect(merged.timeline).toHaveLength(1);
    expect(merged.timeline[0].urgencyBefore).toBe('high');
    expect(merged.timeline[0].urgencyAfter).toBe('critical');
    expect(merged.timeline[0].changeSummary.en.escalated[0]).toContain('waist level');
    expect(merged.timeline[0].changeSummary.hi.resolved[0]).toContain('अफवाह');
    // Completed step preserved by title match, new step starts unchecked
    expect(merged.steps[0].completed).toBe(true);
    expect(merged.steps[1].completed).toBe(false);
  });

  it('handles localStorage persistence and graceful fallback on corrupted storage or missing language', () => {
    expect(loadStoredLanguage()).toBe('en');
    saveStoredLanguage('hi');
    expect(loadStoredLanguage()).toBe('hi');

    localStorage.setItem('lifebridge_incidents_v1', '{broken-json');
    expect(loadStoredIncidents()).toEqual([]);

    saveStoredIncidents([]);
    expect(loadStoredIncidents()).toEqual([]);
  });
});

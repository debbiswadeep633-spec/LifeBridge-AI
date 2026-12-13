import { describe, expect, it } from 'vitest';
import type { IncidentRecord } from '../src/types.ts';
import {
  buildCompactSmsText,
  buildFullDispatchReport,
  buildGoogleMapsPinUrl,
  buildSmsHref,
} from '../src/utils/dispatch.ts';

const MOCK_INCIDENT: IncidentRecord = {
  id: 'LB-2026-4410',
  createdAt: '2026-12-13T08:00:00.000Z',
  updatedAt: '2026-12-13T08:15:00.000Z',
  status: 'active',
  location: 'Andheri West, Mumbai, Maharashtra',
  coordinates: { lat: 19.136412, lng: 72.829634 },
  modalitiesUsed: ['image', 'audio', 'text'],
  sourceInputs: {
    text: 'Children stuck near school gate, water rising.',
    transcript: 'पानी तेजी से बढ़ रहा है।',
    thumbnails: [],
  },
  triage: {
    title: {
      en: 'Monsoon Flooding Outside Primary School',
      hi: 'प्राथमिक विद्यालय के बाहर मानसून बाढ़',
    },
    category: 'flood_disaster',
    urgency: 'critical',
    urgencyReason: {
      en: 'Rapidly rising water with children trapped near entrance',
      hi: 'प्रवेश द्वार के पास बच्चों के साथ तेजी से बढ़ता पानी',
    },
    extractedLocation: 'St. Xaviers School, Andheri West, Mumbai',
    executiveSummary: {
      en: 'Knee-deep rainwater blocks the road outside St. Xaviers Primary School with students waiting on the verandah.',
      hi: 'सेंट जेवियर्स प्राइमरी स्कूल के बाहर सड़क पर घुटनों तक पानी भरा है और छात्र बरामदे में इंतजार कर रहे हैं।',
    },
    affectedGroups: [{ en: 'Schoolchildren', hi: 'स्कूली बच्चे' }],
    callScript: {
      en: [
        'Emergency at St. Xaviers Primary School, Andheri West, Mumbai.',
        'Approximately 20 schoolchildren and parents are stranded by rising floodwater.',
        'Roads are blocked and we need flood rescue and safe evacuation support.',
      ],
      hi: [
        'सेंट जेवियर्स प्राइमरी स्कूल, अंधेरी वेस्ट, मुंबई में आपातकाल है।',
        'लगभग 20 स्कूली बच्चे और अभिभावक बढ़ते बाढ़ के पानी में फंसे हैं।',
        'सड़कें बंद हैं, हमें तुरंत बाढ़ बचाव सहायता चाहिए।',
      ],
    },
    observedFacts: [
      {
        id: 'f1',
        source: 'image',
        text: {
          en: 'Stalled auto-rickshaw visible in murky knee-deep water',
          hi: 'घुटनों तक गंदे पानी में बंद ऑटो-रिक्शा दिखाई दे रहा है',
        },
      },
      {
        id: 'f2',
        source: 'audio',
        text: {
          en: 'Caller reports water rising rapidly',
          hi: 'कॉलर ने पानी तेजी से बढ़ने की सूचना दी',
        },
      },
    ],
    inferredRisks: [
      {
        id: 'r1',
        source: 'image',
        text: {
          en: 'Submerged open drains and electrical poles nearby',
          hi: 'पानी में डूबे खुले नाले और पास के बिजली के खंभे',
        },
      },
    ],
    unverifiedClaims: [
      {
        id: 'u1',
        source: 'text',
        claim: {
          en: 'WhatsApp forward claims nearby power substation exploded',
          hi: 'व्हाट्सएप फॉरवर्ड में पास के बिजली सबस्टेशन के फटने का दावा',
        },
        verifyPrompt: {
          en: 'Verify directly with municipal electricity helpline before evacuating along road',
          hi: 'सड़क से निकलने से पहले बिजली विभाग से पुष्टि करें',
        },
      },
    ],
    verificationQuestions: [
      { en: 'Is dry drinking water available upstairs?', hi: 'क्या ऊपरी मंजिल पर पीने का पानी है?' },
    ],
    doNotActions: [
      { en: 'Do not allow children to walk through standing floodwater', hi: 'बच्चों को पानी में न चलने दें' },
    ],
    ttsBriefingScript: {
      en: 'Critical flood warning. Keep children elevated and call 112.',
      hi: 'गंभीर बाढ़ चेतावनी। बच्चों को ऊंचे स्थान पर रखें और 112 पर कॉल करें।',
    },
  },
  steps: [
    {
      id: 'step-1',
      phase: 'immediate',
      title: { en: 'Move children to elevated floor', hi: 'बच्चों को ऊंची मंजिल पर ले जाएं' },
      detail: { en: 'Keep everyone clear of street water', hi: 'सभी को सड़क के पानी से दूर रखें' },
      completed: true,
    },
    {
      id: 'step-2',
      phase: 'coordination',
      title: { en: 'Dial 112 and 1077 District EOC', hi: '112 और 1077 जिला नियंत्रण कक्ष को कॉल करें' },
      detail: { en: 'Read the 3-line call script calmly', hi: '3-पंक्ति कॉल स्क्रिप्ट शांति से पढ़ें' },
      completed: false,
    },
  ],
  timeline: [],
  matchedHelplineIds: ['erss-112', 'ndma-1078', 'childline-1098'],
  localResources: {
    status: 'idle',
    queryLocation: 'Andheri West, Mumbai',
    summary: '',
    organizations: [],
    sources: [],
    fetchedAt: null,
  },
};

describe('Dispatch Report & Low-Signal SMS Formatting', () => {
  it('formats Google Maps GPS pin URLs with 5 decimal places and returns null when missing', () => {
    expect(buildGoogleMapsPinUrl(MOCK_INCIDENT)).toBe(
      'https://maps.google.com/?q=19.13641,72.82963'
    );

    const noGps: IncidentRecord = { ...MOCK_INCIDENT, coordinates: null };
    expect(buildGoogleMapsPinUrl(noGps)).toBeNull();
  });

  it('builds compact low-signal SMS messages and valid sms: links in EN, HI, and Bilingual modes', () => {
    const enSms = buildCompactSmsText(MOCK_INCIDENT, 'en');
    expect(enSms).toContain('LIFEBridge ALERT');
    expect(enSms).toContain('Monsoon Flooding Outside Primary School');
    expect(enSms).toContain('https://maps.google.com/?q=19.13641,72.82963');
    expect(enSms).toContain('112');

    const hiSms = buildCompactSmsText(MOCK_INCIDENT, 'hi');
    expect(hiSms).toContain('LIFEBridge आपातकाल');
    expect(hiSms).toContain('प्राथमिक विद्यालय के बाहर मानसून बाढ़');
    expect(hiSms).toContain('मैप: https://maps.google.com/?q=19.13641,72.82963');

    const biSms = buildCompactSmsText(MOCK_INCIDENT, 'bilingual');
    expect(biSms).toContain('EN: Monsoon Flooding Outside Primary School');
    expect(biSms).toContain('HI: प्राथमिक विद्यालय के बाहर मानसून बाढ़');
    expect(biSms).toContain('GPS: https://maps.google.com/?q=19.13641,72.82963');

    const href = buildSmsHref(MOCK_INCIDENT, 'bilingual');
    expect(href.startsWith('sms:?body=')).toBe(true);
    expect(decodeURIComponent(href.slice('sms:?body='.length))).toBe(biSms);
  });

  it('generates structured English dispatch report with modality tags, rumours, checklist status, and helplines', () => {
    const report = buildFullDispatchReport(MOCK_INCIDENT, 'en');

    expect(report).toContain('LIFEBridge AI INCIDENT DISPATCH REPORT');
    expect(report).toContain('Incident ID: LB-2026-4410');
    expect(report).toContain('https://maps.google.com/?q=19.13641,72.82963');
    expect(report).toContain('[Photo] Stalled auto-rickshaw visible in murky knee-deep water');
    expect(report).toContain('[Voice] Caller reports water rising rapidly');
    expect(report).toContain('UNVERIFIED CLAIMS / RUMOURS');
    expect(report).toContain('ACTION CHECKLIST (1/2 COMPLETE)');
    expect(report).toContain('- [x] Move children to elevated floor');
    expect(report).toContain('- [ ] Dial 112 and 1077 District EOC');
    expect(report).toContain('112 — ERSS Unified National Emergency (112.gov.in)');
    expect(report).toContain('Disclaimer: AI-assisted triage report.');
  });

  it('generates structured Hindi dispatch report with Hindi modality tags and Devanagari sections', () => {
    const report = buildFullDispatchReport(MOCK_INCIDENT, 'hi');

    expect(report).toContain('LIFEBridge AI आपातकालीन डिस्पैच रिपोर्ट');
    expect(report).toContain('[फ़ोटो]');
    expect(report).toContain('[आवाज़]');
    expect(report).toContain('अफवाहें / अपुष्ट दावे');
    expect(report).toContain('कार्य सूची (1/2 पूर्ण)');
    expect(report).toContain('सत्यापित आधिकारिक भारतीय हेल्पलाइन');
  });

  it('combines both English and Hindi reports cleanly in Bilingual (EN + HI) mode', () => {
    const report = buildFullDispatchReport(MOCK_INCIDENT, 'bilingual');

    expect(report).toContain('LIFEBridge AI INCIDENT DISPATCH REPORT');
    expect(report).toContain('----------------------------------------');
    expect(report).toContain('LIFEBridge AI आपातकालीन डिस्पैच रिपोर्ट');
  });
});

import { OFFICIAL_INDIA_HELPLINES } from '../data/helplines.ts';
import type { DispatchLanguage, IncidentRecord } from '../types.ts';
import { formatTimestamp, getCategoryLabel, getModalityLabel, getUrgencyLabel } from './i18n.ts';

export function buildGoogleMapsPinUrl(incident: IncidentRecord): string | null {
  if (!incident.coordinates) return null;
  const { lat, lng } = incident.coordinates;
  return `https://maps.google.com/?q=${lat.toFixed(5)},${lng.toFixed(5)}`;
}

export function buildCompactSmsText(
  incident: IncidentRecord,
  mode: DispatchLanguage
): string {
  const pin = buildGoogleMapsPinUrl(incident);
  const loc = incident.location || incident.triage.extractedLocation || 'Location unconfirmed';
  const helplines = OFFICIAL_INDIA_HELPLINES.filter((h) =>
    incident.matchedHelplineIds.includes(h.id)
  )
    .slice(0, 3)
    .map((h) => h.number)
    .join(', ');

  if (mode === 'hi') {
    return [
      `[LIFEBridge आपातकाल | ${getUrgencyLabel(incident.triage.urgency, 'hi')}]`,
      `${incident.triage.title.hi}`,
      `स्थान: ${loc}`,
      pin ? `मैप: ${pin}` : '',
      `सारांश: ${incident.triage.executiveSummary.hi}`,
      `मदद नंबर: ${helplines || '112'}`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (mode === 'bilingual') {
    return [
      `[LIFEBridge CRISIS | ${incident.triage.urgency.toUpperCase()}]`,
      `EN: ${incident.triage.title.en}`,
      `HI: ${incident.triage.title.hi}`,
      `Loc: ${loc}`,
      pin ? `GPS: ${pin}` : '',
      `Call: ${helplines || '112, 108'}`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `[LIFEBridge ALERT | ${getUrgencyLabel(incident.triage.urgency, 'en')}]`,
    `${incident.triage.title.en}`,
    `Location: ${loc}`,
    pin ? `Map: ${pin}` : '',
    `Summary: ${incident.triage.executiveSummary.en}`,
    `Helplines: ${helplines || '112'}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildSmsHref(incident: IncidentRecord, mode: DispatchLanguage): string {
  const body = buildCompactSmsText(incident, mode);
  return `sms:?body=${encodeURIComponent(body)}`;
}

export function buildFullDispatchReport(
  incident: IncidentRecord,
  mode: DispatchLanguage
): string {
  const pin = buildGoogleMapsPinUrl(incident);
  const loc = incident.location || incident.triage.extractedLocation || 'Not specified';
  const matchedHelplines = OFFICIAL_INDIA_HELPLINES.filter((h) =>
    incident.matchedHelplineIds.includes(h.id)
  );
  const completedCount = incident.steps.filter((s) => s.completed).length;

  const formatLangBlock = (lang: 'en' | 'hi'): string => {
    const isHi = lang === 'hi';
    const facts = incident.triage.observedFacts
      .map((f) => `- [${getModalityLabel(f.source, lang)}] ${f.text[lang]}`)
      .join('\n');
    const risks = incident.triage.inferredRisks
      .map((r) => `- [${getModalityLabel(r.source, lang)}] ${r.text[lang]}`)
      .join('\n');
    const rumours = incident.triage.unverifiedClaims
      .map((c) => `- ${c.claim[lang]} (${isHi ? 'पुष्टि करें' : 'Verify'}: ${c.verifyPrompt[lang]})`)
      .join('\n');
    const actions = incident.steps
      .map((s) => `- [${s.completed ? 'x' : ' '}] ${s.title[lang]}: ${s.detail[lang]}`)
      .join('\n');
    const helplinesList = matchedHelplines
      .map((h) => `- ${h.number} — ${h.name[lang]} (${h.portalLabel})`)
      .join('\n');

    return [
      `=== ${isHi ? 'LIFEBridge AI आपातकालीन डिस्पैच रिपोर्ट' : 'LIFEBridge AI INCIDENT DISPATCH REPORT'} ===`,
      `${isHi ? 'रिपोर्ट ID' : 'Incident ID'}: ${incident.id} | ${isHi ? 'समय' : 'Logged'}: ${formatTimestamp(incident.updatedAt)}`,
      `${isHi ? 'श्रेणी' : 'Category'}: ${getCategoryLabel(incident.triage.category, lang)} | ${isHi ? 'गंभीरता' : 'Urgency'}: ${getUrgencyLabel(incident.triage.urgency, lang)}`,
      `${isHi ? 'शीर्षक' : 'Title'}: ${incident.triage.title[lang]}`,
      `${isHi ? 'स्थान' : 'Location'}: ${loc}${pin ? ` (${pin})` : ''}`,
      '',
      `${isHi ? 'स्थिति सारांश' : 'SITUATION SUMMARY'}:`,
      incident.triage.executiveSummary[lang],
      '',
      `${isHi ? '112 / 108 कॉल स्क्रिप्ट' : '112 / 108 OPERATOR SCRIPT'}:`,
      ...incident.triage.callScript[lang].map((line, i) => `${i + 1}. ${line}`),
      '',
      `${isHi ? 'प्रत्यक्ष तथ्य (स्रोत सहित)' : 'OBSERVED FACTS (WITH EVIDENCE SOURCE)'}:`,
      facts || (isHi ? '- कोई प्रत्यक्ष तथ्य दर्ज नहीं' : '- None recorded'),
      '',
      `${isHi ? 'अनुमानित जोखिम (AI द्वारा — अपुष्ट)' : 'AI-INFERRED RISKS (UNVERIFIED ASSESSMENT)'}:`,
      risks || (isHi ? '- कोई अतिरिक्त जोखिम नहीं' : '- None recorded'),
      ...(rumours
        ? [
            '',
            `${isHi ? 'अफवाहें / अपुष्ट दावे (कृपया पुष्टि करें)' : 'UNVERIFIED CLAIMS / RUMOURS (CONFIRM ON-GROUND)'}:`,
            rumours,
          ]
        : []),
      '',
      `${isHi ? `कार्य सूची (${completedCount}/${incident.steps.length} पूर्ण)` : `ACTION CHECKLIST (${completedCount}/${incident.steps.length} COMPLETE)`}:`,
      actions,
      '',
      `${isHi ? 'सत्यापित आधिकारिक भारतीय हेल्पलाइन' : 'VERIFIED OFFICIAL INDIA HELPLINES'}:`,
      helplinesList,
      '',
      isHi
        ? 'अस्वीकरण: यह रिपोर्ट AI-सहायता प्राप्त है। अपुष्ट जोखिमों और स्थानीय विवरणों की मौके पर पुष्टि करें।'
        : 'Disclaimer: AI-assisted triage report. Verify inferred risks and unconfirmed details on-site before acting.',
    ].join('\n');
  };

  if (mode === 'bilingual') {
    return `${formatLangBlock('en')}\n\n----------------------------------------\n\n${formatLangBlock('hi')}`;
  }
  return formatLangBlock(mode);
}

export function downloadIncidentJson(incident: IncidentRecord): void {
  const blob = new Blob([JSON.stringify(incident, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${incident.id.toLowerCase()}-lifebridge-report.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

import type {
  ActionPhase,
  EvidenceModality,
  IncidentCategory,
  Language,
  UrgencyLevel,
} from '../types.ts';

export const UI_COPY = {
  en: {
    brand: 'LIFEBridge AI',
    newIncident: 'New Incident',
    directory: 'India Helplines',
    historyTitle: 'Incident Log',
    searchHistory: 'Search incidents...',
    allUrgencies: 'All',
    noIncidents: 'No incidents logged yet.',
    noIncidentsHint: 'Submit a crisis report or try a sample scenario to begin triage.',
    intakeHeading: 'Turn messy crisis reports into verified action',
    intakeSubheading:
      'Enter text in English, Hindi, or Hinglish, attach photos or screenshots, or record a voice note. LIFEBridge AI separates observed facts from rumours and connects you to verified India emergency services.',
    describeLabel: 'What is happening?',
    describePlaceholder:
      'Describe the situation in English, Hindi, or Hinglish (e.g., "Children are stuck near the school, roads are blocked and water levels are rising...")',
    locationLabel: 'Location or landmark (optional)',
    locationPlaceholder: 'e.g., Andheri West, Mumbai or NH-16 Howrah',
    useGps: 'Use GPS',
    gpsCapturing: 'Locating...',
    gpsCaptured: 'GPS pinned',
    photosLabel: 'Photos or screenshots',
    addPhotos: 'Upload / Capture Photo',
    photoHint: 'Up to 4 images · auto-compressed to 1280px JPEG',
    voiceLabel: 'Voice message (Hindi / English)',
    recordVoice: 'Record Voice',
    stopRecording: 'Stop Recording',
    uploadAudio: 'Upload Audio',
    audioReady: 'Voice note attached',
    clearAudio: 'Remove',
    analyzeBtn: 'Analyze Crisis',
    analyzingBtn: 'Analyzing...',
    samplesHeading: 'Try a sample scenario',
    samplesNote: 'Uses bundled local photographs for offline-safe multimodal testing',
    loadSample: 'Load & Review',
    runSampleNow: 'Run Now',
    tabOverview: 'Situation Brief',
    tabActions: 'Action Plan',
    tabResources: '112 Script & Help',
    tabReport: 'Dispatch Report',
    addLiveUpdate: '+ Add Live Update',
    markResolved: 'Mark Resolved',
    reopenIncident: 'Reopen Active',
    activeStatus: 'Active',
    resolvedStatus: 'Resolved',
    observedFacts: 'Directly Observed Facts',
    inferredRisks: 'AI-Inferred Risks (Unverified)',
    unverifiedClaims: 'Rumours & Unverified Claims',
    verifyOnGround: 'Verify on-site:',
    verificationChecklist: 'Confirm Before Dispatch',
    doNotTitle: 'Critical Safety Cautions (Do Not)',
    playBriefing: 'Play Spoken Briefing',
    pauseBriefing: 'Pause Briefing',
    loadingBriefing: 'Generating audio...',
    callScriptTitle: 'Operator-Ready 112 / 108 Call Script',
    callScriptSubtitle: 'Read these 3 lines calmly when the emergency operator answers:',
    copyScript: 'Copy Script',
    tier1Title: 'Verified Official India Helplines',
    tier1Subtitle: 'Deterministic official government numbers · Tap to dial',
    tier2Title: 'Live Web-Grounded Local Support',
    tier2Subtitle: 'Verified via Google Search · Only verbatim numbers shown · Confirm via official link',
    searchLocalPlaceholder: 'Enter city, district, or area...',
    searchLocalBtn: 'Search Local Aid',
    searchingLocal: 'Searching verified local services...',
    dispatchHeading: 'Structured Incident Dispatch Report',
    copyWhatsApp: 'Copy for WhatsApp',
    sendSms: '1-Tap SMS',
    copyFull: 'Copy Full Text',
    downloadJson: 'Download JSON',
    printPdf: 'Print / PDF',
    copied: 'Copied to clipboard',
    fallbackTitle: 'AI triage is temporarily unavailable — take immediate emergency action',
    fallbackSubtitle:
      'Do not wait for automated analysis in a life-threatening emergency. Dial an official verified India helpline below or retry analysis.',
    retryBtn: 'Retry Analysis',
    updateDrawerTitle: 'Log Live Incident Update',
    updateDrawerDesc:
      'Add new text, a fresh photo, or a voice note. Gemini will re-triage with prior context and highlight what escalated or resolved.',
    submitUpdate: 'Re-Triage with Update',
    cancel: 'Cancel',
    whatChanged: 'Latest Update Delta',
    escalated: 'Escalated',
    resolved: 'Resolved',
    newFindings: 'New Findings',
    timelineHeading: 'Live Incident Timeline',
    directoryHeading: 'Official India Emergency Helpline Directory',
    directorySubheading:
      'Verified national emergency numbers accessible offline at any time. Never rely on unverified forwarded numbers during a crisis.',
  },
  hi: {
    brand: 'LIFEBridge AI',
    newIncident: 'नई घटना',
    directory: 'आपातकालीन नंबर',
    historyTitle: 'घटना इतिहास',
    searchHistory: 'घटनाएं खोजें...',
    allUrgencies: 'सभी',
    noIncidents: 'अभी कोई घटना दर्ज नहीं है।',
    noIncidentsHint: 'संकट रिपोर्ट दर्ज करें या परीक्षण के लिए नीचे दिया गया उदाहरण चुनें।',
    intakeHeading: 'बिखरी आपातकालीन जानकारी को सटीक कार्रवाई में बदलें',
    intakeSubheading:
      'हिन्दी, अंग्रेज़ी या हिंग्लिश में संदेश लिखें, फ़ोटो/स्क्रीनशॉट जोड़ें या आवाज़ रिकॉर्ड करें। LIFEBridge AI तथ्यों को अफवाहों से अलग कर सत्यापित भारतीय सेवाओं से जोड़ता है।',
    describeLabel: 'क्या स्थिति है?',
    describePlaceholder:
      'स्थिति का विवरण हिन्दी, अंग्रेज़ी या हिंग्लिश में लिखें (जैसे: "स्कूल के पास बच्चे फंसे हैं, सड़कें बंद हैं और पानी लगातार बढ़ रहा है...")',
    locationLabel: 'स्थान या लैंडमार्क (वैकल्पिक)',
    locationPlaceholder: 'जैसे: अंधेरी वेस्ट, मुंबई या कोना एक्सप्रेसवे, हावड़ा',
    useGps: 'GPS जोड़ें',
    gpsCapturing: 'लोकेशन ले रहे हैं...',
    gpsCaptured: 'GPS जुड़ा',
    photosLabel: 'फ़ोटो या स्क्रीनशॉट',
    addPhotos: 'फ़ोटो चुनें / खींचें',
    photoHint: 'अधिकतम 4 फ़ोटो · 1280px JPEG में स्वतः संपीड़ित',
    voiceLabel: 'वॉइस संदेश (हिन्दी / अंग्रेज़ी)',
    recordVoice: 'आवाज़ रिकॉर्ड करें',
    stopRecording: 'रिकॉर्डिंग रोकें',
    uploadAudio: 'ऑडियो अपलोड करें',
    audioReady: 'वॉइस नोट संलग्न है',
    clearAudio: 'हटाएं',
    analyzeBtn: 'संकट विश्लेषण करें',
    analyzingBtn: 'विश्लेषण जारी...',
    samplesHeading: 'त्वरित परीक्षण उदाहरण',
    samplesNote: 'स्थानीय सुरक्षित फ़ोटो के साथ पूर्ण मल्टीमॉडल परीक्षण',
    loadSample: 'लोड करें',
    runSampleNow: 'अभी चलाएं',
    tabOverview: 'स्थिति सारांश',
    tabActions: 'कार्य योजना',
    tabResources: '112 स्क्रिप्ट व सहायता',
    tabReport: 'डिस्पैच रिपोर्ट',
    addLiveUpdate: '+ लाइव अपडेट जोड़ें',
    markResolved: 'सुलझा चिह्नित करें',
    reopenIncident: 'सक्रिय करें',
    activeStatus: 'सक्रिय',
    resolvedStatus: 'सुलझा हुआ',
    observedFacts: 'प्रत्यक्ष देखे गए तथ्य',
    inferredRisks: 'AI द्वारा अनुमानित जोखिम (अपुष्ट)',
    unverifiedClaims: 'अफवाहें और अपुष्ट दावे',
    verifyOnGround: 'मौके पर पुष्टि करें:',
    verificationChecklist: 'सहायता बुलाने से पहले जांचें',
    doNotTitle: 'महत्वपूर्ण सुरक्षा सावधानियां (क्या न करें)',
    playBriefing: 'सुरक्षा ब्रीफिंग सुनें',
    pauseBriefing: 'रोकें',
    loadingBriefing: 'ऑडियो बन रहा है...',
    callScriptTitle: '112 / 108 ऑपरेटर कॉल स्क्रिप्ट',
    callScriptSubtitle: 'आपातकालीन ऑपरेटर के कॉल उठाने पर ये 3 पंक्तियां शांति से पढ़ें:',
    copyScript: 'स्क्रिप्ट कॉपी करें',
    tier1Title: 'सत्यापित आधिकारिक भारतीय हेल्पलाइन',
    tier1Subtitle: 'आधिकारिक सरकारी नंबर · कॉल करने के लिए टैप करें',
    tier2Title: 'लाइव वेब-आधारित स्थानीय सहायता',
    tier2Subtitle: 'Google Search से सत्यापित · केवल मूल स्रोतों के नंबर · आधिकारिक लिंक जांचें',
    searchLocalPlaceholder: 'शहर, जिला या क्षेत्र लिखें...',
    searchLocalBtn: 'स्थानीय मदद खोजें',
    searchingLocal: 'स्थानीय सहायता खोजी जा रही है...',
    dispatchHeading: 'संगठित आपातकालीन डिस्पैच रिपोर्ट',
    copyWhatsApp: 'WhatsApp के लिए कॉपी',
    sendSms: '1-टैप SMS',
    copyFull: 'पूरी रिपोर्ट कॉपी',
    downloadJson: 'JSON डाउनलोड',
    printPdf: 'प्रिंट / PDF',
    copied: 'क्लिपबोर्ड पर कॉपी हो गया',
    fallbackTitle: 'AI विश्लेषण अभी उपलब्ध नहीं है — तुरंत आधिकारिक मदद लें',
    fallbackSubtitle:
      'आपातकाल में स्वचालित विश्लेषण की प्रतीक्षा न करें। नीचे दिए गए सत्यापित भारतीय हेल्पलाइन नंबर पर कॉल करें या पुनः प्रयास करें।',
    retryBtn: 'पुनः प्रयास करें',
    updateDrawerTitle: 'लाइव घटना अपडेट जोड़ें',
    updateDrawerDesc:
      'नया टेक्स्ट, नई फ़ोटो या वॉइस नोट जोड़ें। Gemini पिछले संदर्भ के साथ स्थिति का पुनर्मूल्यांकन कर बदलाव दिखाएगा।',
    submitUpdate: 'अपडेट के साथ पुनर्मूल्यांकन करें',
    cancel: 'रद्द करें',
    whatChanged: 'नवीनतम अपडेट बदलाव',
    escalated: 'बढ़ा हुआ जोखिम',
    resolved: 'सुलझा हुआ',
    newFindings: 'नई जानकारी',
    timelineHeading: 'लाइव घटना समयरेखा',
    directoryHeading: 'आधिकारिक भारतीय आपातकालीन हेल्पलाइन निर्देशिका',
    directorySubheading:
      'किसी भी समय ऑफ़लाइन उपलब्ध सत्यापित राष्ट्रीय आपातकालीन नंबर। संकट के समय अपुष्ट फॉरवर्ड नंबरों पर भरोसा न करें।',
  },
} as const;

export function getUrgencyLabel(urgency: UrgencyLevel, lang: Language): string {
  const map: Record<UrgencyLevel, { en: string; hi: string }> = {
    critical: { en: 'Critical Urgency', hi: 'अत्यंत गंभीर' },
    high: { en: 'High Urgency', hi: 'उच्च प्राथमिकता' },
    moderate: { en: 'Moderate Urgency', hi: 'मध्यम प्राथमिकता' },
    low: { en: 'Low / Advisory', hi: 'सामान्य / सलाह' },
  };
  return map[urgency][lang];
}

export function getUrgencyStyles(urgency: UrgencyLevel): {
  text: string;
  bg: string;
  border: string;
} {
  switch (urgency) {
    case 'critical':
      return {
        text: 'text-[#DC2626]',
        bg: 'bg-[#FEF2F2]',
        border: 'border-[#FECACA]',
      };
    case 'high':
      return {
        text: 'text-[#B45309]',
        bg: 'bg-[#FFFBEB]',
        border: 'border-[#FDE68A]',
      };
    case 'moderate':
      return {
        text: 'text-[#0369A1]',
        bg: 'bg-[#F0F9FF]',
        border: 'border-[#BAE6FD]',
      };
    case 'low':
    default:
      return {
        text: 'text-[#15803D]',
        bg: 'bg-[#F0FDF4]',
        border: 'border-[#BBF7D0]',
      };
  }
}

export function getCategoryLabel(category: IncidentCategory, lang: Language): string {
  const map: Record<IncidentCategory, { en: string; hi: string }> = {
    flood_disaster: { en: 'Flood / Disaster', hi: 'बाढ़ / आपदा' },
    medical_emergency: { en: 'Medical Emergency', hi: 'चिकित्सा आपातकाल' },
    road_accident: { en: 'Road Accident', hi: 'सड़क दुर्घटना' },
    fire_gas_leak: { en: 'Fire / Gas Leak', hi: 'आग / गैस रिसाव' },
    missing_person: { en: 'Missing Person', hi: 'लापता व्यक्ति' },
    food_shelter: { en: 'Food / Shelter', hi: 'भोजन / आश्रय' },
    public_safety: { en: 'Public Safety', hi: 'जन सुरक्षा' },
  };
  return map[category][lang];
}

export function getModalityLabel(source: EvidenceModality, lang: Language): string {
  const map: Record<EvidenceModality, { en: string; hi: string }> = {
    image: { en: 'Photo', hi: 'फ़ोटो' },
    audio: { en: 'Voice', hi: 'आवाज़' },
    text: { en: 'Text', hi: 'टेक्स्ट' },
  };
  return map[source][lang];
}

export function getPhaseLabel(phase: ActionPhase, lang: Language): string {
  const map: Record<ActionPhase, { en: string; hi: string }> = {
    immediate: { en: '01. Immediate Safety (0–5 min)', hi: '01. तत्काल सुरक्षा (0–5 मिनट)' },
    coordination: { en: '02. Coordination & Aid (5–30 min)', hi: '02. समन्वय और सहायता (5–30 मिनट)' },
    followup: { en: '03. Follow-Up & Documentation', hi: '03. अनुवर्ती कार्रवाई और दस्तावेज़ीकरण' },
  };
  return map[phase][lang];
}

export function formatTimestamp(iso: string): string {
  try {
    const date = new Date(iso);
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return iso;
  }
}

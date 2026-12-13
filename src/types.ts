export type Language = 'en' | 'hi';
export type DispatchLanguage = 'en' | 'hi' | 'bilingual';

export type UrgencyLevel = 'critical' | 'high' | 'moderate' | 'low';

export type IncidentCategory =
  | 'flood_disaster'
  | 'medical_emergency'
  | 'road_accident'
  | 'fire_gas_leak'
  | 'missing_person'
  | 'food_shelter'
  | 'public_safety';

export type EvidenceModality = 'image' | 'audio' | 'text';

export interface LocalizedText {
  en: string;
  hi: string;
}

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface AttributedEvidenceItem {
  id: string;
  text: LocalizedText;
  source: EvidenceModality;
}

export interface UnverifiedClaimItem {
  id: string;
  claim: LocalizedText;
  source: EvidenceModality;
  verifyPrompt: LocalizedText;
}

export type ActionPhase = 'immediate' | 'coordination' | 'followup';

export interface ActionStep {
  id: string;
  phase: ActionPhase;
  title: LocalizedText;
  detail: LocalizedText;
  completed: boolean;
}

export interface LocalizedChangeList {
  escalated: string[];
  resolved: string[];
  newFindings: string[];
}

export interface ChangeSummary {
  en: LocalizedChangeList;
  hi: LocalizedChangeList;
}

export interface IncidentUpdateEntry {
  id: string;
  timestamp: string;
  inputSummary: string;
  modalities: EvidenceModality[];
  urgencyBefore: UrgencyLevel;
  urgencyAfter: UrgencyLevel;
  changeSummary: ChangeSummary;
}

export interface GroundedOrganization {
  name: string;
  role: string;
  contactNote: string;
  verbatimPhone: string | null;
  sourceUrl: string | null;
}

export interface GroundedSource {
  title: string;
  uri: string;
}

export interface GroundedLocalResources {
  status: 'idle' | 'loading' | 'ready' | 'error';
  queryLocation: string;
  summary: string;
  organizations: GroundedOrganization[];
  sources: GroundedSource[];
  fetchedAt: string | null;
  errorMessage?: string;
}

export interface OfficialHelpline {
  id: string;
  number: string;
  name: LocalizedText;
  scope: LocalizedText;
  categories: IncidentCategory[];
  portalUrl: string;
  portalLabel: string;
  availability: LocalizedText;
  tier1Fallback?: boolean;
}

export interface StoredImageAttachment {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
}

export interface TriageResultPayload {
  title: LocalizedText;
  category: IncidentCategory;
  urgency: UrgencyLevel;
  urgencyReason: LocalizedText;
  extractedLocation: string;
  executiveSummary: LocalizedText;
  affectedGroups: LocalizedText[];
  callScript: {
    en: string[];
    hi: string[];
  };
  observedFacts: AttributedEvidenceItem[];
  inferredRisks: AttributedEvidenceItem[];
  unverifiedClaims: UnverifiedClaimItem[];
  verificationQuestions: LocalizedText[];
  doNotActions: LocalizedText[];
  steps: Omit<ActionStep, 'completed'>[];
  ttsBriefingScript: LocalizedText;
  changeSummary?: ChangeSummary;
}

export interface IncidentRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: 'active' | 'resolved';
  location: string;
  coordinates: Coordinates | null;
  modalitiesUsed: EvidenceModality[];
  sourceInputs: {
    text: string;
    transcript: string;
    thumbnails: string[];
  };
  triage: Omit<TriageResultPayload, 'steps' | 'changeSummary'>;
  steps: ActionStep[];
  timeline: IncidentUpdateEntry[];
  matchedHelplineIds: string[];
  localResources: GroundedLocalResources;
}

export interface SampleScenario {
  id: string;
  label: LocalizedText;
  tagline: LocalizedText;
  category: IncidentCategory;
  location: string;
  coordinates: Coordinates;
  text: string;
  imagePath: string;
  imageName: string;
}

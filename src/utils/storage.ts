import type { IncidentRecord, Language } from '../types.ts';

const INCIDENTS_KEY = 'lifebridge_incidents_v1';
const LANGUAGE_KEY = 'lifebridge_lang_v1';
const MAX_STORED_INCIDENTS = 25;

export function loadStoredIncidents(): IncidentRecord[] {
  try {
    const raw = localStorage.getItem(INCIDENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as IncidentRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredIncidents(incidents: IncidentRecord[]): void {
  const trimmed = incidents.slice(0, MAX_STORED_INCIDENTS);
  try {
    localStorage.setItem(INCIDENTS_KEY, JSON.stringify(trimmed));
  } catch {
    // If localStorage quota is tight, strip thumbnails from older incidents and retry
    const slim = trimmed.map((inc, index) =>
      index > 4
        ? {
            ...inc,
            sourceInputs: { ...inc.sourceInputs, thumbnails: [] },
          }
        : inc
    );
    try {
      localStorage.setItem(INCIDENTS_KEY, JSON.stringify(slim));
    } catch {
      // Ignore persistent quota errors gracefully
    }
  }
}

export function loadStoredLanguage(): Language {
  try {
    const val = localStorage.getItem(LANGUAGE_KEY);
    return val === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

export function saveStoredLanguage(lang: Language): void {
  try {
    localStorage.setItem(LANGUAGE_KEY, lang);
  } catch {
    // Ignore storage write errors
  }
}

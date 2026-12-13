import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  Loader2,
  MessageSquare,
  Pause,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { OFFICIAL_INDIA_HELPLINES } from '../data/helplines.ts';
import type {
  ActionPhase,
  DispatchLanguage,
  IncidentRecord,
  Language,
} from '../types.ts';
import { generateTtsBriefingApi } from '../utils/api.ts';
import {
  buildFullDispatchReport,
  buildGoogleMapsPinUrl,
  buildSmsHref,
  downloadIncidentJson,
} from '../utils/dispatch.ts';
import {
  formatTimestamp,
  getCategoryLabel,
  getModalityLabel,
  getPhaseLabel,
  getUrgencyLabel,
  getUrgencyStyles,
  UI_COPY,
} from '../utils/i18n.ts';
import { EmergencyFallbackBanner } from './EmergencyFallbackBanner.tsx';
import { LiveUpdateDrawer, type LiveUpdatePayload } from './LiveUpdateDrawer.tsx';

type TriageTab = 'overview' | 'actions' | 'resources' | 'report';

interface TriageWorkspaceProps {
  incident: IncidentRecord;
  language: Language;
  isUpdating: boolean;
  updateError: string | null;
  onToggleStep: (incidentId: string, stepId: string) => void;
  onToggleResolved: (incidentId: string) => void;
  onSubmitLiveUpdate: (incidentId: string, payload: LiveUpdatePayload) => Promise<void>;
  onSearchLocalResources: (incidentId: string, locationQuery: string) => Promise<void>;
  onCopySuccess: (message: string) => void;
}

export function TriageWorkspace({
  incident,
  language,
  isUpdating,
  updateError,
  onToggleStep,
  onToggleResolved,
  onSubmitLiveUpdate,
  onSearchLocalResources,
  onCopySuccess,
}: TriageWorkspaceProps) {
  const t = UI_COPY[language];
  const [activeTab, setActiveTab] = useState<TriageTab>('overview');
  const [showUpdateDrawer, setShowUpdateDrawer] = useState(false);
  const [dispatchLang, setDispatchLang] = useState<DispatchLanguage>(language);
  const [localSearchInput, setLocalSearchInput] = useState(
    incident.location || incident.triage.extractedLocation || ''
  );

  // Spoken TTS briefing state (cached per incident + language in memory)
  const [ttsCache, setTtsCache] = useState<Record<string, string>>({});
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsPlaying, setTtsPlaying] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setLocalSearchInput(incident.location || incident.triage.extractedLocation || '');
    setShowUpdateDrawer(false);
    // Stop playing audio when switching incidents
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setTtsPlaying(false);
    setTtsError(null);
  }, [incident.id]);

  useEffect(() => {
    setDispatchLang(language);
  }, [language]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  const urgencyStyle = getUrgencyStyles(incident.triage.urgency);
  const completedSteps = incident.steps.filter((s) => s.completed).length;
  const matchedHelplines = OFFICIAL_INDIA_HELPLINES.filter((h) =>
    incident.matchedHelplineIds.includes(h.id)
  );
  const latestUpdate = incident.timeline[0] ?? null;
  const mapsPinUrl = buildGoogleMapsPinUrl(incident);

  // Subtle unboxed provenance line (Safeguard #3)
  const fusedModalitiesLabel = incident.modalitiesUsed
    .map((m) => getModalityLabel(m, language))
    .join(' · ');
  const verifiedSourceCount = incident.localResources.sources.length;
  const provenanceLine =
    language === 'hi'
      ? `स्रोत संयोजन: ${fusedModalitiesLabel || 'टेक्स्ट'} · ${
          incident.localResources.status === 'loading'
            ? 'स्थानीय वेब स्रोत खोजे जा रहे हैं'
            : `${verifiedSourceCount} वेब-आधारित स्रोत सत्यापित`
        }`
      : `Fused: ${fusedModalitiesLabel || 'Text'} · ${
          incident.localResources.status === 'loading'
            ? 'Searching web-grounded sources...'
            : `${verifiedSourceCount} web-grounded ${
                verifiedSourceCount === 1 ? 'source' : 'sources'
              } verified`
        }`;

  const copyToClipboard = async (content: string, confirmation?: string) => {
    try {
      await navigator.clipboard.writeText(content);
      onCopySuccess(confirmation || t.copied);
    } catch {
      onCopySuccess(language === 'hi' ? 'कॉपी नहीं हो सका' : 'Clipboard copy unavailable');
    }
  };

  const handlePlayBriefing = async () => {
    setTtsError(null);
    const cacheKey = `${incident.id}:${language}`;

    if (ttsPlaying && audioRef.current) {
      audioRef.current.pause();
      setTtsPlaying(false);
      return;
    }

    const playDataUrl = (dataUrl: string) => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(dataUrl);
      audio.onended = () => setTtsPlaying(false);
      audio.onerror = () => {
        setTtsPlaying(false);
        setTtsError('Audio playback failed in this browser.');
      };
      audioRef.current = audio;
      audio
        .play()
        .then(() => setTtsPlaying(true))
        .catch(() => {
          setTtsPlaying(false);
          setTtsError('Click Play again to start audio playback.');
        });
    };

    if (ttsCache[cacheKey]) {
      playDataUrl(ttsCache[cacheKey]);
      return;
    }

    setTtsLoading(true);
    try {
      const script =
        incident.triage.ttsBriefingScript?.[language] ||
        incident.triage.executiveSummary[language];
      const { audioBase64, mimeType } = await generateTtsBriefingApi(script, language);
      const dataUrl = `data:${mimeType || 'audio/wav'};base64,${audioBase64}`;
      setTtsCache((prev) => ({ ...prev, [cacheKey]: dataUrl }));
      playDataUrl(dataUrl);
    } catch (err) {
      setTtsError(
        err instanceof Error ? err.message : 'Unable to generate spoken briefing.'
      );
    } finally {
      setTtsLoading(false);
    }
  };

  const handleLiveUpdateSubmit = async (payload: LiveUpdatePayload) => {
    await onSubmitLiveUpdate(incident.id, payload);
    setShowUpdateDrawer(false);
    setActiveTab('overview');
  };

  const handleLocalSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!localSearchInput.trim()) return;
    await onSearchLocalResources(incident.id, localSearchInput.trim());
  };

  const phases: ActionPhase[] = ['immediate', 'coordination', 'followup'];

  const tabs: Array<{ id: TriageTab; label: string }> = [
    { id: 'overview', label: t.tabOverview },
    { id: 'actions', label: `${t.tabActions} (${completedSteps}/${incident.steps.length})` },
    { id: 'resources', label: t.tabResources },
    { id: 'report', label: t.tabReport },
  ];

  const reportPreviewText = buildFullDispatchReport(incident, dispatchLang);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-8 print-clean">
      {/* Incident Header */}
      <div className="space-y-3 border-b border-[#E2E8F0] pb-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5 min-w-0">
            {/* Unboxed Metadata Line (Zero-Pill Discipline) */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className={`font-semibold ${urgencyStyle.text}`}>
                {getUrgencyLabel(incident.triage.urgency, language)}
              </span>
              <span className="text-[#94A3B8]" aria-hidden="true">·</span>
              <span className="font-medium text-[#475569]">
                {getCategoryLabel(incident.triage.category, language)}
              </span>
              <span className="text-[#94A3B8]" aria-hidden="true">·</span>
              <span className="font-mono text-[#64748B] tabular-nums">{incident.id}</span>
              <span className="text-[#94A3B8]" aria-hidden="true">·</span>
              <span className="font-mono text-[#64748B] tabular-nums">
                {formatTimestamp(incident.updatedAt)}
              </span>
              {incident.status === 'resolved' && (
                <>
                  <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                  <span className="font-semibold text-[#15803D]">{t.resolvedStatus}</span>
                </>
              )}
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              {incident.triage.title[language]}
            </h1>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#475569]">
              <span>
                {incident.location ||
                  incident.triage.extractedLocation ||
                  (language === 'hi' ? 'स्थान दर्ज नहीं' : 'Location not specified')}
              </span>
              {mapsPinUrl && (
                <>
                  <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                  <a
                    href={mapsPinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[#1D4ED8] hover:underline tabular-nums"
                  >
                    GPS {incident.coordinates?.lat.toFixed(4)},{' '}
                    {incident.coordinates?.lng.toFixed(4)}
                  </a>
                </>
              )}
            </div>

            {/* Subtle Unboxed Provenance Line (Safeguard #3) */}
            <p className="font-mono text-[11px] text-[#64748B] tabular-nums">
              {provenanceLine}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            <button
              type="button"
              onClick={() => setShowUpdateDrawer((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.addLiveUpdate}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleResolved(incident.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] transition-colors whitespace-nowrap cursor-pointer"
            >
              {incident.status === 'resolved' ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5 text-[#475569]" />
                  <span>{t.reopenIncident}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
                  <span>{t.markResolved}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Inline Live Update Drawer */}
      {showUpdateDrawer && (
        <LiveUpdateDrawer
          language={language}
          isSubmitting={isUpdating}
          onClose={() => setShowUpdateDrawer(false)}
          onSubmitUpdate={handleLiveUpdateSubmit}
        />
      )}

      {/* Graceful Fallback if Live Update Fails */}
      {updateError && (
        <EmergencyFallbackBanner errorMessage={updateError} language={language} />
      )}

      {/* Workspace Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-[#E2E8F0] no-print">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'border-[#1D4ED8] text-[#1D4ED8]'
                : 'border-transparent text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SITUATION BRIEF & THREE-TRACK EVIDENCE MATRIX */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Latest Live Update Delta Highlight */}
          {latestUpdate && (
            <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#0F172A]">{t.whatChanged}</h2>
                <span className="font-mono text-xs text-[#475569] tabular-nums">
                  {formatTimestamp(latestUpdate.timestamp)} ·{' '}
                  {getUrgencyLabel(latestUpdate.urgencyBefore, language)} →{' '}
                  {getUrgencyLabel(latestUpdate.urgencyAfter, language)}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
                <div>
                  <div className="font-semibold text-[#DC2626]">{t.escalated}</div>
                  <ul className="mt-1.5 space-y-1 text-[#0F172A]">
                    {latestUpdate.changeSummary[language].escalated.length > 0 ? (
                      latestUpdate.changeSummary[language].escalated.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))
                    ) : (
                      <li className="text-[#64748B]">—</li>
                    )}
                  </ul>
                </div>

                <div>
                  <div className="font-semibold text-[#15803D]">{t.resolved}</div>
                  <ul className="mt-1.5 space-y-1 text-[#0F172A]">
                    {latestUpdate.changeSummary[language].resolved.length > 0 ? (
                      latestUpdate.changeSummary[language].resolved.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))
                    ) : (
                      <li className="text-[#64748B]">—</li>
                    )}
                  </ul>
                </div>

                <div>
                  <div className="font-semibold text-[#1D4ED8]">{t.newFindings}</div>
                  <ul className="mt-1.5 space-y-1 text-[#0F172A]">
                    {latestUpdate.changeSummary[language].newFindings.length > 0 ? (
                      latestUpdate.changeSummary[language].newFindings.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))
                    ) : (
                      <li className="text-[#64748B]">—</li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Executive Summary & Urgency Assessment */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white divide-y divide-[#E2E8F0]">
            <div className="p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#0F172A]">
                  {language === 'hi' ? 'कार्यकारी सारांश' : 'Executive Summary'}
                </h2>
                <span className={`text-xs font-semibold ${urgencyStyle.text}`}>
                  {getUrgencyLabel(incident.triage.urgency, language)}
                </span>
              </div>
              <p className="text-sm text-[#0F172A] leading-relaxed">
                {incident.triage.executiveSummary[language]}
              </p>
              <p className="text-xs text-[#475569] leading-relaxed">
                <span className="font-semibold text-[#0F172A]">
                  {language === 'hi' ? 'गंभीरता का कारण:' : 'Urgency rationale:'}
                </span>{' '}
                {incident.triage.urgencyReason[language]}
              </p>

              {incident.triage.affectedGroups.length > 0 && (
                <div className="pt-1 text-xs text-[#475569]">
                  <span className="font-semibold text-[#0F172A]">
                    {language === 'hi' ? 'प्रभावित समूह:' : 'People at risk:'}
                  </span>{' '}
                  {incident.triage.affectedGroups.map((g) => g[language]).join(' · ')}
                </div>
              )}
            </div>

            {/* Three-Track Evidence Matrix (Facts vs Risks vs Rumours) */}
            <div className="grid grid-cols-1 divide-y divide-[#E2E8F0] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
              {/* Track 1: Directly Observed Facts */}
              <div className="p-6 space-y-3">
                <h3 className="text-sm font-semibold text-[#15803D]">
                  {t.observedFacts}
                </h3>
                {incident.triage.observedFacts.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    {language === 'hi' ? 'कोई प्रत्यक्ष तथ्य नहीं।' : 'No direct facts listed.'}
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {incident.triage.observedFacts.map((fact) => (
                      <li key={fact.id} className="text-sm text-[#0F172A] leading-relaxed">
                        <span className="mr-2 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#1D4ED8]">
                          [{getModalityLabel(fact.source, language)}]
                        </span>
                        <span>{fact.text[language]}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Track 2: AI-Inferred Risks */}
              <div className="p-6 space-y-3">
                <h3 className="text-sm font-semibold text-[#B45309]">
                  {t.inferredRisks}
                </h3>
                {incident.triage.inferredRisks.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    {language === 'hi' ? 'कोई अतिरिक्त जोखिम नहीं।' : 'No secondary risks flagged.'}
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {incident.triage.inferredRisks.map((risk) => (
                      <li key={risk.id} className="text-sm text-[#0F172A] leading-relaxed">
                        <span className="mr-2 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#B45309]">
                          [{getModalityLabel(risk.source, language)}]
                        </span>
                        <span>{risk.text[language]}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Track 3: Rumours & Unverified Claims */}
              <div className="p-6 space-y-3 bg-[#FFFBEB]/40">
                <h3 className="text-sm font-semibold text-[#DC2626]">
                  {t.unverifiedClaims}
                </h3>
                {incident.triage.unverifiedClaims.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    {language === 'hi'
                      ? 'कोई अपुष्ट अफवाह या विरोधाभासी दावा नहीं मिला।'
                      : 'No forwarded rumours or conflicting claims detected.'}
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {incident.triage.unverifiedClaims.map((claim) => (
                      <li key={claim.id} className="space-y-1 text-sm leading-relaxed">
                        <div className="text-[#0F172A]">
                          <span className="mr-2 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#DC2626]">
                            [{getModalityLabel(claim.source, language)}]
                          </span>
                          <span>{claim.claim[language]}</span>
                        </div>
                        <div className="text-xs text-[#475569]">
                          <span className="font-semibold text-[#0F172A]">
                            {t.verifyOnGround}
                          </span>{' '}
                          {claim.verifyPrompt[language]}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Confirm Before Dispatch + Attached Evidence Preview */}
            <div className="grid grid-cols-1 divide-y divide-[#E2E8F0] md:grid-cols-2 md:divide-x md:divide-y-0">
              <div className="p-6 space-y-2.5">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  {t.verificationChecklist}
                </h3>
                <ul className="space-y-2 text-sm text-[#475569]">
                  {incident.triage.verificationQuestions.map((q, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="font-mono text-xs font-semibold text-[#64748B] tabular-nums">
                        0{idx + 1}.
                      </span>
                      <span>{q[language]}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-6 space-y-3">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  {language === 'hi' ? 'संलग्न साक्ष्य' : 'Submitted Evidence'}
                </h3>
                {incident.sourceInputs.thumbnails.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {incident.sourceInputs.thumbnails.map((thumb, idx) => (
                      <img
                        key={idx}
                        src={thumb}
                        alt={`Incident evidence ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-20 w-28 rounded-md border border-[#E2E8F0] object-cover"
                      />
                    ))}
                  </div>
                )}
                {incident.sourceInputs.transcript && (
                  <div className="text-xs text-[#475569] leading-relaxed">
                    <span className="font-semibold text-[#0F172A]">
                      {language === 'hi' ? 'वॉइस प्रतिलेख:' : 'Voice transcript:'}
                    </span>{' '}
                    “{incident.sourceInputs.transcript}”
                  </div>
                )}
                {incident.sourceInputs.text && (
                  <div className="text-xs text-[#475569] leading-relaxed">
                    <span className="font-semibold text-[#0F172A]">
                      {language === 'hi' ? 'टेक्स्ट रिपोर्ट:' : 'Text report:'}
                    </span>{' '}
                    {incident.sourceInputs.text}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Live Incident Timeline */}
          {incident.timeline.length > 0 && (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
              <h2 className="text-base font-semibold text-[#0F172A]">
                {t.timelineHeading}
              </h2>
              <div className="divide-y divide-[#E2E8F0]">
                {incident.timeline.map((entry) => (
                  <div key={entry.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
                      <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
                        {formatTimestamp(entry.timestamp)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {entry.modalities
                          .map((m) => getModalityLabel(m, language))
                          .join(' + ')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {getUrgencyLabel(entry.urgencyBefore, language)} →{' '}
                        {getUrgencyLabel(entry.urgencyAfter, language)}
                      </span>
                    </div>
                    <p className="text-sm text-[#475569]">{entry.inputSummary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ACTION PLAN & SPOKEN BRIEFING */}
      {activeTab === 'actions' && (
        <div className="space-y-6">
          {/* Spoken Audio Briefing Bar (Gemini TTS) */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  {language === 'hi'
                    ? 'ऑडियो सुरक्षा ब्रीफिंग (हिन्दी)'
                    : 'Spoken Safety Briefing (English)'}
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  {language === 'hi'
                    ? 'त्वरित सुनने के लिए संक्षिप्त 3–4 वाक्य का Gemini वॉइस सारांश'
                    : 'Concise 3–4 sentence Gemini TTS readout for hands-free field listening'}
                </p>
              </div>

              <button
                type="button"
                onClick={handlePlayBriefing}
                disabled={ttsLoading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {ttsLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{t.loadingBriefing}</span>
                  </>
                ) : ttsPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span>{t.pauseBriefing}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>{t.playBriefing}</span>
                  </>
                )}
              </button>
            </div>

            <p className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#0F172A] leading-relaxed">
              {incident.triage.ttsBriefingScript?.[language] ||
                incident.triage.executiveSummary[language]}
            </p>

            {ttsError && <p className="text-xs font-medium text-[#DC2626]">{ttsError}</p>}
          </div>

          {/* Critical Do-Not Cautions */}
          {incident.triage.doNotActions.length > 0 && (
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-[#DC2626]">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-semibold">{t.doNotTitle}</h2>
              </div>
              <ul className="space-y-1.5 text-sm text-[#0F172A]">
                {incident.triage.doNotActions.map((item, idx) => (
                  <li key={idx}>• {item[language]}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Phased Action Checklist */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white divide-y divide-[#E2E8F0]">
            <div className="flex items-center justify-between px-6 py-4">
              <h2 className="text-base font-semibold text-[#0F172A]">
                {language === 'hi' ? 'चरणबद्ध कार्य योजना' : 'Phased Action Checklist'}
              </h2>
              <span className="font-mono text-xs font-semibold text-[#475569] tabular-nums">
                {completedSteps}/{incident.steps.length}{' '}
                {language === 'hi' ? 'पूर्ण' : 'complete'}
              </span>
            </div>

            {phases.map((phase) => {
              const phaseSteps = incident.steps.filter((s) => s.phase === phase);
              if (phaseSteps.length === 0) return null;
              return (
                <div key={phase} className="p-6 space-y-3">
                  <h3 className="text-sm font-semibold text-[#1D4ED8]">
                    {getPhaseLabel(phase, language)}
                  </h3>
                  <div className="space-y-2.5">
                    {phaseSteps.map((step) => (
                      <label
                        key={step.id}
                        className={`flex items-start gap-3 rounded-lg border p-3.5 transition-colors cursor-pointer ${
                          step.completed
                            ? 'border-[#BBF7D0] bg-[#F0FDF4]/60'
                            : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={step.completed}
                          onChange={() => onToggleStep(incident.id, step.id)}
                          className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#15803D] cursor-pointer"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div
                            className={`text-sm font-semibold ${
                              step.completed
                                ? 'line-through text-[#64748B]'
                                : 'text-[#0F172A]'
                            }`}
                          >
                            {step.title[language]}
                          </div>
                          <p className="text-xs text-[#475569] leading-relaxed">
                            {step.detail[language]}
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: OPERATOR-READY 112 CALL SCRIPT & 2-TIER VERIFIED RESOURCES */}
      {activeTab === 'resources' && (
        <div className="space-y-6">
          {/* Operator-Ready 112 Call Script */}
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-6 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  {t.callScriptTitle}
                </h2>
                <p className="mt-0.5 text-xs text-[#475569]">{t.callScriptSubtitle}</p>
              </div>

              <button
                type="button"
                onClick={() =>
                  copyToClipboard(
                    incident.triage.callScript[language].join('\n'),
                    language === 'hi' ? '112 कॉल स्क्रिप्ट कॉपी हुई' : '112 call script copied'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                <span>{t.copyScript}</span>
              </button>
            </div>

            <ol className="space-y-2.5 rounded-lg border border-[#BFDBFE] bg-white p-4">
              {incident.triage.callScript[language].map((line, index) => (
                <li
                  key={index}
                  className="flex items-start gap-3 text-sm font-medium text-[#0F172A] leading-relaxed"
                >
                  <span className="font-mono text-xs font-bold text-[#1D4ED8] pt-0.5 tabular-nums">
                    0{index + 1}
                  </span>
                  <span>“{line}”</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Tier 1: Matched Verified Official India Helplines */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="border-b border-[#E2E8F0] px-6 py-4">
              <h2 className="text-base font-semibold text-[#0F172A]">{t.tier1Title}</h2>
              <p className="mt-0.5 text-xs text-[#64748B]">{t.tier1Subtitle}</p>
            </div>

            <div className="divide-y divide-[#E2E8F0]">
              {matchedHelplines.map((helpline) => (
                <div
                  key={helpline.id}
                  className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-16 shrink-0 font-mono text-xl font-bold text-[#DC2626] tabular-nums">
                      {helpline.number}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-semibold text-[#0F172A]">
                        {helpline.name[language]}
                      </div>
                      <p className="text-xs text-[#475569]">{helpline.scope[language]}</p>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
                        <span className="font-medium text-[#15803D]">
                          {language === 'hi'
                            ? 'सत्यापित आधिकारिक सेवा'
                            : 'Verified Official Helpline'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <a
                          href={helpline.portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline"
                        >
                          <span>{helpline.portalLabel}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  </div>

                  <a
                    href={`tel:${helpline.number}`}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {language === 'hi'
                        ? `डायल ${helpline.number}`
                        : `Dial ${helpline.number}`}
                    </span>
                  </a>
                </div>
              ))}
            </div>
          </div>

          {/* Tier 2: Live Web-Grounded Local Resources (Google Search) */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="border-b border-[#E2E8F0] px-6 py-4 space-y-3">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">{t.tier2Title}</h2>
                <p className="mt-0.5 text-xs text-[#64748B]">{t.tier2Subtitle}</p>
              </div>

              <form onSubmit={handleLocalSearchSubmit} className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={localSearchInput}
                  onChange={(e) => setLocalSearchInput(e.target.value)}
                  placeholder={t.searchLocalPlaceholder}
                  className="flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={
                    !localSearchInput.trim() || incident.localResources.status === 'loading'
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {incident.localResources.status === 'loading' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1D4ED8]" />
                  ) : incident.localResources.status === 'ready' ? (
                    <RefreshCw className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  ) : (
                    <Search className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  )}
                  <span>{t.searchLocalBtn}</span>
                </button>
              </form>
            </div>

            <div className="p-6 space-y-4">
              {incident.localResources.status === 'loading' && (
                <div className="flex items-center gap-2.5 text-sm text-[#475569]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" />
                  <span>{t.searchingLocal}</span>
                </div>
              )}

              {incident.localResources.status === 'idle' && (
                <p className="text-sm text-[#64748B]">
                  {language === 'hi'
                    ? 'स्थानीय NGO, आश्रय और नगरपालिका नियंत्रण कक्ष खोजने के लिए ऊपर शहर या क्षेत्र का नाम लिखें।'
                    : 'Enter a city, district, or area above to search verified local NGOs, shelters, and municipal control rooms via Google Search.'}
                </p>
              )}

              {incident.localResources.status === 'error' && (
                <p className="text-sm text-[#DC2626]">
                  {incident.localResources.errorMessage ||
                    'Could not load live web search results. Use Tier 1 official helplines above.'}
                </p>
              )}

              {incident.localResources.status === 'ready' && (
                <div className="space-y-5">
                  <div className="text-xs font-medium text-[#B45309]">
                    {language === 'hi'
                      ? 'वेब-आधारित परिणाम — कार्रवाई से पहले आधिकारिक स्रोत लिंक पर विवरण सत्यापित करें।'
                      : 'Web-Grounded — Verify details via the linked source before acting.'}
                  </div>

                  {incident.localResources.summary && (
                    <p className="text-sm text-[#0F172A] leading-relaxed">
                      {incident.localResources.summary}
                    </p>
                  )}

                  {incident.localResources.organizations.length > 0 && (
                    <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                      {incident.localResources.organizations.map((org, idx) => (
                        <div
                          key={idx}
                          className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="text-sm font-semibold text-[#0F172A]">
                              {org.name}
                            </div>
                            {org.role && (
                              <p className="text-xs text-[#475569] leading-relaxed">
                                {org.role}
                              </p>
                            )}
                            <p className="text-xs text-[#64748B]">{org.contactNote}</p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {org.verbatimPhone && (
                              <a
                                href={`tel:${org.verbatimPhone.replace(/[^+\d]/g, '')}`}
                                className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 font-mono text-xs font-semibold text-[#0F172A] hover:border-[#1D4ED8] tabular-nums whitespace-nowrap"
                              >
                                <Phone className="h-3 w-3 text-[#1D4ED8]" />
                                <span>{org.verbatimPhone}</span>
                              </a>
                            )}
                            {org.sourceUrl && (
                              <a
                                href={org.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#F8FAFC] whitespace-nowrap"
                              >
                                <span>{language === 'hi' ? 'स्रोत देखें' : 'Verify Source'}</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Clickable Web Grounding Citations */}
                  {incident.localResources.sources.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                      <h3 className="text-xs font-semibold text-[#475569]">
                        {language === 'hi'
                          ? `Google Search स्रोत लिंक (${incident.localResources.sources.length})`
                          : `Google Search Grounding Sources (${incident.localResources.sources.length})`}
                      </h3>
                      <ul className="space-y-1.5">
                        {incident.localResources.sources.map((src, i) => (
                          <li key={i} className="text-xs">
                            <a
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-[#1D4ED8] hover:underline break-all"
                            >
                              <ExternalLink className="h-3 w-3 shrink-0" />
                              <span>{src.title}</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SHAREABLE LOW-SIGNAL DISPATCH REPORT */}
      {activeTab === 'report' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            {/* Dispatch Controls Toolbar */}
            <div className="flex flex-col gap-4 border-b border-[#E2E8F0] p-5 no-print">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#0F172A]">
                    {t.dispatchHeading}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    {language === 'hi'
                      ? 'कम नेटवर्क के लिए SMS (GPS पिन सहित), WhatsApp, JSON या प्रिंट PDF में साझा करें'
                      : 'Share via WhatsApp, low-bandwidth 1-tap SMS (with GPS pin), JSON, or Print/PDF'}
                  </p>
                </div>

                {/* Language Mode Selector: EN | HI | Bilingual EN+HI */}
                <div className="inline-flex rounded-lg bg-[#F1F5F9] p-1 self-start sm:self-auto">
                  {(
                    [
                      { id: 'en', label: 'English' },
                      { id: 'hi', label: 'हिन्दी' },
                      { id: 'bilingual', label: 'EN + HI' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDispatchLang(opt.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        dispatchLang === opt.id
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard(
                      reportPreviewText,
                      language === 'hi'
                        ? 'WhatsApp डिस्पैच कॉपी हो गया'
                        : 'WhatsApp dispatch copied'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  <span>{t.copyWhatsApp}</span>
                </button>

                <a
                  href={buildSmsHref(incident, dispatchLang)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] transition-colors whitespace-nowrap"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>
                    {t.sendSms}
                    {mapsPinUrl ? ' + GPS' : ''}
                  </span>
                </a>

                <button
                  type="button"
                  onClick={() => copyToClipboard(reportPreviewText, t.copied)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5 text-[#15803D]" />
                  <span>{t.copyFull}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    downloadIncidentJson(incident);
                    onCopySuccess(
                      language === 'hi' ? 'JSON फ़ाइल डाउनलोड हुई' : 'JSON report downloaded'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.downloadJson}</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{t.printPdf}</span>
                </button>
              </div>
            </div>

            {/* Formatted Dispatch Sheet */}
            <div className="p-6">
              <pre className="whitespace-pre-wrap break-words font-mono text-xs text-[#0F172A] leading-relaxed bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] p-5 print-clean">
                {reportPreviewText}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

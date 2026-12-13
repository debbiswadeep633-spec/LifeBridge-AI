import { Menu, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { HelplineDirectoryView } from './components/HelplineDirectoryView.tsx';
import {
  IntakeComposer,
  type IntakeSubmitPayload,
} from './components/IntakeComposer.tsx';
import type { LiveUpdatePayload } from './components/LiveUpdateDrawer.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { TriageWorkspace } from './components/TriageWorkspace.tsx';
import { matchOfficialHelplines } from './data/helplines.ts';
import type {
  EvidenceModality,
  IncidentRecord,
  IncidentUpdateEntry,
  Language,
  UrgencyLevel,
} from './types.ts';
import {
  runCrisisTriageApi,
  searchLocalResourcesApi,
  transcribeAudioApi,
} from './utils/api.ts';
import { UI_COPY } from './utils/i18n.ts';
import { createThumbnailDataUrl } from './utils/media.ts';
import {
  loadStoredIncidents,
  loadStoredLanguage,
  saveStoredIncidents,
  saveStoredLanguage,
} from './utils/storage.ts';

function generateIncidentId(): string {
  const now = new Date();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `LB-${now.getFullYear()}-${suffix}`;
}

export default function App() {
  const [incidents, setIncidents] = useState<IncidentRecord[]>(() =>
    loadStoredIncidents()
  );
  const [language, setLanguage] = useState<Language>(() => loadStoredLanguage());
  const [activeView, setActiveView] = useState<'intake' | 'incident' | 'directory'>(
    'intake'
  );
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | UrgencyLevel>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progressStage, setProgressStage] = useState('');
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const lastDraftRef = useRef<IntakeSubmitPayload | null>(null);

  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveStoredIncidents(incidents);
  }, [incidents]);

  useEffect(() => {
    saveStoredLanguage(language);
  }, [language]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2600);
  };

  const selectedIncident =
    incidents.find((inc) => inc.id === selectedIncidentId) ?? null;

  const t = UI_COPY[language];

  const triggerLocalResourceLookup = async (
    incidentId: string,
    locationQuery: string,
    category: IncidentRecord['triage']['category'],
    contextSummary: string
  ) => {
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              localResources: {
                ...inc.localResources,
                status: 'loading',
                queryLocation: locationQuery,
                errorMessage: undefined,
              },
            }
          : inc
      )
    );

    try {
      const result = await searchLocalResourcesApi({
        location: locationQuery,
        category,
        contextSummary,
        language,
      });

      setIncidents((prev) =>
        prev.map((inc) =>
          inc.id === incidentId
            ? {
                ...inc,
                localResources: {
                  status: 'ready',
                  ...result,
                },
              }
            : inc
        )
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to fetch local web-grounded support.';
      setIncidents((prev) =>
        prev.map((inc) =>
          inc.id === incidentId
            ? {
                ...inc,
                localResources: {
                  ...inc.localResources,
                  status: 'error',
                  queryLocation: locationQuery,
                  errorMessage: msg,
                },
              }
            : inc
        )
      );
    }
  };

  const handleSubmitIntake = async (payload: IntakeSubmitPayload) => {
    lastDraftRef.current = payload;
    setIntakeError(null);
    setIsSubmitting(true);

    try {
      let transcript = '';
      if (payload.audioBase64) {
        setProgressStage(
          language === 'hi'
            ? 'वॉइस संदेश का प्रतिलेखन हो रहा है...'
            : 'Transcribing Hindi/English voice note...'
        );
        transcript = await transcribeAudioApi(
          payload.audioBase64,
          payload.audioMimeType || 'audio/webm'
        );
      }

      const trimmedLocation = payload.location.trim();
      setProgressStage(
        trimmedLocation
          ? language === 'hi'
            ? 'मल्टीमॉडल विश्लेषण व स्थानीय सहायता खोज एक साथ चल रही है...'
            : 'Analyzing multimodal evidence & searching local aid in parallel...'
          : language === 'hi'
            ? 'मल्टीमॉडल साक्ष्य और कार्य योजना तैयार हो रही है...'
            : 'Analyzing multimodal evidence & building action plan...'
      );

      // Fire triage and (when location is provided) parallel local grounding simultaneously
      const triagePromise = runCrisisTriageApi({
        text: payload.text,
        transcript,
        location: trimmedLocation,
        coordinates: payload.coordinates,
        images: payload.images.map((img) => ({
          dataUrl: img.dataUrl,
          mimeType: img.mimeType,
          name: img.name,
        })),
      });

      const parallelResourcesPromise = trimmedLocation
        ? searchLocalResourcesApi({
            location: trimmedLocation,
            category: 'public_safety',
            contextSummary: `${payload.text} ${transcript}`.trim(),
            language,
          })
            .then((data) => ({ ok: true as const, data }))
            .catch((err) => ({
              ok: false as const,
              error: err instanceof Error ? err.message : 'Local resource search failed.',
            }))
        : null;

      const triage = await triagePromise;

      const thumbnails = (
        await Promise.all(
          payload.images.slice(0, 3).map((img) => createThumbnailDataUrl(img.dataUrl))
        )
      ).filter(Boolean);

      const modalitiesUsed: EvidenceModality[] = [];
      if (payload.images.length > 0) modalitiesUsed.push('image');
      if (transcript.trim().length > 0) modalitiesUsed.push('audio');
      if (payload.text.trim().length > 0) modalitiesUsed.push('text');

      const resolvedLocation = trimmedLocation || triage.extractedLocation || '';
      const affectedText = triage.affectedGroups.map((g) => `${g.en} ${g.hi}`).join(' ');
      const matchedHelplineIds = matchOfficialHelplines(
        triage.category,
        affectedText,
        `${payload.text} ${transcript} ${triage.executiveSummary.en}`
      );

      const nowIso = new Date().toISOString();
      const newId = generateIncidentId();

      const newIncident: IncidentRecord = {
        id: newId,
        createdAt: nowIso,
        updatedAt: nowIso,
        status: 'active',
        location: resolvedLocation,
        coordinates: payload.coordinates,
        modalitiesUsed,
        sourceInputs: {
          text: payload.text.trim(),
          transcript: transcript.trim(),
          thumbnails,
        },
        triage: {
          title: triage.title,
          category: triage.category,
          urgency: triage.urgency,
          urgencyReason: triage.urgencyReason,
          extractedLocation: triage.extractedLocation,
          executiveSummary: triage.executiveSummary,
          affectedGroups: triage.affectedGroups,
          callScript: triage.callScript,
          observedFacts: triage.observedFacts,
          inferredRisks: triage.inferredRisks,
          unverifiedClaims: triage.unverifiedClaims,
          verificationQuestions: triage.verificationQuestions,
          doNotActions: triage.doNotActions,
          ttsBriefingScript: triage.ttsBriefingScript,
        },
        steps: triage.steps.map((s, idx) => ({
          ...s,
          id: s.id || `step-${idx + 1}`,
          completed: false,
        })),
        timeline: [],
        matchedHelplineIds,
        localResources: {
          status: resolvedLocation ? 'loading' : 'idle',
          queryLocation: resolvedLocation,
          summary: '',
          organizations: [],
          sources: [],
          fetchedAt: null,
        },
      };

      setIncidents((prev) => [newIncident, ...prev]);
      setSelectedIncidentId(newId);
      setActiveView('incident');
      setIsSubmitting(false);
      setProgressStage('');

      // Attach parallel resource grounding result, or auto-trigger if Gemini extracted a location
      if (parallelResourcesPromise) {
        const resOutcome = await parallelResourcesPromise;
        setIncidents((prev) =>
          prev.map((inc) =>
            inc.id === newId
              ? {
                  ...inc,
                  localResources: resOutcome.ok
                    ? { status: 'ready', ...resOutcome.data }
                    : {
                        ...inc.localResources,
                        status: 'error',
                        errorMessage: resOutcome.error,
                      },
                }
              : inc
          )
        );
      } else if (triage.extractedLocation.trim()) {
        void triggerLocalResourceLookup(
          newId,
          triage.extractedLocation.trim(),
          triage.category,
          triage.executiveSummary.en
        );
      }
    } catch (err) {
      setIntakeError(
        err instanceof Error
          ? err.message
          : 'Unable to complete crisis triage. Use verified emergency helplines immediately.'
      );
      setIsSubmitting(false);
      setProgressStage('');
    }
  };

  const handleSubmitLiveUpdate = async (
    incidentId: string,
    payload: LiveUpdatePayload
  ) => {
    const existing = incidents.find((i) => i.id === incidentId);
    if (!existing) return;

    setUpdateError(null);
    setIsUpdating(true);

    try {
      let transcript = '';
      if (payload.audioBase64) {
        transcript = await transcribeAudioApi(
          payload.audioBase64,
          payload.audioMimeType || 'audio/webm'
        );
      }

      const updateModalities: EvidenceModality[] = [];
      if (payload.images.length > 0) updateModalities.push('image');
      if (transcript.trim().length > 0) updateModalities.push('audio');
      if (payload.text.trim().length > 0) updateModalities.push('text');

      const triage = await runCrisisTriageApi({
        text: payload.text,
        transcript,
        location: existing.location,
        coordinates: existing.coordinates,
        images: payload.images.map((img) => ({
          dataUrl: img.dataUrl,
          mimeType: img.mimeType,
          name: img.name,
        })),
        previousContext: {
          title: existing.triage.title.en,
          urgency: existing.triage.urgency,
          location: existing.location || existing.triage.extractedLocation,
          executiveSummary: existing.triage.executiveSummary.en,
          observedFacts: existing.triage.observedFacts.map((f) => f.text.en),
          inferredRisks: existing.triage.inferredRisks.map((r) => r.text.en),
          unverifiedClaims: existing.triage.unverifiedClaims.map((c) => c.claim.en),
        },
      });

      const newThumbs = (
        await Promise.all(
          payload.images.slice(0, 2).map((img) => createThumbnailDataUrl(img.dataUrl))
        )
      ).filter(Boolean);

      const completedStepTitles = new Set(
        existing.steps.filter((s) => s.completed).map((s) => s.title.en.toLowerCase())
      );

      const timelineEntry: IncidentUpdateEntry = {
        id: `upd-${Date.now()}`,
        timestamp: new Date().toISOString(),
        inputSummary:
          [payload.text.trim(), transcript.trim()].filter(Boolean).join(' / ') ||
          (payload.images.length > 0 ? 'Added live scene photo' : 'Live update logged'),
        modalities: updateModalities,
        urgencyBefore: existing.triage.urgency,
        urgencyAfter: triage.urgency,
        changeSummary: triage.changeSummary ?? {
          en: { escalated: [], resolved: [], newFindings: ['Situation re-evaluated'] },
          hi: { escalated: [], resolved: [], newFindings: ['स्थिति का पुनर्मूल्यांकन किया गया'] },
        },
      };

      const mergedModalities = Array.from(
        new Set([...existing.modalitiesUsed, ...updateModalities])
      );

      const affectedText = triage.affectedGroups.map((g) => `${g.en} ${g.hi}`).join(' ');
      const matchedHelplineIds = matchOfficialHelplines(
        triage.category,
        affectedText,
        `${existing.sourceInputs.text} ${payload.text} ${transcript} ${triage.executiveSummary.en}`
      );

      setIncidents((prev) =>
        prev.map((inc) =>
          inc.id === incidentId
            ? {
                ...inc,
                updatedAt: timelineEntry.timestamp,
                modalitiesUsed: mergedModalities,
                sourceInputs: {
                  text: [inc.sourceInputs.text, payload.text.trim()]
                    .filter(Boolean)
                    .join('\n[Update] '),
                  transcript: [inc.sourceInputs.transcript, transcript.trim()]
                    .filter(Boolean)
                    .join(' | '),
                  thumbnails: [...inc.sourceInputs.thumbnails, ...newThumbs].slice(-4),
                },
                triage: {
                  title: triage.title,
                  category: triage.category,
                  urgency: triage.urgency,
                  urgencyReason: triage.urgencyReason,
                  extractedLocation: triage.extractedLocation || inc.triage.extractedLocation,
                  executiveSummary: triage.executiveSummary,
                  affectedGroups: triage.affectedGroups,
                  callScript: triage.callScript,
                  observedFacts: triage.observedFacts,
                  inferredRisks: triage.inferredRisks,
                  unverifiedClaims: triage.unverifiedClaims,
                  verificationQuestions: triage.verificationQuestions,
                  doNotActions: triage.doNotActions,
                  ttsBriefingScript: triage.ttsBriefingScript,
                },
                steps: triage.steps.map((s, idx) => ({
                  ...s,
                  id: s.id || `step-${idx + 1}`,
                  completed: completedStepTitles.has(s.title.en.toLowerCase()),
                })),
                timeline: [timelineEntry, ...inc.timeline],
                matchedHelplineIds,
              }
            : inc
        )
      );

      showToast(
        language === 'hi'
          ? 'लाइव अपडेट के साथ घटना पुनर्मूल्यांकित हुई'
          : 'Incident re-triaged with live update'
      );
    } catch (err) {
      setUpdateError(
        err instanceof Error ? err.message : 'Unable to process live update.'
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleToggleStep = (incidentId: string, stepId: string) => {
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              steps: inc.steps.map((s) =>
                s.id === stepId ? { ...s, completed: !s.completed } : s
              ),
            }
          : inc
      )
    );
  };

  const handleToggleResolved = (incidentId: string) => {
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              status: inc.status === 'resolved' ? 'active' : 'resolved',
              updatedAt: new Date().toISOString(),
            }
          : inc
      )
    );
  };

  const handleDeleteIncident = (id: string) => {
    setIncidents((prev) => prev.filter((inc) => inc.id !== id));
    if (selectedIncidentId === id) {
      setSelectedIncidentId(null);
      setActiveView('intake');
    }
  };

  const breadcrumbCurrent =
    activeView === 'intake'
      ? t.newIncident
      : activeView === 'directory'
        ? t.directory
        : selectedIncident?.id || t.newIncident;

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <Sidebar
        incidents={incidents}
        activeView={activeView}
        selectedIncidentId={selectedIncidentId}
        language={language}
        searchQuery={searchQuery}
        urgencyFilter={urgencyFilter}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectIntake={() => {
          setActiveView('intake');
          setIntakeError(null);
        }}
        onSelectDirectory={() => setActiveView('directory')}
        onSelectIncident={(id) => {
          setSelectedIncidentId(id);
          setActiveView('incident');
          setUpdateError(null);
        }}
        onDeleteIncident={handleDeleteIncident}
        onSearchChange={setSearchQuery}
        onUrgencyFilterChange={setUrgencyFilter}
        onLanguageChange={setLanguage}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Contextual Top Bar (Breadcrumb Left, Single Primary Action Right) */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 sm:px-8 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-[#475569] hover:bg-[#F1F5F9] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-display font-bold text-[#0F172A] whitespace-nowrap lg:hidden">
                {t.brand}
              </span>
              <span className="text-[#94A3B8] lg:hidden" aria-hidden="true">/</span>
              <span className="hidden text-[#64748B] whitespace-nowrap lg:inline">
                {language === 'hi' ? 'कार्यक्षेत्र' : 'Field Triage'}
              </span>
              <span className="hidden text-[#94A3B8] lg:inline" aria-hidden="true">/</span>
              <span className="truncate font-semibold text-[#0F172A] font-mono text-xs sm:text-sm">
                {breadcrumbCurrent}
              </span>
            </nav>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveView('intake');
              setIntakeError(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.newIncident}</span>
          </button>
        </header>

        {/* Main Field Triage Viewport */}
        <main className="flex-1">
          {activeView === 'intake' && (
            <IntakeComposer
              language={language}
              isSubmitting={isSubmitting}
              progressStage={progressStage}
              errorMessage={intakeError}
              onSubmit={handleSubmitIntake}
              onRetryLast={
                lastDraftRef.current
                  ? () => void handleSubmitIntake(lastDraftRef.current!)
                  : undefined
              }
            />
          )}

          {activeView === 'incident' && selectedIncident && (
            <TriageWorkspace
              incident={selectedIncident}
              language={language}
              isUpdating={isUpdating}
              updateError={updateError}
              onToggleStep={handleToggleStep}
              onToggleResolved={handleToggleResolved}
              onSubmitLiveUpdate={handleSubmitLiveUpdate}
              onSearchLocalResources={(id, loc) =>
                triggerLocalResourceLookup(
                  id,
                  loc,
                  selectedIncident.triage.category,
                  selectedIncident.triage.executiveSummary.en
                )
              }
              onCopySuccess={showToast}
            />
          )}

          {activeView === 'directory' && <HelplineDirectoryView language={language} />}
        </main>
      </div>

      {/* Subtle Toast Confirmation */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-lg bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-white shadow-lg no-print"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

import { BookOpen, Plus, Search, Trash2, X } from 'lucide-react';
import type { IncidentRecord, Language, UrgencyLevel } from '../types.ts';
import { formatTimestamp, getUrgencyLabel, getUrgencyStyles, UI_COPY } from '../utils/i18n.ts';

interface SidebarProps {
  incidents: IncidentRecord[];
  activeView: 'intake' | 'incident' | 'directory';
  selectedIncidentId: string | null;
  language: Language;
  searchQuery: string;
  urgencyFilter: 'all' | UrgencyLevel;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectIntake: () => void;
  onSelectDirectory: () => void;
  onSelectIncident: (id: string) => void;
  onDeleteIncident: (id: string) => void;
  onSearchChange: (q: string) => void;
  onUrgencyFilterChange: (f: 'all' | UrgencyLevel) => void;
  onLanguageChange: (lang: Language) => void;
}

export function Sidebar({
  incidents,
  activeView,
  selectedIncidentId,
  language,
  searchQuery,
  urgencyFilter,
  mobileOpen,
  onCloseMobile,
  onSelectIntake,
  onSelectDirectory,
  onSelectIncident,
  onDeleteIncident,
  onSearchChange,
  onUrgencyFilterChange,
  onLanguageChange,
}: SidebarProps) {
  const t = UI_COPY[language];

  const filtered = incidents.filter((inc) => {
    if (urgencyFilter !== 'all' && inc.triage.urgency !== urgencyFilter) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      inc.triage.title.en.toLowerCase().includes(q) ||
      inc.triage.title.hi.toLowerCase().includes(q) ||
      inc.location.toLowerCase().includes(q) ||
      inc.id.toLowerCase().includes(q)
    );
  });

  const filterButtons: Array<{ id: 'all' | UrgencyLevel; label: string }> = [
    { id: 'all', label: t.allUrgencies },
    { id: 'critical', label: language === 'hi' ? 'गंभीर' : 'Critical' },
    { id: 'high', label: language === 'hi' ? 'उच्च' : 'High' },
    { id: 'moderate', label: language === 'hi' ? 'मध्यम' : 'Mod' },
  ];

  const content = (
    <aside className="flex h-full w-[268px] flex-col border-r border-[#E2E8F0] bg-white no-print">
      {/* Wordmark */}
      <div className="flex h-14 items-center justify-between border-b border-[#E2E8F0] px-5">
        <button
          type="button"
          onClick={() => {
            onSelectIntake();
            onCloseMobile();
          }}
          className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t.brand}
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="rounded-md p-1.5 text-[#475569] hover:bg-[#F1F5F9] lg:hidden cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Workspace Actions */}
      <div className="space-y-1.5 border-b border-[#E2E8F0] p-4">
        <button
          type="button"
          onClick={() => {
            onSelectIntake();
            onCloseMobile();
          }}
          className={`flex w-full items-center gap-2.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            activeView === 'intake'
              ? 'bg-[#1D4ED8] text-white'
              : 'bg-[#F1F5F9] text-[#0F172A] hover:bg-[#E2E8F0]'
          }`}
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.newIncident}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectDirectory();
            onCloseMobile();
          }}
          className={`flex w-full items-center gap-2.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
            activeView === 'directory'
              ? 'bg-[#F1F5F9] text-[#1D4ED8] font-semibold'
              : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
          }`}
        >
          <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.directory}</span>
        </button>
      </div>

      {/* Incident History Controls */}
      <div className="space-y-3 border-b border-[#E2E8F0] px-4 py-3.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#475569]">{t.historyTitle}</span>
          <span className="font-mono text-xs text-[#64748B] tabular-nums">{incidents.length}</span>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.searchHistory}
            className="w-full rounded-md border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-md bg-[#F1F5F9] p-1">
          {filterButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => onUrgencyFilterChange(btn.id)}
              className={`rounded px-1.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                urgencyFilter === btn.id
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Saved Incidents List */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#E2E8F0]">
        {filtered.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-xs font-medium text-[#475569]">{t.noIncidents}</p>
            <p className="mt-1 text-xs text-[#64748B] leading-relaxed">{t.noIncidentsHint}</p>
          </div>
        ) : (
          filtered.map((inc) => {
            const isSelected = activeView === 'incident' && selectedIncidentId === inc.id;
            const urgencyStyle = getUrgencyStyles(inc.triage.urgency);
            return (
              <div
                key={inc.id}
                className={`group relative flex items-start justify-between gap-2 px-4 py-3 transition-colors ${
                  isSelected ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectIncident(inc.id);
                    onCloseMobile();
                  }}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="truncate text-sm font-semibold text-[#0F172A]">
                    {inc.triage.title[language]}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#64748B]">
                    <span className={`font-semibold ${urgencyStyle.text}`}>
                      {getUrgencyLabel(inc.triage.urgency, language)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatTimestamp(inc.updatedAt)}</span>
                  </div>
                  <div className="mt-0.5 truncate text-xs text-[#64748B]">
                    {inc.location || inc.triage.extractedLocation || inc.id}
                    {inc.status === 'resolved'
                      ? ` · ${t.resolvedStatus}`
                      : inc.timeline.length > 0
                        ? ` · ${inc.timeline.length} ${language === 'hi' ? 'अपडेट' : 'updates'}`
                        : ''}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteIncident(inc.id);
                  }}
                  aria-label="Delete incident"
                  className="mt-0.5 rounded p-1 text-[#94A3B8] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-[#FEE2E2] hover:text-[#DC2626] transition-all cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Bilingual Switcher */}
      <div className="border-t border-[#E2E8F0] p-4">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#F1F5F9] p-1">
          <button
            type="button"
            onClick={() => onLanguageChange('en')}
            className={`rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              language === 'en'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('hi')}
            className={`rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              language === 'hi'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            हिन्दी
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block lg:shrink-0">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}

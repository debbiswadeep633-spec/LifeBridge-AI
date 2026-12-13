import { ExternalLink, Phone, Search } from 'lucide-react';
import { useState } from 'react';
import { OFFICIAL_INDIA_HELPLINES } from '../data/helplines.ts';
import type { IncidentCategory, Language } from '../types.ts';
import { getCategoryLabel, UI_COPY } from '../utils/i18n.ts';

interface HelplineDirectoryViewProps {
  language: Language;
}

const CATEGORIES: Array<'all' | IncidentCategory> = [
  'all',
  'flood_disaster',
  'medical_emergency',
  'road_accident',
  'fire_gas_leak',
  'missing_person',
  'food_shelter',
  'public_safety',
];

export function HelplineDirectoryView({ language }: HelplineDirectoryViewProps) {
  const t = UI_COPY[language];
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | IncidentCategory>('all');

  const filtered = OFFICIAL_INDIA_HELPLINES.filter((item) => {
    if (selectedCategory !== 'all' && !item.categories.includes(selectedCategory)) {
      return false;
    }
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      item.number.includes(q) ||
      item.name.en.toLowerCase().includes(q) ||
      item.name.hi.toLowerCase().includes(q) ||
      item.scope.en.toLowerCase().includes(q) ||
      item.scope.hi.toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {t.directoryHeading}
        </h1>
        <p className="max-w-3xl text-sm text-[#475569] leading-relaxed">
          {t.directorySubheading}
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              language === 'hi'
                ? 'नंबर या सेवा खोजें (जैसे 112, बाढ़, एम्बुलेंस)...'
                : 'Filter by number or service (e.g. 112, flood, ambulance)...'
            }
            className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#0F172A] text-white'
                  : 'border border-[#E2E8F0] bg-white text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {cat === 'all' ? t.allUrgencies : getCategoryLabel(cat, language)}
            </button>
          ))}
        </div>
      </div>

      {/* Clean Tabular Helpline List */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="divide-y divide-[#E2E8F0]">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-[#F8FAFC] transition-colors"
            >
              <div className="flex items-start gap-4 min-w-0">
                <div className="w-20 shrink-0 font-mono text-xl font-semibold text-[#1D4ED8] tabular-nums">
                  {item.number}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-semibold text-[#0F172A]">
                    {item.name[language]}
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    {item.scope[language]}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B]">
                    <span>{item.availability[language]}</span>
                    <span aria-hidden="true">·</span>
                    <a
                      href={item.portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline"
                    >
                      <span>{item.portalLabel}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>

              <a
                href={`tel:${item.number}`}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {language === 'hi' ? `कॉल ${item.number}` : `Call ${item.number}`}
                </span>
              </a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

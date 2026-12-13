import { AlertTriangle, Phone, RotateCcw } from 'lucide-react';
import { TIER1_FALLBACK_HELPLINES } from '../data/helplines.ts';
import type { Language } from '../types.ts';
import { UI_COPY } from '../utils/i18n.ts';

interface EmergencyFallbackBannerProps {
  errorMessage: string;
  language: Language;
  onRetry?: () => void;
  isRetrying?: boolean;
}

export function EmergencyFallbackBanner({
  errorMessage,
  language,
  onRetry,
  isRetrying = false,
}: EmergencyFallbackBannerProps) {
  const t = UI_COPY[language];

  return (
    <div
      role="alert"
      className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-5 text-[#0F172A]"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[#DC2626]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-semibold">{t.fallbackTitle}</h3>
          </div>
          <p className="text-sm text-[#475569] leading-relaxed">{t.fallbackSubtitle}</p>
          <p className="font-mono text-xs text-[#991B1B] break-words">{errorMessage}</p>
        </div>

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={isRetrying}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {t.retryBtn}
          </button>
        )}
      </div>

      <div className="mt-4 pt-4 border-t border-[#FECACA] grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TIER1_FALLBACK_HELPLINES.map((helpline) => (
          <a
            key={helpline.id}
            href={`tel:${helpline.number}`}
            className="flex items-center justify-between gap-3 rounded-md border border-[#FECACA] bg-white px-3.5 py-2.5 hover:border-[#DC2626] transition-colors"
          >
            <div className="min-w-0">
              <div className="font-mono text-base font-semibold text-[#DC2626] tabular-nums">
                {helpline.number}
              </div>
              <div className="text-xs font-medium text-[#0F172A] truncate">
                {helpline.name[language]}
              </div>
            </div>
            <Phone className="h-4 w-4 text-[#DC2626] shrink-0" aria-hidden="true" />
          </a>
        ))}
      </div>
    </div>
  );
}

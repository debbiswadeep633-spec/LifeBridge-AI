import {
  Camera,
  Loader2,
  MapPin,
  Mic,
  Square,
  Upload,
  X,
  ArrowRight,
  Image as ImageIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SAMPLE_SCENARIOS } from '../data/samples.ts';
import type {
  Coordinates,
  Language,
  SampleScenario,
  StoredImageAttachment,
} from '../types.ts';
import { UI_COPY } from '../utils/i18n.ts';
import { blobToBase64, compressImageFile, compressImageUrl } from '../utils/media.ts';
import { EmergencyFallbackBanner } from './EmergencyFallbackBanner.tsx';

export interface IntakeSubmitPayload {
  text: string;
  location: string;
  coordinates: Coordinates | null;
  images: StoredImageAttachment[];
  audioBase64: string | null;
  audioMimeType: string | null;
}

interface IntakeComposerProps {
  language: Language;
  isSubmitting: boolean;
  progressStage: string;
  errorMessage: string | null;
  onSubmit: (payload: IntakeSubmitPayload) => Promise<void>;
  onRetryLast?: () => void;
}

export function IntakeComposer({
  language,
  isSubmitting,
  progressStage,
  errorMessage,
  onSubmit,
  onRetryLast,
}: IntakeComposerProps) {
  const t = UI_COPY[language];

  const [text, setText] = useState('');
  const [location, setLocation] = useState('');
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [images, setImages] = useState<StoredImageAttachment[]>([]);
  const [compressingPhotos, setCompressingPhotos] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [audioMimeType, setAudioMimeType] = useState<string | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [audioLabel, setAudioLabel] = useState<string>('');
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [brokenSamples, setBrokenSamples] = useState<Record<string, boolean>>({});

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    };
  }, [audioPreviewUrl]);

  const handleCaptureGps = () => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError(
        language === 'hi'
          ? 'इस ब्राउज़र में GPS उपलब्ध नहीं है।'
          : 'GPS geolocation is not supported in this browser.'
      );
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setCoordinates(coords);
        if (!location.trim()) {
          setLocation(`${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`);
        }
        setGpsLoading(false);
      },
      () => {
        setGpsError(
          language === 'hi'
            ? 'लोकेशन अनुमति नहीं मिली। कृपया स्थान मैन्युअल लिखें।'
            : 'Location access denied. Type your city or landmark manually.'
        );
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setMediaError(null);
    setCompressingPhotos(true);
    try {
      const remainingSlots = Math.max(0, 4 - images.length);
      const selected = Array.from(fileList).slice(0, remainingSlots);
      const compressed: StoredImageAttachment[] = [];

      for (const file of selected) {
        if (!file.type.startsWith('image/')) continue;
        const result = await compressImageFile(file, 1280, 0.8);
        compressed.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: result.name,
          mimeType: result.mimeType,
          dataUrl: result.dataUrl,
        });
      }

      if (compressed.length > 0) {
        setImages((prev) => [...prev, ...compressed].slice(0, 4));
      }
    } catch (err) {
      setMediaError(
        err instanceof Error ? err.message : 'Unable to process selected image.'
      );
    } finally {
      setCompressingPhotos(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleRemoveImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  const handleToggleRecording = async () => {
    setMediaError(null);
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMediaError(
        language === 'hi'
          ? 'माइक्रोफ़ोन रिकॉर्डिंग उपलब्ध नहीं है। आप ऑडियो फ़ाइल अपलोड कर सकते हैं।'
          : 'Microphone recording is unavailable here. You can upload an audio file instead.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mime });
        if (blob.size === 0) return;

        try {
          const dataUrl = await blobToBase64(blob);
          if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
          setAudioPreviewUrl(URL.createObjectURL(blob));
          setAudioBase64(dataUrl);
          setAudioMimeType(mime.split(';')[0]);
          setAudioLabel(
            language === 'hi' ? 'रिकॉर्ड किया गया वॉइस नोट' : 'Recorded voice note'
          );
        } catch {
          setMediaError('Failed to process recorded audio.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordSeconds(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setMediaError(
        language === 'hi'
          ? 'माइक्रोफ़ोन अनुमति अस्वीकृत हुई। ऑडियो फ़ाइल अपलोड करें या अनुमति दें।'
          : 'Microphone permission was denied. Allow mic access or upload an audio clip.'
      );
    }
  };

  const handleAudioFileUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setMediaError(null);
    if (file.size > 15 * 1024 * 1024) {
      setMediaError('Audio file must be under 15 MB.');
      return;
    }
    try {
      const dataUrl = await blobToBase64(file);
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
      setAudioPreviewUrl(URL.createObjectURL(file));
      setAudioBase64(dataUrl);
      setAudioMimeType(file.type || 'audio/mpeg');
      setAudioLabel(file.name);
    } catch {
      setMediaError('Failed to read selected audio file.');
    } finally {
      if (audioInputRef.current) audioInputRef.current.value = '';
    }
  };

  const clearAudio = () => {
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    setAudioPreviewUrl(null);
    setAudioBase64(null);
    setAudioMimeType(null);
    setAudioLabel('');
    setRecordSeconds(0);
  };

  const loadSampleScenario = async (scenario: SampleScenario, autoRun: boolean) => {
    setMediaError(null);
    setText(scenario.text);
    setLocation(scenario.location);
    setCoordinates(scenario.coordinates);
    clearAudio();

    let attachedImages: StoredImageAttachment[] = [];
    try {
      setCompressingPhotos(true);
      const compressed = await compressImageUrl(
        scenario.imagePath,
        scenario.imageName,
        1280,
        0.8
      );
      attachedImages = [
        {
          id: `sample-${scenario.id}`,
          name: compressed.name,
          mimeType: compressed.mimeType,
          dataUrl: compressed.dataUrl,
        },
      ];
      setImages(attachedImages);
    } catch {
      setImages([]);
    } finally {
      setCompressingPhotos(false);
    }

    if (autoRun) {
      await onSubmit({
        text: scenario.text,
        location: scenario.location,
        coordinates: scenario.coordinates,
        images: attachedImages,
        audioBase64: null,
        audioMimeType: null,
      });
    }
  };

  const canSubmit =
    !isSubmitting &&
    !compressingPhotos &&
    !isRecording &&
    (text.trim().length > 0 || images.length > 0 || Boolean(audioBase64));

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    await onSubmit({
      text,
      location,
      coordinates,
      images,
      audioBase64,
      audioMimeType,
    });
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const rem = (sec % 60).toString().padStart(2, '0');
    return `${mins}:${rem}`;
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
          {t.intakeHeading}
        </h1>
        <p className="max-w-3xl text-sm text-[#475569] leading-relaxed sm:text-base">
          {t.intakeSubheading}
        </p>
      </div>

      {/* Graceful API Failure Fallback with Immediate Tier-1 Helplines */}
      {errorMessage && (
        <EmergencyFallbackBanner
          errorMessage={errorMessage}
          language={language}
          onRetry={onRetryLast}
          isRetrying={isSubmitting}
        />
      )}

      {/* Primary Multimodal Intake Surface */}
      <form
        onSubmit={handleFormSubmit}
        className="rounded-xl border border-[#E2E8F0] bg-white"
      >
        {/* Text Description */}
        <div className="p-6">
          <label
            htmlFor="crisis-text"
            className="block text-sm font-semibold text-[#0F172A]"
          >
            {t.describeLabel}
          </label>
          <textarea
            id="crisis-text"
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t.describePlaceholder}
            className="mt-2 w-full resize-y rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 text-sm text-[#0F172A] leading-relaxed placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
          />

          {/* Location + GPS */}
          <div className="mt-5">
            <label
              htmlFor="crisis-location"
              className="block text-sm font-semibold text-[#0F172A]"
            >
              {t.locationLabel}
            </label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                id="crisis-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={t.locationPlaceholder}
                className="flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCaptureGps}
                disabled={gpsLoading}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {gpsLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1D4ED8]" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 text-[#1D4ED8]" />
                )}
                <span>
                  {gpsLoading
                    ? t.gpsCapturing
                    : coordinates
                      ? t.gpsCaptured
                      : t.useGps}
                </span>
              </button>
            </div>
            {coordinates && (
              <div className="mt-1.5 flex items-center gap-2 font-mono text-xs text-[#15803D] tabular-nums">
                <span>
                  GPS: {coordinates.lat.toFixed(5)}, {coordinates.lng.toFixed(5)}
                </span>
                <button
                  type="button"
                  onClick={() => setCoordinates(null)}
                  className="text-[#64748B] underline hover:text-[#0F172A] cursor-pointer"
                >
                  {t.clearAudio}
                </button>
              </div>
            )}
            {gpsError && <p className="mt-1.5 text-xs text-[#B45309]">{gpsError}</p>}
          </div>
        </div>

        {/* Multimodal Evidence Row: Photos + Voice */}
        <div className="grid grid-cols-1 divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] md:grid-cols-2 md:divide-x md:divide-y-0">
          {/* Photos & Screenshots */}
          <div className="p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#0F172A]">{t.photosLabel}</span>
              <span className="font-mono text-xs text-[#64748B] tabular-nums">
                {images.length}/4
              </span>
            </div>
            <p className="mt-1 text-xs text-[#64748B]">{t.photoHint}</p>

            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => handleFilesSelected(e.target.files)}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              disabled={images.length >= 4 || compressingPhotos}
              className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              {compressingPhotos ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1D4ED8]" />
              ) : (
                <Camera className="h-3.5 w-3.5 text-[#1D4ED8]" />
              )}
              <span>{t.addPhotos}</span>
            </button>

            {images.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {images.map((img) => (
                  <div
                    key={img.id}
                    className="group relative aspect-[4/3] overflow-hidden rounded-md border border-[#E2E8F0] bg-[#F1F5F9]"
                  >
                    <img
                      src={img.dataUrl}
                      alt={img.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(img.id)}
                      aria-label={`Remove ${img.name}`}
                      className="absolute right-1.5 top-1.5 rounded bg-[#0F172A]/80 p-1 text-white hover:bg-[#DC2626] transition-colors cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Voice Recording / Audio Upload */}
          <div className="p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#0F172A]">{t.voiceLabel}</span>
              {isRecording && (
                <span className="font-mono text-xs font-semibold text-[#DC2626] tabular-nums">
                  REC {formatTimer(recordSeconds)}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              {language === 'hi'
                ? 'Gemini हिन्दी और अंग्रेज़ी ऑडियो का सटीक प्रतिलेखन करता है'
                : 'Gemini transcribes Hindi, English, and Hinglish audio clips'}
            </p>

            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              onChange={(e) => handleAudioFileUpload(e.target.files)}
              className="hidden"
            />

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleRecording}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  isRecording
                    ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                    : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:bg-[#F1F5F9]'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>{t.stopRecording}</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    <span>{t.recordVoice}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                disabled={isRecording}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t.uploadAudio}</span>
              </button>
            </div>

            {audioPreviewUrl && (
              <div className="mt-4 space-y-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-[#0F172A]">
                    {audioLabel || t.audioReady}
                  </span>
                  <button
                    type="button"
                    onClick={clearAudio}
                    className="text-[#DC2626] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    {t.clearAudio}
                  </button>
                </div>
                <audio controls src={audioPreviewUrl} className="h-8 w-full" />
              </div>
            )}
          </div>
        </div>

        {mediaError && (
          <div className="border-t border-[#E2E8F0] bg-[#FFFBEB] px-6 py-2.5 text-xs font-medium text-[#B45309]">
            {mediaError}
          </div>
        )}

        {/* Submit Footer */}
        <div className="flex flex-col gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4 sm:flex-row sm:items-center sm:justify-between rounded-b-xl">
          <div className="text-xs text-[#475569]">
            {isSubmitting ? (
              <span className="inline-flex items-center gap-2 font-medium text-[#1D4ED8]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{progressStage || t.analyzingBtn}</span>
              </span>
            ) : (
              <span>
                {language === 'hi'
                  ? 'सत्यापित भारतीय हेल्पलाइन और स्थानीय सहायता खोज स्वतः सक्रिय होगी'
                  : 'Verified India helplines & parallel local search run automatically'}
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:bg-[#94A3B8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t.analyzingBtn}</span>
              </>
            ) : (
              <>
                <span>{t.analyzeBtn}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </form>

      {/* One-Click Demo-Proof Sample Scenarios */}
      <section className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 className="text-base font-semibold text-[#0F172A]">{t.samplesHeading}</h2>
          <p className="text-xs text-[#64748B]">{t.samplesNote}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {SAMPLE_SCENARIOS.map((scenario) => (
            <div
              key={scenario.id}
              className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F1F5F9]">
                {!brokenSamples[scenario.id] ? (
                  <img
                    src={scenario.imagePath}
                    alt={scenario.label[language]}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenSamples((prev) => ({ ...prev, [scenario.id]: true }))
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F1F5F9] p-4 text-center text-[#64748B]">
                    <ImageIcon className="h-6 w-6" />
                    <span className="text-xs font-medium">{scenario.label[language]}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    {scenario.label[language]}
                  </h3>
                  <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                    {scenario.tagline[language]}
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-[#64748B] truncate">
                    {scenario.location}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2 pt-3 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => loadSampleScenario(scenario, false)}
                    className="flex-1 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {t.loadSample}
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => loadSampleScenario(scenario, true)}
                    className="flex-1 rounded-md bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {t.runSampleNow}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

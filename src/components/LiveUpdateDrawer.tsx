import { Camera, Loader2, Mic, Square, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Language, StoredImageAttachment } from '../types.ts';
import { UI_COPY } from '../utils/i18n.ts';
import { blobToBase64, compressImageFile } from '../utils/media.ts';

export interface LiveUpdatePayload {
  text: string;
  images: StoredImageAttachment[];
  audioBase64: string | null;
  audioMimeType: string | null;
}

interface LiveUpdateDrawerProps {
  language: Language;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmitUpdate: (payload: LiveUpdatePayload) => Promise<void>;
}

export function LiveUpdateDrawer({
  language,
  isSubmitting,
  onClose,
  onSubmitUpdate,
}: LiveUpdateDrawerProps) {
  const t = UI_COPY[language];
  const [text, setText] = useState('');
  const [images, setImages] = useState<StoredImageAttachment[]>([]);
  const [compressing, setCompressing] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [audioMimeType, setAudioMimeType] = useState<string | null>(null);
  const [audioName, setAudioName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const photoRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const handlePhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setCompressing(true);
    try {
      const next: StoredImageAttachment[] = [];
      for (const file of Array.from(files).slice(0, 2)) {
        if (!file.type.startsWith('image/')) continue;
        const compressed = await compressImageFile(file, 1280, 0.8);
        next.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: compressed.name,
          mimeType: compressed.mimeType,
          dataUrl: compressed.dataUrl,
        });
      }
      setImages((prev) => [...prev, ...next].slice(0, 2));
    } catch {
      setError('Could not process attached image.');
    } finally {
      setCompressing(false);
      if (photoRef.current) photoRef.current.value = '';
    }
  };

  const handleToggleRec = async () => {
    setError(null);
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Microphone unavailable. Please upload an audio file or enter text.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) return;
        const dataUrl = await blobToBase64(blob);
        setAudioBase64(dataUrl);
        setAudioMimeType((recorder.mimeType || 'audio/webm').split(';')[0]);
        setAudioName(language === 'hi' ? 'नया वॉइस अपडेट' : 'Live voice update');
      };

      recorderRef.current = recorder;
      recorder.start();
      setRecordSeconds(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    } catch {
      setError('Microphone access denied.');
    }
  };

  const handleAudioUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await blobToBase64(file);
      setAudioBase64(dataUrl);
      setAudioMimeType(file.type || 'audio/mpeg');
      setAudioName(file.name);
    } catch {
      setError('Could not read audio file.');
    } finally {
      if (audioRef.current) audioRef.current.value = '';
    }
  };

  const canSubmit =
    !isSubmitting &&
    !compressing &&
    !isRecording &&
    (text.trim().length > 0 || images.length > 0 || Boolean(audioBase64));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    await onSubmitUpdate({ text, images, audioBase64, audioMimeType });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-5 space-y-4 no-print"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A]">{t.updateDrawerTitle}</h3>
          <p className="mt-0.5 text-xs text-[#475569]">{t.updateDrawerDesc}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.cancel}
          className="rounded p-1 text-[#475569] hover:bg-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <textarea
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={
          language === 'hi'
            ? 'नया अपडेट लिखें (जैसे: "पानी घुटनों से ऊपर आ गया है, लेकिन स्कूल बस सुरक्षित ऊंचे स्थान पर पहुंच गई है...")'
            : 'Describe what changed (e.g., "Water has dropped slightly, municipal pump arrived, power substation rumour confirmed false...")'
        }
        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
      />

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={photoRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => handlePhotos(e.target.files)}
          className="hidden"
        />
        <input
          ref={audioRef}
          type="file"
          accept="audio/*"
          onChange={(e) => handleAudioUpload(e.target.files)}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => photoRef.current?.click()}
          disabled={images.length >= 2 || compressing}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap cursor-pointer"
        >
          <Camera className="h-3.5 w-3.5 text-[#1D4ED8]" />
          <span>{t.addPhotos}</span>
        </button>

        <button
          type="button"
          onClick={handleToggleRec}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
            isRecording
              ? 'bg-[#DC2626] text-white'
              : 'border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
          }`}
        >
          {isRecording ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" />
              <span className="font-mono tabular-nums">
                {t.stopRecording} ({recordSeconds}s)
              </span>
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
          onClick={() => audioRef.current?.click()}
          disabled={isRecording}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569] hover:text-[#0F172A] whitespace-nowrap cursor-pointer"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>{t.uploadAudio}</span>
        </button>

        {audioBase64 && (
          <span className="text-xs font-medium text-[#15803D]">
            {audioName}{' '}
            <button
              type="button"
              onClick={() => {
                setAudioBase64(null);
                setAudioMimeType(null);
                setAudioName('');
              }}
              className="ml-1 text-[#DC2626] underline cursor-pointer"
            >
              {t.clearAudio}
            </button>
          </span>
        )}
      </div>

      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((img) => (
            <div
              key={img.id}
              className="relative h-16 w-24 overflow-hidden rounded border border-[#CBD5E1] bg-white"
            >
              <img
                src={img.dataUrl}
                alt={img.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setImages((prev) => prev.filter((i) => i.id !== img.id))}
                className="absolute right-1 top-1 rounded bg-[#0F172A]/75 p-0.5 text-white cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#BFDBFE]">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] hover:text-[#0F172A] whitespace-nowrap cursor-pointer"
        >
          {t.cancel}
        </button>
        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:bg-[#94A3B8] whitespace-nowrap cursor-pointer"
        >
          {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{t.submitUpdate}</span>
        </button>
      </div>
    </form>
  );
}

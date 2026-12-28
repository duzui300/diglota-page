import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface SimulatedStreamResult {
  readonly text: string;
  readonly isStreaming: boolean;
  readonly done: boolean;
  readonly progress: number;
}

function splitStreamChunks(input: string): string[] {
  if (!input) {
    return [];
  }
  const chunks: string[] = [];
  const tokenPattern = /\S+\s*|\s+/gu;
  const rawTokens = input.match(tokenPattern) ?? [input];
  for (const token of rawTokens) {
    if (token.length <= 6) {
      chunks.push(token);
      continue;
    }
    for (let i = 0; i < token.length; i += 3) {
      chunks.push(token.slice(i, i + 3));
    }
  }
  return chunks;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function cancelBrowserSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}

export function useSimulatedStream(
  fullText: string,
  triggerKey: string,
  enabled = true,
): SimulatedStreamResult {
  const chunks = useMemo(() => splitStreamChunks(fullText), [fullText]);
  const [visibleCount, setVisibleCount] = useState<number>(() =>
    enabled ? 0 : Number.MAX_SAFE_INTEGER,
  );

  useEffect(() => {
    if (!enabled || chunks.length === 0 || prefersReducedMotion()) {
      setVisibleCount(chunks.length);
      return;
    }

    setVisibleCount(1);
    let current = 1;
    const timer = window.setInterval(() => {
      current += 1;
      if (current >= chunks.length) {
        setVisibleCount(chunks.length);
        window.clearInterval(timer);
      } else {
        setVisibleCount(current);
      }
    }, 18);

    return () => {
      window.clearInterval(timer);
    };
  }, [chunks, triggerKey, enabled]);

  const total = chunks.length;

  if (!enabled || total === 0 || visibleCount >= total) {
    return {
      text: fullText,
      isStreaming: false,
      done: true,
      progress: 1,
    };
  }

  return {
    text: chunks.slice(0, visibleCount).join(''),
    isStreaming: true,
    done: false,
    progress: visibleCount / total,
  };
}

export interface SpeechPreviewRequest {
  readonly text: string;
  readonly locale: string;
  readonly rate?: number;
}

export interface SpeechPreviewControls {
  readonly isPlaying: boolean;
  readonly progress: number;
  readonly usingFallback: boolean;
  readonly speak: (request: SpeechPreviewRequest) => void;
  readonly stop: () => void;
}

export function useSpeechPreview(): SpeechPreviewControls {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [usingFallback, setUsingFallback] = useState(false);

  const timerRef = useRef<number | null>(null);
  const fallbackTimeoutRef = useRef<number | null>(null);
  const sessionRef = useRef(0);

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (fallbackTimeoutRef.current !== null) {
      window.clearTimeout(fallbackTimeoutRef.current);
      fallbackTimeoutRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    sessionRef.current += 1;
    clearTimers();
    cancelBrowserSpeech();
    setIsPlaying(false);
    setProgress(0);
    setUsingFallback(false);
  }, [clearTimers]);

  const startProgressClock = useCallback(
    (durationMs: number, sessionId: number, fallback: boolean) => {
      clearTimers();
      setUsingFallback(fallback);
      setIsPlaying(true);
      setProgress(0.02);
      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        if (sessionRef.current !== sessionId) {
          clearTimers();
          return;
        }
        const elapsed = Date.now() - startedAt;
        const ratio = Math.min(1, elapsed / durationMs);
        setProgress(ratio);
        if (ratio >= 1 && fallback) {
          clearTimers();
          setIsPlaying(false);
        }
      }, 45);
    },
    [clearTimers],
  );

  const speak = useCallback(
    (request: SpeechPreviewRequest) => {
      if (typeof window === 'undefined') {
        return;
      }
      stop();
      const sessionId = sessionRef.current;
      const rate = request.rate ?? 0.95;
      const estimatedMs = Math.max(
        1600,
        Math.min(6400, Math.round((request.text.length * 68) / Math.max(0.5, rate))),
      );

      const canSynthesize =
        'speechSynthesis' in window &&
        typeof window.SpeechSynthesisUtterance === 'function';

      if (!canSynthesize) {
        startProgressClock(estimatedMs, sessionId, true);
        return;
      }

      const langPrefix = request.locale.split('-')[0]?.toLowerCase() ?? '';
      const voices = window.speechSynthesis.getVoices();
      const matchingVoice = voices.find((voice) =>
        voice.lang.toLowerCase().startsWith(langPrefix),
      );

      if (voices.length > 0 && !matchingVoice) {
        startProgressClock(estimatedMs, sessionId, true);
        return;
      }

      try {
        const utterance = new window.SpeechSynthesisUtterance(request.text);
        utterance.lang = request.locale;
        utterance.rate = rate;
        if (matchingVoice) {
          utterance.voice = matchingVoice;
        }

        let started = false;
        utterance.onstart = () => {
          if (sessionRef.current !== sessionId) {
            return;
          }
          started = true;
          if (fallbackTimeoutRef.current !== null) {
            window.clearTimeout(fallbackTimeoutRef.current);
            fallbackTimeoutRef.current = null;
          }
          startProgressClock(estimatedMs, sessionId, false);
        };
        utterance.onend = () => {
          if (sessionRef.current !== sessionId) {
            return;
          }
          clearTimers();
          setProgress(1);
          setIsPlaying(false);
        };
        utterance.onerror = () => {
          if (sessionRef.current !== sessionId) {
            return;
          }
          startProgressClock(estimatedMs, sessionId, true);
        };

        window.speechSynthesis.speak(utterance);

        // Headless browsers and voiceless OS locales often enqueue without firing onstart.
        fallbackTimeoutRef.current = window.setTimeout(() => {
          if (sessionRef.current === sessionId && !started) {
            cancelBrowserSpeech();
            startProgressClock(estimatedMs, sessionId, true);
          }
        }, 320);
      } catch {
        startProgressClock(estimatedMs, sessionId, true);
      }
    },
    [clearTimers, startProgressClock, stop],
  );

  useEffect(() => {
    return () => {
      sessionRef.current += 1;
      clearTimers();
      cancelBrowserSpeech();
    };
  }, [clearTimers]);

  return {
    isPlaying,
    progress,
    usingFallback,
    speak,
    stop,
  };
}

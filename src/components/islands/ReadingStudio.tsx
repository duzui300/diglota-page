import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { LANGUAGE_PROFILES } from '../../data/language-profiles';
import { STUDIO_FIXTURES, STUDIO_PAIR_ORDER } from '../../data/studio-fixtures';
import {
  PLAYBACK_RATE_STEPS,
  createInitialStudioState,
  studioReducer,
} from '../../engine/reducer';
import {
  findSentenceById,
  findSentenceForWord,
  findTokenById,
  getEffectiveStage,
} from '../../engine/selectors';
import type {
  AidMode,
  GlossMode,
  ReadingMode,
  SentenceUnit,
  StudioPairId,
  WordToken,
} from '../../engine/types';
import { useSimulatedStream, useSpeechPreview } from '../../engine/use-stream';
import { TokenSpan } from '../primitives/TokenSpan';

interface AnchorCoords {
  readonly top: number;
  readonly left: number;
}

const GLOSS_MODES: ReadonlyArray<{ readonly id: GlossMode; readonly label: string }> = [
  { id: 'adaptive', label: 'Adaptive' },
  { id: 'all', label: 'All' },
  { id: 'off', label: 'Off' },
];

const AID_MODE_LABELS: Readonly<Record<AidMode, string>> = {
  adaptive: 'Auto',
  all: 'All',
  on: 'On',
  off: 'Off',
};

const POPOVER_WIDTH = 352;
const SELECTION_BAR_WIDTH = 224;

function computeAnchorPosition(
  container: HTMLElement | null,
  rect: DOMRect | null,
  overlayWidth: number,
  placement: 'below' | 'above',
): AnchorCoords {
  if (!container || !rect) {
    return { top: 48, left: 0 };
  }
  const containerRect = container.getBoundingClientRect();
  const maxLeft = Math.max(0, containerRect.width - overlayWidth);
  const centeredLeft =
    rect.left - containerRect.left + rect.width / 2 - overlayWidth / 2;
  const left = Math.round(Math.max(0, Math.min(centeredLeft, maxLeft)));

  if (placement === 'above') {
    const rawTop = rect.top - containerRect.top - 44;
    const top = Math.round(
      rawTop < 8 ? rect.bottom - containerRect.top + 8 : rawTop,
    );
    return { top, left };
  }

  return {
    top: Math.round(rect.bottom - containerRect.top + 8),
    left,
  };
}

function normalizeLookupKey(value: string): string {
  return value.trim().toLowerCase();
}

function findTokenForChip(
  sentences: ReadonlyArray<SentenceUnit>,
  label: string,
): WordToken | undefined {
  const needle = normalizeLookupKey(label);
  for (const sentence of sentences) {
    for (const token of sentence.tokens) {
      if (token.role !== 'target') {
        continue;
      }
      const candidates = [
        token.text,
        token.lookup?.lemma ?? '',
        token.aid?.kind === 'inline-tashkeel' ? token.aid.bare : '',
      ];
      if (
        candidates.some((candidate) => {
          const norm = normalizeLookupKey(candidate);
          return norm === needle || norm.includes(needle) || needle.includes(norm);
        })
      ) {
        return token;
      }
    }
  }
  for (const sentence of sentences) {
    const firstTarget = sentence.tokens.find((token) => token.role === 'target');
    if (firstTarget) {
      return firstTarget;
    }
  }
  return undefined;
}

function sentenceDisplayText(sentence: SentenceUnit): string {
  return sentence.tokens
    .map((token) => `${token.spaceBefore ? ' ' : ''}${token.text}${token.spaceAfter ? ' ' : ''}`)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

function renderInlineGlossText(text: string) {
  const parts = text.split(/(\(\*[^*]+?\*\))/g);
  return parts.map((part, index) => {
    const match = /^\(\*(.+?)\*\)$/.exec(part);
    if (match) {
      return (
        <span key={index} className="dg-gloss" dir="ltr">
          ({match[1]})
        </span>
      );
    }
    return part;
  });
}

export default function ReadingStudio() {
  const prefersReduced = useReducedMotion();
  const [state, dispatch] = useReducer(
    studioReducer,
    'en-es',
    createInitialStudioState,
  );
  const [replayNonce, setReplayNonce] = useState(0);
  const [popoverCoords, setPopoverCoords] = useState<AnchorCoords>({ top: 56, left: 0 });
  const [selectionCoords, setSelectionCoords] = useState<AnchorCoords>({ top: 40, left: 0 });
  const [finishedPairs, setFinishedPairs] = useState<Partial<Record<StudioPairId, boolean>>>({});
  const [exportCopied, setExportCopied] = useState(false);

  const bookColRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const selectionBarRef = useRef<HTMLDivElement | null>(null);
  const exportTimerRef = useRef<number | null>(null);

  const speech = useSpeechPreview();
  const fixture = STUDIO_FIXTURES[state.pairId];

  const activeSentenceIndex = useMemo(() => {
    const idx = fixture.sentences.findIndex((s) => s.id === state.activeSentenceId);
    return idx >= 0 ? idx : 0;
  }, [fixture.sentences, state.activeSentenceId]);

  const activeSentence = fixture.sentences[activeSentenceIndex] ?? fixture.sentences[0];
  const playbackRate = PLAYBACK_RATE_STEPS[state.playbackRateIndex] ?? 1.0;

  const popoverToken = useMemo(() => {
    if (state.popover.kind !== 'word') {
      return undefined;
    }
    return findTokenById(fixture, state.popover.wordId);
  }, [fixture, state.popover]);

  const popoverSentence = useMemo(() => {
    if (state.popover.kind === 'sentence') {
      return findSentenceById(fixture, state.popover.sentenceId) ?? activeSentence;
    }
    if (state.popover.kind === 'word') {
      return findSentenceForWord(fixture, state.popover.wordId) ?? activeSentence;
    }
    return activeSentence;
  }, [fixture, state.popover, activeSentence]);

  const selectedBarSentence = useMemo(
    () =>
      state.selectedSentenceId
        ? findSentenceById(fixture, state.selectedSentenceId)
        : undefined,
    [fixture, state.selectedSentenceId],
  );

  const hasActiveRuby = useMemo(
    () =>
      fixture.availableAids.some(
        (aid) => aid.kind === 'ruby' && state.aidModes[aid.id] !== 'off',
      ),
    [fixture.availableAids, state.aidModes],
  );

  const isCjkScript = useMemo(
    () => fixture.availableAids.some((aid) => aid.kind === 'ruby'),
    [fixture.availableAids],
  );

  const speakSentence = useCallback(
    (sentence: SentenceUnit, targetOnly = state.audioTargetOnly, rate = playbackRate) => {
      const text = targetOnly ? sentence.audio.targetText : sentence.audio.bilingualText;
      const locale = targetOnly ? sentence.audio.targetLocale : sentence.audio.baseLocale;
      speech.speak({ text, locale, rate: Number((sentence.audio.rate * rate).toFixed(2)) });
    },
    [playbackRate, speech, state.audioTargetOnly],
  );

  const anchorToElement = useCallback(
    (el: HTMLElement | null, placement: 'below' | 'above') => {
      const rect = el ? el.getBoundingClientRect() : null;
      if (placement === 'below') {
        setPopoverCoords(computeAnchorPosition(bookColRef.current, rect, POPOVER_WIDTH, 'below'));
      } else {
        setSelectionCoords(
          computeAnchorPosition(bookColRef.current, rect, SELECTION_BAR_WIDTH, 'above'),
        );
      }
    },
    [],
  );

  const openWordById = useCallback(
    (wordId: string, anchorEl?: HTMLElement | null) => {
      const resolvedAnchor =
        anchorEl ??
        bookColRef.current?.querySelector<HTMLElement>(`[data-word-id="${wordId}"]`) ??
        null;
      anchorToElement(resolvedAnchor, 'below');
      dispatch({ type: 'OPEN_WORD_POPOVER', wordId });
    },
    [anchorToElement],
  );

  const openSentenceSelectionBar = useCallback(
    (sentenceId: string, anchorRect?: DOMRect | null) => {
      if (anchorRect) {
        setSelectionCoords(
          computeAnchorPosition(bookColRef.current, anchorRect, SELECTION_BAR_WIDTH, 'above'),
        );
      } else {
        const sentEl =
          bookColRef.current?.querySelector<HTMLElement>(
            `[data-sentence-id="${sentenceId}"]`,
          ) ?? null;
        anchorToElement(sentEl, 'above');
      }
      dispatch({ type: 'SELECT_SENTENCE_BAR', sentenceId });
    },
    [anchorToElement],
  );

  const openSentencePopover = useCallback(
    (sentenceId: string, action: 'translate' | 'explain') => {
      const sentEl =
        bookColRef.current?.querySelector<HTMLElement>(
          `[data-sentence-id="${sentenceId}"]`,
        ) ?? null;
      anchorToElement(sentEl, 'below');
      dispatch({ type: 'OPEN_SENTENCE_POPOVER', sentenceId, action });
      setReplayNonce((n) => n + 1);
    },
    [anchorToElement],
  );

  useEffect(() => {
    const win = window as Window & { __diglotaPendingPair?: StudioPairId };

    const handlePairEvent = (event: Event) => {
      const custom = event as CustomEvent<StudioPairId>;
      const nextPairId = custom.detail;
      if (nextPairId && STUDIO_PAIR_ORDER.includes(nextPairId)) {
        delete win.__diglotaPendingPair;
        speech.stop();
        dispatch({ type: 'SELECT_PAIR', pairId: nextPairId });
        setReplayNonce((n) => n + 1);
      }
    };

    const pendingPair = win.__diglotaPendingPair;
    if (pendingPair && STUDIO_PAIR_ORDER.includes(pendingPair)) {
      delete win.__diglotaPendingPair;
      dispatch({ type: 'SELECT_PAIR', pairId: pendingPair });
      setReplayNonce((n) => n + 1);
    }

    window.addEventListener('diglota:select-pair', handlePairEvent);
    return () => {
      window.removeEventListener('diglota:select-pair', handlePairEvent);
    };
  }, [speech.stop]);

  useEffect(() => {
    if (state.popover.kind === 'closed' && !state.selectedSentenceId) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dispatch({ type: 'CLOSE_POPOVER' });
        dispatch({ type: 'SELECT_SENTENCE_BAR', sentenceId: null });
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) {
        return;
      }
      if (
        popoverRef.current?.contains(target) ||
        selectionBarRef.current?.contains(target) ||
        target.closest('[data-word-id]') ||
        target.closest('.dg-sent-play') ||
        target.closest('.dg-unknown-chip') ||
        target.closest('.dg-vocab-term') ||
        target.closest('.dg-book-sentence-actions')
      ) {
        return;
      }
      dispatch({ type: 'CLOSE_POPOVER' });
      dispatch({ type: 'SELECT_SENTENCE_BAR', sentenceId: null });
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [state.popover.kind, state.selectedSentenceId]);

  const handleProseMouseUp = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) {
      return;
    }
    const text = selection.toString().trim();
    if (text.length < 2) {
      return;
    }
    const anchorNode = selection.anchorNode;
    const el =
      anchorNode?.nodeType === 1
        ? (anchorNode as HTMLElement)
        : anchorNode?.parentElement;
    const sentEl = el?.closest<HTMLElement>('[data-sentence-id]');
    const sentenceId = sentEl?.dataset.sentenceId;
    if (!sentenceId) {
      return;
    }
    const rangeRect = selection.getRangeAt(0).getBoundingClientRect();
    if (rangeRect.width === 0 && rangeRect.height === 0) {
      return;
    }
    openSentenceSelectionBar(sentenceId, rangeRect);
  };

  const grammarCombinedText = useMemo(
    () => popoverSentence.grammarPoints.map((point) => point.detail).join('\n'),
    [popoverSentence],
  );

  const isExplainPopover =
    state.popover.kind === 'sentence' && state.popover.action === 'explain';
  const isTranslatePopover =
    state.popover.kind === 'sentence' && state.popover.action === 'translate';

  const grammarStream = useSimulatedStream(
    grammarCombinedText,
    `${state.pairId}-${popoverSentence.id}-explain-${replayNonce}`,
    isExplainPopover,
  );

  const grammarChunks = useMemo(() => {
    let remaining = grammarStream.text.length;
    return popoverSentence.grammarPoints.map((point, index) => {
      const len = point.detail.length;
      const visible =
        remaining <= 0 ? '' : point.detail.slice(0, Math.min(len, remaining));
      remaining = Math.max(
        0,
        remaining -
          len -
          (index < popoverSentence.grammarPoints.length - 1 ? 1 : 0),
      );
      return {
        point,
        visible,
        isCurrent:
          grammarStream.isStreaming && visible.length > 0 && visible.length < len,
      };
    });
  }, [
    grammarStream.isStreaming,
    grammarStream.text.length,
    popoverSentence.grammarPoints,
  ]);

  const translationFullText = state.translationReversed
    ? popoverSentence.translation.toTarget
    : popoverSentence.translation.toBase;

  const translationStream = useSimulatedStream(
    translationFullText,
    `${state.pairId}-${popoverSentence.id}-translate-${state.translationReversed ? 'rev' : 'fwd'}-${replayNonce}`,
    isTranslatePopover,
  );

  const translateTargetName = state.translationReversed
    ? fixture.targetName
    : fixture.baseName;
  const translateOtherName = state.translationReversed
    ? fixture.baseName
    : fixture.targetName;

  const pillTransition = prefersReduced
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 460, damping: 36 };

  const fadeTransition = prefersReduced
    ? { duration: 0 }
    : { duration: 0.16, ease: [0.22, 1, 0.36, 1] as const };

  const readingModeOptions: ReadonlyArray<{ readonly id: ReadingMode; readonly label: string }> = [
    { id: 'diglot', label: 'Diglot' },
    { id: 'fade', label: `Fade ${fixture.baseName}` },
    { id: 'target', label: `${fixture.targetName} only` },
  ];

  useEffect(() => {
    return () => {
      if (exportTimerRef.current !== null) {
        window.clearTimeout(exportTimerRef.current);
      }
    };
  }, []);

  const readerFontPx = 20 + state.fontSizeStep * 2;
  const isFinished = Boolean(finishedPairs[state.pairId]);
  const readingProgressPct = isFinished
    ? 100
    : Math.round(
        ((activeSentenceIndex + 1) / Math.max(1, fixture.sentences.length)) * 100,
      );

  const totalFocusCount = fixture.focusVocab.length;
  const savedFocusCount = fixture.focusVocab.filter((item) =>
    state.savedWordIds.includes(item.tokenId),
  ).length;
  const deckProgressPct =
    totalFocusCount > 0 ? Math.round((savedFocusCount / totalFocusCount) * 100) : 0;

  const meterTransition = prefersReduced
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 300, damping: 32 };

  const handleToggleFinished = () => {
    setFinishedPairs((prev) => ({
      ...prev,
      [state.pairId]: !prev[state.pairId],
    }));
  };

  const handleExportMarkdown = () => {
    const savedLines = fixture.focusVocab
      .filter((item) => state.savedWordIds.includes(item.tokenId))
      .map((item) => `- ${item.term} — ${item.gloss}`);
    const markdown = [
      `# ${fixture.nativeTitle}`,
      '',
      ...fixture.sentences.map((sentence) => sentenceDisplayText(sentence)),
      ...(savedLines.length > 0 ? ['', '## Saved vocabulary', ...savedLines] : []),
    ].join('\n');

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(markdown).catch(() => {});
    }
    setExportCopied(true);
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
    }
    exportTimerRef.current = window.setTimeout(() => {
      setExportCopied(false);
    }, 1800);
  };

  const handleToggleReadAloud = () => {
    if (state.playerOpen) {
      speech.stop();
      dispatch({ type: 'SET_PLAYER_OPEN', open: false });
      return;
    }
    dispatch({
      type: 'SET_PLAYER_OPEN',
      open: true,
      sentenceId: activeSentence.id,
    });
    speakSentence(activeSentence);
  };

  const handleStepSentence = (delta: -1 | 1) => {
    const nextIdx = activeSentenceIndex + delta;
    if (nextIdx < 0 || nextIdx >= fixture.sentences.length) {
      return;
    }
    const nextSentence = fixture.sentences[nextIdx];
    dispatch({ type: 'SET_ACTIVE_SENTENCE', sentenceId: nextSentence.id });
    if (speech.isPlaying) {
      speakSentence(nextSentence);
    }
  };

  const handlePlayWordText = (text: string) => {
    speech.speak({
      text,
      locale: popoverSentence.audio.targetLocale,
      rate: Number((popoverSentence.audio.rate * playbackRate).toFixed(2)),
    });
  };

  const isTargetOnlyMode = state.readingMode === 'target';
  const popoverWordSaved = Boolean(
    popoverToken && state.savedWordIds.includes(popoverToken.id),
  );

  return (
    <div className="dg-studio-wrap">
      <div className="studio-pair-head">
        <div
          className="studio-pair-bar"
          role="tablist"
          aria-label="Language pair showcases"
        >
          {STUDIO_PAIR_ORDER.map((pairId) => {
            const pair = STUDIO_FIXTURES[pairId];
            const isActive = pairId === state.pairId;
            const nativeTarget = LANGUAGE_PROFILES[pair.targetLang].nativeName;
            return (
              <button
                key={pairId}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`studio-pair-tab${isActive ? ' is-active' : ''}`}
                onClick={() => {
                  speech.stop();
                  setExportCopied(false);
                  dispatch({ type: 'SELECT_PAIR', pairId });
                  setReplayNonce((n) => n + 1);
                }}
              >
                {isActive ? (
                  <motion.span
                    layoutId="studio-pair-pill"
                    className="studio-pair-pill"
                    transition={pillTransition}
                  />
                ) : null}
                <span>{pair.label}</span>
                <span
                  className="studio-pair-native"
                  lang={pair.targetLang}
                  dir={pair.targetDir}
                >
                  {nativeTarget}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="dg-app-frame"
        style={{ ['--studio-reader-size' as string]: `${readerFontPx}px` }}
      >
        <div className="dg-reader-bar" role="toolbar" aria-label="Reader controls">
          <span className="dg-reader-back">Back to library</span>

          <div
            className="dg-reader-progress"
            role="progressbar"
            aria-label="Article reading progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={readingProgressPct}
          >
            <div
              className="dg-reader-progress-fill"
              style={{ width: `${readingProgressPct}%` }}
            />
          </div>

          <div className="dg-reader-controls">
            <div className="dg-reader-seg" role="group" aria-label="Reading mode">
              {readingModeOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={state.readingMode === option.id ? 'is-active' : ''}
                  aria-pressed={state.readingMode === option.id}
                  onClick={() =>
                    dispatch({ type: 'SET_READING_MODE', mode: option.id })
                  }
                >
                  {option.label}
                </button>
              ))}
            </div>

            {fixture.availableAids.length > 0 ? (
              <div className="dg-reader-aids">
                {fixture.availableAids.map((aidConfig) => {
                  const currentMode =
                    state.aidModes[aidConfig.id] ?? aidConfig.defaultMode;
                  if (aidConfig.kind === 'phonetic-ipa') {
                    const isOn = currentMode === 'on';
                    return (
                      <button
                        key={aidConfig.id}
                        type="button"
                        className={`dg-aid-toggle${isOn ? ' is-active' : ''}`}
                        aria-pressed={isOn}
                        onClick={() =>
                          dispatch({
                            type: 'SET_AID_MODE',
                            aidId: aidConfig.id,
                            mode: isOn ? 'off' : 'on',
                          })
                        }
                      >
                        {aidConfig.label}
                      </button>
                    );
                  }

                  return (
                    <div key={aidConfig.id} className="dg-aid-group">
                      <span className="dg-aid-label">{aidConfig.label}</span>
                      <div
                        className="dg-reader-seg"
                        role="group"
                        aria-label={`${aidConfig.label} display mode`}
                      >
                        {aidConfig.modes.map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            className={currentMode === mode ? 'is-active' : ''}
                            aria-pressed={currentMode === mode}
                            onClick={() =>
                              dispatch({
                                type: 'SET_AID_MODE',
                                aidId: aidConfig.id,
                                mode,
                              })
                            }
                          >
                            {AID_MODE_LABELS[mode]}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}

            <div
              className={`dg-reader-seg${isTargetOnlyMode ? ' is-disabled' : ''}`}
              role="group"
              aria-label="Inline glosses"
            >
              {GLOSS_MODES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={isTargetOnlyMode}
                  className={state.glossMode === item.id ? 'is-active' : ''}
                  aria-pressed={state.glossMode === item.id}
                  onClick={() =>
                    dispatch({ type: 'SET_GLOSS_MODE', mode: item.id })
                  }
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="dg-stepper" role="group" aria-label="Text size">
              <button
                type="button"
                aria-label="Decrease text size"
                disabled={state.fontSizeStep <= -2}
                onClick={() => dispatch({ type: 'STEP_FONT_SIZE', delta: -1 })}
              >
                A-
              </button>
              <button
                type="button"
                aria-label="Increase text size"
                disabled={state.fontSizeStep >= 3}
                onClick={() => dispatch({ type: 'STEP_FONT_SIZE', delta: 1 })}
              >
                A+
              </button>
            </div>

            <button
              type="button"
              className={`dg-read-aloud-btn${state.playerOpen ? ' is-active' : ''}`}
              aria-pressed={state.playerOpen}
              onClick={handleToggleReadAloud}
            >
              Read aloud
            </button>
          </div>
        </div>

        <div className="dg-book-layout">
          <div className="dg-book-col" ref={bookColRef}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.article
                key={fixture.pairId}
                initial={prefersReduced ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
                transition={fadeTransition}
              >
                <header className="dg-article-head">
                  <h3
                    className={`dg-article-title${isCjkScript ? ' is-cjk' : ''}${fixture.targetDir === 'rtl' ? ' is-rtl' : ''}`}
                    dir="auto"
                  >
                    {fixture.nativeTitle}
                  </h3>
                  <div className="dg-article-byline">Diglota Editorial</div>
                  <div className="dg-article-meta">
                    <span>{fixture.wordCount} words</span>
                    <span>
                      {fixture.targetPct}% {fixture.targetName}
                    </span>
                  </div>
                </header>

                <div className="dg-coverage-box">
                  <div>
                    <strong>{fixture.coveragePct}%</strong>{' '}
                    {fixture.coverageSummary.replace(/^\d+%\s*/, '')}
                  </div>
                  {fixture.newToYou.length > 0 ? (
                    <div className="dg-unknown-words">
                      <span className="dg-unknown-label">New to you</span>
                      {fixture.newToYou.map((word) => (
                        <button
                          key={word}
                          type="button"
                          className="dg-unknown-chip"
                          dir={fixture.targetDir}
                          lang={fixture.targetLang}
                          onClick={(event) => {
                            const matched = findTokenForChip(
                              fixture.sentences,
                              word,
                            );
                            if (matched) {
                              openWordById(matched.id, event.currentTarget);
                            }
                          }}
                        >
                          {word}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div
                  className={[
                    'dg-prose',
                    'dg-prose-body',
                    `mode-${state.readingMode}`,
                    hasActiveRuby ? 'has-ruby' : '',
                    isCjkScript ? 'is-cjk' : '',
                    fixture.targetDir === 'rtl' && isTargetOnlyMode ? 'is-rtl' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onMouseUp={handleProseMouseUp}
                >
                  {fixture.paragraphs.map((sentenceIds, paragraphIndex) => (
                    <p
                      key={`${fixture.pairId}-p-${paragraphIndex}`}
                      className="dg-paragraph"
                    >
                      {sentenceIds.map((sentenceId, idxInParagraph) => {
                        const sentence = findSentenceById(fixture, sentenceId);
                        if (!sentence) {
                          return null;
                        }
                        const isSpeaking =
                          state.playerOpen && state.activeSentenceId === sentence.id;
                        const isSelectedSent =
                          state.selectedSentenceId === sentence.id ||
                          (state.popover.kind === 'sentence' &&
                            state.popover.sentenceId === sentence.id);
                        const sentDir =
                          sentence.dir === 'rtl' ||
                          (isTargetOnlyMode && fixture.targetDir === 'rtl')
                            ? 'rtl'
                            : 'ltr';

                        return (
                          <span
                            key={sentence.id}
                            data-sentence-id={sentence.id}
                            dir={sentDir}
                            className={[
                              'dg-sent',
                              isSpeaking ? 'is-speaking' : '',
                              isSpeaking && !speech.isPlaying ? 'is-paused' : '',
                              isSelectedSent ? 'is-selected-sent' : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                          >
                            {idxInParagraph > 0 ? ' ' : null}
                            <button
                              type="button"
                              className="dg-sent-play"
                              aria-label="Sentence actions: Hear, Translate, Explain"
                              title="Hear, Translate, or Explain this sentence"
                              onClick={(event) => {
                                const rect = event.currentTarget.getBoundingClientRect();
                                openSentenceSelectionBar(sentence.id, rect);
                              }}
                            >
                              ▸
                            </button>
                            {sentence.tokens.map((token) => (
                              <TokenSpan
                                key={token.id}
                                token={token}
                                readingMode={state.readingMode}
                                glossMode={state.glossMode}
                                aidModes={state.aidModes}
                                effectiveStage={getEffectiveStage(
                                  token,
                                  state.savedWordIds,
                                )}
                                isSelected={
                                  state.popover.kind === 'word' &&
                                  state.popover.wordId === token.id
                                }
                                isPeeked={state.peekedWordIds.includes(token.id)}
                                onSelectWord={(wordId, anchorEl) =>
                                  openWordById(wordId, anchorEl)
                                }
                                onPeekChange={(wordId, open) =>
                                  dispatch({ type: 'SET_PEEK', wordId, open })
                                }
                              />
                            ))}
                          </span>
                        );
                      })}
                    </p>
                  ))}
                </div>

                <div
                  className="dg-stage-legend"
                  aria-label="FSRS memory stage underlines"
                >
                  <span className="dg-legend-item">
                    <span
                      className="dg-legend-swatch stage-new"
                      aria-hidden="true"
                    />
                    <span>New</span>
                  </span>
                  <span className="dg-legend-item">
                    <span
                      className="dg-legend-swatch stage-learning"
                      aria-hidden="true"
                    />
                    <span>Learning</span>
                  </span>
                  <span className="dg-legend-item">
                    <span
                      className="dg-legend-swatch stage-young"
                      aria-hidden="true"
                    />
                    <span>Young</span>
                  </span>
                  <span className="dg-legend-item">
                    <span
                      className="dg-legend-swatch stage-mature"
                      aria-hidden="true"
                    />
                    <span>Mature (adaptive aids fade)</span>
                  </span>
                </div>

                <div className="dg-book-footer">
                  <div className="dg-book-sentence-bar">
                    <span className="dg-book-footer-label">
                      Try sentence tools
                    </span>
                    <div
                      className="dg-book-sentence-actions"
                      role="group"
                      aria-label="Active sentence tools"
                    >
                      <button
                        type="button"
                        className="dg-sent-action-btn"
                        onClick={() => {
                          dispatch({
                            type: 'SET_PLAYER_OPEN',
                            open: true,
                            sentenceId: activeSentence.id,
                          });
                          speakSentence(activeSentence);
                        }}
                      >
                        Hear sentence
                      </button>
                      <button
                        type="button"
                        className="dg-sent-action-btn"
                        onClick={() =>
                          openSentencePopover(activeSentence.id, 'translate')
                        }
                      >
                        Translate sentence
                      </button>
                      <button
                        type="button"
                        className="dg-sent-action-btn"
                        onClick={() =>
                          openSentencePopover(activeSentence.id, 'explain')
                        }
                      >
                        Explain grammar
                      </button>
                    </div>
                  </div>

                  <div className="dg-book-mastery-row">
                    <div className="dg-deck-progress">
                      <span className="dg-deck-count">
                        {savedFocusCount} / {totalFocusCount} saved in deck
                      </span>
                      <div
                        className="dg-deck-meter"
                        role="progressbar"
                        aria-label="Focus vocabulary saved in deck"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={deckProgressPct}
                      >
                        <motion.div
                          className="dg-deck-meter-fill"
                          initial={false}
                          animate={{ width: `${deckProgressPct}%` }}
                          transition={meterTransition}
                        />
                      </div>
                    </div>

                    <div className="dg-book-local-actions">
                      <button
                        type="button"
                        className={`dg-finish-btn${isFinished ? ' is-finished' : ''}`}
                        aria-pressed={isFinished}
                        onClick={handleToggleFinished}
                      >
                        {isFinished ? 'Finished' : 'Mark as finished'}
                      </button>
                      <button
                        type="button"
                        className={`dg-export-pill${exportCopied ? ' is-copied' : ''}`}
                        aria-live="polite"
                        onClick={handleExportMarkdown}
                      >
                        {exportCopied ? 'Copied .md' : 'Export .md'}
                      </button>
                    </div>
                  </div>
                </div>
              </motion.article>
            </AnimatePresence>

            <AnimatePresence>
              {selectedBarSentence ? (
                <motion.div
                  ref={selectionBarRef}
                  key={`sel-${selectedBarSentence.id}`}
                  className="dg-selection-bar"
                  role="toolbar"
                  aria-label="Selection actions"
                  style={{
                    top: `${selectionCoords.top}px`,
                    left: `${selectionCoords.left}px`,
                  }}
                  initial={prefersReduced ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 2 }}
                  transition={fadeTransition}
                >
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'SELECT_SENTENCE_BAR', sentenceId: null });
                      dispatch({
                        type: 'SET_PLAYER_OPEN',
                        open: true,
                        sentenceId: selectedBarSentence.id,
                      });
                      speakSentence(selectedBarSentence);
                    }}
                  >
                    Hear
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openSentencePopover(selectedBarSentence.id, 'translate')
                    }
                  >
                    Translate
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openSentencePopover(selectedBarSentence.id, 'explain')
                    }
                  >
                    Explain
                  </button>
                </motion.div>
              ) : null}
            </AnimatePresence>

            <AnimatePresence>
              {state.popover.kind === 'word' && popoverToken?.lookup ? (
                <motion.div
                  ref={popoverRef}
                  key={`pop-word-${popoverToken.id}`}
                  className="dg-popover"
                  role="dialog"
                  aria-label={`Word lookup for ${popoverToken.lookup.lemma}`}
                  style={{
                    top: `${popoverCoords.top}px`,
                    left: `${popoverCoords.left}px`,
                  }}
                  initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 3 }}
                  transition={fadeTransition}
                >
                  <div className="dg-popover-head">
                    <div>
                      <div
                        className="dg-popover-term"
                        lang={popoverToken.lang}
                        dir={fixture.targetDir}
                      >
                        {popoverToken.lookup.lemma || popoverToken.text}
                      </div>
                      <div className="dg-popover-sub">
                        {[
                          popoverToken.lookup.pos,
                          popoverToken.lookup.displayForm &&
                          popoverToken.lookup.displayForm !==
                            popoverToken.lookup.lemma
                            ? `as “${popoverToken.lookup.displayForm}”`
                            : '',
                          popoverToken.lookup.sourceLabel,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="dg-pop-btn is-xs"
                      onClick={() => dispatch({ type: 'CLOSE_POPOVER' })}
                    >
                      Close
                    </button>
                  </div>

                  <div className="dg-popover-body">
                    {popoverToken.lookup.reading ||
                    popoverToken.lookup.hanja ||
                    popoverToken.lookup.ipa ? (
                      <div className="dg-popover-aids">
                        {popoverToken.lookup.reading ? (
                          <span className="dg-popover-aid">
                            {popoverToken.lookup.reading}
                          </span>
                        ) : null}
                        {popoverToken.lookup.hanja ? (
                          <span className="dg-popover-aid" lang="zh-Hant">
                            {popoverToken.lookup.hanja}
                          </span>
                        ) : null}
                        {popoverToken.lookup.ipa ? (
                          <span className="dg-popover-aid is-ipa">
                            {popoverToken.lookup.ipa}
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    {popoverToken.lookup.pronunciationNote ? (
                      <div className="dg-popover-pron-note">
                        {popoverToken.lookup.pronunciationNote}
                      </div>
                    ) : null}

                    <div className="dg-popover-gloss">
                      {popoverToken.lookup.gloss}
                    </div>
                    <p className="dg-popover-sense">
                      {popoverToken.lookup.sense}
                    </p>

                    {popoverToken.lookup.note ? (
                      <div className="dg-popover-note">
                        {popoverToken.lookup.note}
                      </div>
                    ) : null}

                    {state.popover.showFullEntry &&
                    popoverToken.lookup.fullEntry ? (
                      <div className="dg-popover-full-entry">
                        {popoverToken.lookup.fullEntry}
                      </div>
                    ) : null}

                    {popoverToken.lookup.example ? (
                      <div className="dg-popover-example-block">
                        <div className="dg-popover-example-row">
                          <div
                            className="dg-popover-ex"
                            lang={popoverToken.lang}
                            dir={fixture.targetDir}
                          >
                            {popoverToken.lookup.example}
                          </div>
                          <button
                            type="button"
                            className="dg-pop-btn is-xs"
                            onClick={() =>
                              handlePlayWordText(popoverToken.lookup!.example)
                            }
                          >
                            Hear
                          </button>
                        </div>
                        <div className="dg-popover-ex-base">
                          {popoverToken.lookup.exampleBase}
                        </div>
                      </div>
                    ) : null}

                    {popoverToken.lookup.related &&
                    popoverToken.lookup.related.length > 0 ? (
                      <div className="dg-popover-related">
                        also:{' '}
                        {popoverToken.lookup.related.map((term, index) => (
                          <span key={term}>
                            {index > 0 ? ', ' : ''}
                            <span
                              className="dg-popover-related-term"
                              lang={popoverToken.lang}
                              dir={fixture.targetDir}
                            >
                              {term}
                            </span>
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="dg-popover-actions">
                    <button
                      type="button"
                      className={`dg-pop-btn${popoverWordSaved ? ' is-saved' : ' is-primary'}`}
                      onClick={() =>
                        dispatch({
                          type: 'TOGGLE_SAVE_WORD',
                          wordId: popoverToken.id,
                        })
                      }
                    >
                      {popoverWordSaved ? 'Saved' : 'Save word'}
                    </button>
                    <button
                      type="button"
                      className="dg-pop-btn"
                      onClick={() =>
                        handlePlayWordText(
                          popoverToken.aid?.kind === 'inline-tashkeel'
                            ? popoverToken.aid.full
                            : popoverToken.text,
                        )
                      }
                    >
                      Hear it
                    </button>
                    {popoverToken.lookup.fullEntry ? (
                      <button
                        type="button"
                        className="dg-pop-btn"
                        aria-expanded={state.popover.showFullEntry}
                        onClick={() => dispatch({ type: 'TOGGLE_FULL_ENTRY' })}
                      >
                        {state.popover.showFullEntry
                          ? 'Hide entry'
                          : 'Full entry'}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="dg-pop-btn"
                      onClick={() =>
                        openSentencePopover(popoverSentence.id, 'explain')
                      }
                    >
                      Explain
                    </button>
                  </div>
                </motion.div>
              ) : null}

              {state.popover.kind === 'sentence' ? (
                <motion.div
                  ref={popoverRef}
                  key={`pop-sent-${popoverSentence.id}-${state.popover.action}`}
                  className="dg-popover"
                  role="dialog"
                  aria-label={
                    state.popover.action === 'translate'
                      ? `Translation into ${translateTargetName}`
                      : 'Grammar explanation'
                  }
                  style={{
                    top: `${popoverCoords.top}px`,
                    left: `${popoverCoords.left}px`,
                  }}
                  initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 3 }}
                  transition={fadeTransition}
                >
                  <div className="dg-popover-head">
                    <div>
                      <div className="dg-popover-term is-sentence" dir="auto">
                        {sentenceDisplayText(popoverSentence)}
                      </div>
                      <div className="dg-popover-sub">
                        {isTranslatePopover
                          ? `into ${translateTargetName}`
                          : 'grammar'}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="dg-pop-btn is-xs"
                      onClick={() => dispatch({ type: 'CLOSE_POPOVER' })}
                    >
                      Close
                    </button>
                  </div>

                  <div className="dg-popover-body">
                    {isTranslatePopover ? (
                      <>
                        <div
                          className="dg-popover-gloss"
                          dir={
                            state.translationReversed
                              ? fixture.targetDir
                              : 'ltr'
                          }
                          lang={
                            state.translationReversed
                              ? fixture.targetLang
                              : fixture.baseLang
                          }
                        >
                          {translationStream.text}
                          {translationStream.isStreaming ? (
                            <span
                              className="dg-stream-caret"
                              aria-hidden="true"
                            />
                          ) : null}
                        </div>
                        <div className="dg-popover-sense">
                          translated into {translateTargetName}
                        </div>
                        <p className="dg-translation-note">
                          {popoverSentence.translation.literalNote}
                        </p>
                      </>
                    ) : (
                      <div className="dg-explanation">
                        {grammarChunks.map(({ point, visible, isCurrent }) => (
                          <div
                            key={`${popoverSentence.id}-${point.heading}-${point.span}`}
                            className="dg-explanation-item"
                          >
                            <div>
                              <span className="dg-explanation-head">
                                {point.heading}
                              </span>
                              <span
                                className="dg-explanation-span"
                                lang={fixture.targetLang}
                                dir={fixture.targetDir}
                              >
                                {point.span}
                              </span>
                            </div>
                            <p className="dg-explanation-detail">
                              {visible}
                              {isCurrent ? (
                                <span
                                  className="dg-stream-caret"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="dg-popover-actions">
                    {isTranslatePopover ? (
                      <>
                        <button
                          type="button"
                          className="dg-pop-btn"
                          onClick={() => {
                            dispatch({ type: 'SWAP_TRANSLATION_DIRECTION' });
                            setReplayNonce((n) => n + 1);
                          }}
                        >
                          Switch to {translateOtherName}
                        </button>
                        <button
                          type="button"
                          className="dg-pop-btn"
                          onClick={() =>
                            openSentencePopover(popoverSentence.id, 'explain')
                          }
                        >
                          Explain
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="dg-pop-btn"
                          onClick={() =>
                            openSentencePopover(popoverSentence.id, 'translate')
                          }
                        >
                          Translate
                        </button>
                        <button
                          type="button"
                          className="dg-pop-btn"
                          onClick={() => setReplayNonce((n) => n + 1)}
                        >
                          Replay
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="dg-pop-btn"
                      onClick={() => {
                        dispatch({
                          type: 'SET_PLAYER_OPEN',
                          open: true,
                          sentenceId: popoverSentence.id,
                        });
                        speakSentence(popoverSentence);
                      }}
                    >
                      Hear
                    </button>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          <aside className="dg-rail" aria-label="Lesson marginalia">
            <section className="dg-rail-section">
              <h4 className="dg-rail-heading">Focus vocabulary</h4>
              {fixture.focusVocab.map((item) => {
                const isSaved = state.savedWordIds.includes(item.tokenId);
                return (
                  <div key={item.id} className="dg-vocab-item">
                    <div className="dg-vocab-body">
                      <span className="dg-vocab-line">
                        <button
                          type="button"
                          className="dg-vocab-term"
                          lang={fixture.targetLang}
                          dir={fixture.targetDir}
                          onClick={() => openWordById(item.tokenId)}
                        >
                          {item.term}
                        </button>
                        {item.reading || item.hanja ? (
                          <span className="dg-vocab-reading">
                            (
                            {[item.reading, item.hanja]
                              .filter(Boolean)
                              .join(' · ')}
                            )
                          </span>
                        ) : null}
                        <span className="dg-vocab-gloss">{item.gloss}</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      className={`dg-vocab-save${isSaved ? ' is-saved' : ''}`}
                      aria-pressed={isSaved}
                      onClick={() =>
                        dispatch({
                          type: 'TOGGLE_SAVE_WORD',
                          wordId: item.tokenId,
                        })
                      }
                    >
                      {isSaved ? 'Saved' : 'Save'}
                    </button>
                  </div>
                );
              })}
            </section>

            {fixture.recycledVocab.length > 0 ? (
              <section className="dg-rail-section">
                <h4 className="dg-rail-heading">Recycled vocabulary</h4>
                {fixture.recycledVocab.map((item) => (
                  <div key={item.term} className="dg-vocab-item">
                    <div className="dg-vocab-body">
                      <span className="dg-vocab-line">
                        <span
                          className="dg-vocab-term"
                          lang={fixture.targetLang}
                          dir={fixture.targetDir}
                        >
                          {item.term}
                        </span>
                        <span className="dg-vocab-gloss">{item.gloss}</span>
                      </span>
                      <p className="dg-vocab-context" dir="auto">
                        {item.contextSentence}
                      </p>
                    </div>
                  </div>
                ))}
              </section>
            ) : null}

            {fixture.grammarNotes.length > 0 ? (
              <section className="dg-rail-section">
                <h4 className="dg-rail-heading">Grammar</h4>
                {fixture.grammarNotes.map((note) => (
                  <div key={note.title} className="dg-grammar-note">
                    <strong className="dg-grammar-note-title">
                      {note.title}
                    </strong>
                    <p
                      className="dg-grammar-note-ex"
                      lang={fixture.targetLang}
                      dir={fixture.targetDir}
                    >
                      {renderInlineGlossText(note.example)}
                    </p>
                    <p className="dg-grammar-note-body">{note.explanation}</p>
                  </div>
                ))}
              </section>
            ) : null}
          </aside>
        </div>

        <AnimatePresence>
          {state.playerOpen ? (
            <motion.div
              className="dg-read-player-wrap"
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
              transition={fadeTransition}
            >
              <div
                className="dg-read-player"
                role="region"
                aria-label="Read aloud player"
              >
                <div className="dg-read-player-inner">
                  <button
                    type="button"
                    className="dg-player-btn"
                    disabled={activeSentenceIndex <= 0}
                    onClick={() => handleStepSentence(-1)}
                  >
                    ‹ Previous
                  </button>
                  <button
                    type="button"
                    className="dg-player-btn is-primary"
                    onClick={() => {
                      if (speech.isPlaying) {
                        speech.stop();
                      } else {
                        speakSentence(activeSentence);
                      }
                    }}
                  >
                    {speech.isPlaying ? 'Pause' : 'Play'}
                  </button>
                  <button
                    type="button"
                    className="dg-player-btn"
                    disabled={activeSentenceIndex >= fixture.sentences.length - 1}
                    onClick={() => handleStepSentence(1)}
                  >
                    Next ›
                  </button>
                  <span className="dg-read-player-pos">
                    {activeSentenceIndex + 1} / {fixture.sentences.length}
                  </span>
                  <span className="dg-read-player-spacer" />
                  <button
                    type="button"
                    className="dg-player-btn"
                    aria-label={`Playback speed ${playbackRate.toFixed(playbackRate === 0.75 ? 2 : 1)}x`}
                    onClick={() => {
                      const nextIdx =
                        (state.playbackRateIndex + 1) %
                        PLAYBACK_RATE_STEPS.length;
                      const nextRate = PLAYBACK_RATE_STEPS[nextIdx] ?? 1.0;
                      dispatch({ type: 'CYCLE_PLAYBACK_RATE' });
                      if (speech.isPlaying) {
                        speakSentence(activeSentence, state.audioTargetOnly, nextRate);
                      }
                    }}
                  >
                    {playbackRate === 0.75
                      ? '0.75×'
                      : `${playbackRate.toFixed(1)}×`}
                  </button>
                  <button
                    type="button"
                    className={`dg-player-btn${state.audioTargetOnly ? ' is-active' : ''}`}
                    aria-pressed={state.audioTargetOnly}
                    onClick={() => {
                      const nextTargetOnly = !state.audioTargetOnly;
                      dispatch({ type: 'TOGGLE_AUDIO_TARGET_ONLY' });
                      if (speech.isPlaying) {
                        speakSentence(activeSentence, nextTargetOnly, playbackRate);
                      }
                    }}
                  >
                    {fixture.targetName} only
                  </button>
                  <button
                    type="button"
                    className="dg-player-btn"
                    onClick={() => {
                      speech.stop();
                      dispatch({ type: 'SET_PLAYER_OPEN', open: false });
                    }}
                  >
                    Close
                  </button>
                </div>
                <div className="dg-read-player-track" aria-hidden="true">
                  <div
                    className="dg-read-player-fill"
                    style={{
                      width: `${Math.round(speech.progress * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

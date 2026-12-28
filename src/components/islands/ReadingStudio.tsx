import { useEffect, useMemo, useReducer, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { LANGUAGE_PROFILES } from '../../data/language-profiles';
import { STUDIO_FIXTURES, STUDIO_PAIR_ORDER } from '../../data/studio-fixtures';
import { createInitialStudioState, studioReducer } from '../../engine/reducer';
import {
  findSentenceById,
  findSentenceForWord,
  findTokenById,
  getEffectiveStage,
} from '../../engine/selectors';
import type {
  AidMode,
  GlossMode,
  MasteryStage,
  ReadingMode,
  SentenceActionKind,
  StudioPairId,
} from '../../engine/types';
import { useSimulatedStream, useSpeechPreview } from '../../engine/use-stream';
import { TokenSpan } from '../primitives/TokenSpan';

const READING_MODES: ReadonlyArray<{ readonly id: ReadingMode; readonly label: string }> = [
  { id: 'diglot', label: 'Diglot' },
  { id: 'fade', label: 'Fade base' },
  { id: 'target', label: 'Target only' },
];

const GLOSS_MODES: ReadonlyArray<{ readonly id: GlossMode; readonly label: string }> = [
  { id: 'adaptive', label: 'Adaptive' },
  { id: 'all', label: 'All' },
  { id: 'off', label: 'Off' },
];

const AID_MODE_LABELS: Readonly<Record<AidMode, string>> = {
  adaptive: 'Adaptive',
  all: 'All',
  on: 'On',
  off: 'Off',
};

const STAGE_LABELS: Readonly<Record<MasteryStage, string>> = {
  new: 'New',
  learning: 'Learning',
  young: 'Young',
  mature: 'Mature',
  due: 'Due',
};

const NEXT_STAGE_LABELS: Readonly<Record<MasteryStage, string>> = {
  new: 'Advance to Learning',
  learning: 'Advance to Young',
  young: 'Promote to Mature',
  mature: 'Reset to New',
  due: 'Advance to Young',
};

const SOURCE_LABELS: Readonly<Record<'offline-lexicon' | 'morphology' | 'local-llm', string>> = {
  'offline-lexicon': 'Offline SQLite lexicon',
  morphology: 'Morphology analyzer',
  'local-llm': 'Local context sense',
};

const SENTENCE_ACTIONS: ReadonlyArray<{
  readonly id: SentenceActionKind;
  readonly label: string;
  readonly shortLabel: string;
}> = [
  { id: 'explain', label: 'Explain grammar', shortLabel: 'Explain' },
  { id: 'translate', label: 'Translate', shortLabel: 'Translate' },
  { id: 'listen', label: 'Read aloud', shortLabel: 'Listen' },
];

export default function ReadingStudio() {
  const prefersReduced = useReducedMotion();
  const [state, dispatch] = useReducer(
    studioReducer,
    'en-es',
    createInitialStudioState,
  );
  const [replayNonce, setReplayNonce] = useState(0);
  const speech = useSpeechPreview();

  const fixture = STUDIO_FIXTURES[state.pairId];

  const activeSentence = useMemo(
    () =>
      findSentenceById(fixture, state.activeSentenceId) ?? fixture.sentences[0],
    [fixture, state.activeSentenceId],
  );

  const selectedToken = useMemo(
    () =>
      findTokenById(fixture, state.activeWordId) ??
      findTokenById(fixture, fixture.defaultWordId),
    [fixture, state.activeWordId],
  );

  const selectedStage: MasteryStage = selectedToken
    ? (getEffectiveStage(selectedToken, state.savedWordStages) ?? 'new')
    : 'new';

  const owningSentenceForWord = useMemo(
    () =>
      (selectedToken
        ? findSentenceForWord(fixture, selectedToken.id)
        : undefined) ?? activeSentence,
    [fixture, selectedToken, activeSentence],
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

  const grammarCombinedText = useMemo(
    () => activeSentence.grammarPoints.map((point) => point.detail).join('\n'),
    [activeSentence],
  );

  const grammarStream = useSimulatedStream(
    grammarCombinedText,
    `${state.pairId}-${activeSentence.id}-explain-${replayNonce}`,
    state.inspectLevel === 'sentence' && state.sentenceAction === 'explain',
  );

  const grammarChunks = useMemo(() => {
    let remaining = grammarStream.text.length;
    return activeSentence.grammarPoints.map((point, index) => {
      const len = point.detail.length;
      const visible =
        remaining <= 0 ? '' : point.detail.slice(0, Math.min(len, remaining));
      remaining = Math.max(0, remaining - len - (index < activeSentence.grammarPoints.length - 1 ? 1 : 0));
      return {
        point,
        visible,
        isCurrent:
          grammarStream.isStreaming &&
          visible.length > 0 &&
          visible.length < len,
      };
    });
  }, [activeSentence.grammarPoints, grammarStream.isStreaming, grammarStream.text.length]);

  const translationFullText = state.translationReversed
    ? activeSentence.translation.toTarget
    : activeSentence.translation.toBase;

  const translationStream = useSimulatedStream(
    translationFullText,
    `${state.pairId}-${activeSentence.id}-translate-${state.translationReversed ? 'rev' : 'fwd'}-${replayNonce}`,
    state.inspectLevel === 'sentence' && state.sentenceAction === 'translate',
  );

  const spokenText = state.audioTargetOnly
    ? activeSentence.audio.targetText
    : activeSentence.audio.bilingualText;

  const spokenLocale = state.audioTargetOnly
    ? activeSentence.audio.targetLocale
    : activeSentence.audio.baseLocale;

  const pillTransition = prefersReduced
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 460, damping: 36 };

  const panelTransition = prefersReduced
    ? { duration: 0 }
    : { duration: 0.18, ease: [0.22, 1, 0.36, 1] as const };

  const handleSelectPair = (pairId: StudioPairId) => {
    speech.stop();
    dispatch({ type: 'SELECT_PAIR', pairId });
    setReplayNonce((n) => n + 1);
  };

  const handleSelectSentenceAction = (
    sentenceId: string,
    action: SentenceActionKind,
  ) => {
    speech.stop();
    dispatch({ type: 'SELECT_SENTENCE', sentenceId, action });
    setReplayNonce((n) => n + 1);
    if (action === 'listen') {
      const targetSentence =
        findSentenceById(fixture, sentenceId) ?? activeSentence;
      const text = state.audioTargetOnly
        ? targetSentence.audio.targetText
        : targetSentence.audio.bilingualText;
      const locale = state.audioTargetOnly
        ? targetSentence.audio.targetLocale
        : targetSentence.audio.baseLocale;
      speech.speak({ text, locale, rate: targetSentence.audio.rate });
    }
  };

  const handlePlayWord = () => {
    if (!selectedToken) {
      return;
    }
    if (speech.isPlaying) {
      speech.stop();
      return;
    }
    const wordText =
      selectedToken.aid?.kind === 'inline-tashkeel'
        ? selectedToken.aid.full
        : selectedToken.text;
    speech.speak({
      text: wordText,
      locale: owningSentenceForWord.audio.targetLocale,
      rate: owningSentenceForWord.audio.rate,
    });
  };

  const handleToggleSentenceAudio = () => {
    if (speech.isPlaying) {
      speech.stop();
      return;
    }
    speech.speak({
      text: spokenText,
      locale: spokenLocale,
      rate: activeSentence.audio.rate,
    });
  };

  const baseName = LANGUAGE_PROFILES[fixture.baseLang].name;
  const targetName = LANGUAGE_PROFILES[fixture.targetLang].name;

  return (
    <div className="studio-shell">
      <div
        className="studio-pair-bar"
        role="tablist"
        aria-label="Language pair demos"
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
              onClick={() => handleSelectPair(pairId)}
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
              <span className="studio-pair-scale">{pair.scaleBadge}</span>
            </button>
          );
        })}
      </div>

      <div className="studio-controls-bar" role="toolbar" aria-label="Reader controls">
        <div className="studio-control-group">
          <span className="studio-control-label">Reading</span>
          <div className="studio-seg" role="group" aria-label="Reading mode">
            {READING_MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`studio-seg-btn${state.readingMode === item.id ? ' is-active' : ''}`}
                aria-pressed={state.readingMode === item.id}
                onClick={() =>
                  dispatch({ type: 'SET_READING_MODE', mode: item.id })
                }
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="studio-control-group">
          <span className="studio-control-label">Glosses</span>
          <div className="studio-seg" role="group" aria-label="Inline gloss mode">
            {GLOSS_MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`studio-seg-btn${state.glossMode === item.id ? ' is-active' : ''}`}
                aria-pressed={state.glossMode === item.id}
                onClick={() =>
                  dispatch({ type: 'SET_GLOSS_MODE', mode: item.id })
                }
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {fixture.availableAids.map((aidConfig) => {
          const currentMode = state.aidModes[aidConfig.id] ?? aidConfig.defaultMode;
          return (
            <div key={aidConfig.id} className="studio-control-group">
              <span className="studio-control-label">{aidConfig.label}</span>
              <div
                className="studio-seg"
                role="group"
                aria-label={`${aidConfig.label} script aid mode`}
              >
                {aidConfig.modes.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`studio-seg-btn${currentMode === mode ? ' is-active' : ''}`}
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

      <div className="studio-body">
        <div className="studio-prose-col">
          <div className="studio-highlight-strip">
            <div className="studio-highlight-meta">
              <span className="studio-engine-badge">{fixture.segmenter}</span>
              <strong className="studio-lesson-title">{fixture.nativeTitle}</strong>
              <span className="studio-source-ref">{fixture.sourceLesson}</span>
            </div>
            <p className="studio-highlight-note">{fixture.highlightNote}</p>
            <span className="studio-tip">
              Select a word to inspect morphology and mastery, or trigger a sentence action for clause help.
            </span>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={fixture.pairId}
              className="studio-sentences"
              initial={prefersReduced ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
              transition={panelTransition}
            >
              {fixture.sentences.map((sentence, sentenceIndex) => {
                const isActiveSentence = sentence.id === activeSentence.id;
                const sentenceDir =
                  sentence.dir === 'rtl' ||
                  (state.readingMode === 'target' && fixture.targetDir === 'rtl')
                    ? 'rtl'
                    : 'ltr';
                const proseClass = [
                  'dg-prose',
                  'dg-sent-text',
                  `mode-${state.readingMode}`,
                  hasActiveRuby ? 'has-ruby' : '',
                  isCjkScript ? 'is-cjk' : '',
                  sentenceDir === 'rtl' ? 'is-rtl' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <div
                    key={sentence.id}
                    className={`studio-sent${isActiveSentence ? ' is-active' : ''}`}
                  >
                    <div className="studio-sent-bar">
                      <span className="studio-sent-index">
                        Sentence {sentenceIndex + 1}
                      </span>
                      <div
                        className="studio-sent-actions"
                        role="group"
                        aria-label={`Sentence ${sentenceIndex + 1} actions`}
                      >
                        <button
                          type="button"
                          className={`studio-sent-btn${isActiveSentence && state.inspectLevel === 'sentence' && state.sentenceAction === 'listen' ? ' is-active' : ''}`}
                          onClick={() =>
                            handleSelectSentenceAction(sentence.id, 'listen')
                          }
                        >
                          Listen
                        </button>
                        <button
                          type="button"
                          className={`studio-sent-btn${isActiveSentence && state.inspectLevel === 'sentence' && state.sentenceAction === 'translate' ? ' is-active' : ''}`}
                          onClick={() =>
                            handleSelectSentenceAction(sentence.id, 'translate')
                          }
                        >
                          Translate
                        </button>
                        <button
                          type="button"
                          className={`studio-sent-btn${isActiveSentence && state.inspectLevel === 'sentence' && state.sentenceAction === 'explain' ? ' is-active' : ''}`}
                          onClick={() =>
                            handleSelectSentenceAction(sentence.id, 'explain')
                          }
                        >
                          Explain
                        </button>
                      </div>
                    </div>

                    <p className={proseClass} dir={sentenceDir}>
                      {sentence.tokens.map((token) => (
                        <TokenSpan
                          key={token.id}
                          token={token}
                          readingMode={state.readingMode}
                          glossMode={state.glossMode}
                          aidModes={state.aidModes}
                          effectiveStage={getEffectiveStage(
                            token,
                            state.savedWordStages,
                          )}
                          isSelected={state.activeWordId === token.id}
                          isPeeked={state.peekedWordIds.includes(token.id)}
                          onSelectWord={(wordId) =>
                            dispatch({ type: 'SELECT_WORD', wordId })
                          }
                          onPeekChange={(wordId, open) =>
                            dispatch({ type: 'SET_PEEK', wordId, open })
                          }
                        />
                      ))}
                    </p>
                  </div>
                );
              })}
            </motion.div>
          </AnimatePresence>

          <div className="studio-stage-legend" aria-label="FSRS memory stage underlines">
            <span className="studio-legend-item">
              <span className="studio-legend-swatch stage-new" aria-hidden="true" />
              <span>New</span>
            </span>
            <span className="studio-legend-item">
              <span
                className="studio-legend-swatch stage-learning"
                aria-hidden="true"
              />
              <span>Learning</span>
            </span>
            <span className="studio-legend-item">
              <span
                className="studio-legend-swatch stage-young"
                aria-hidden="true"
              />
              <span>Young</span>
            </span>
            <span className="studio-legend-item">
              <span
                className="studio-legend-swatch stage-mature"
                aria-hidden="true"
              />
              <span>Mature (adaptive aids fade)</span>
            </span>
          </div>
        </div>

        <aside
          className="studio-inspector-col"
          aria-label="Reading assistance inspector"
        >
          <div className="studio-inspector-head">
            <div
              className="studio-level-tabs"
              role="tablist"
              aria-label="Assistance level"
            >
              <button
                type="button"
                role="tab"
                aria-selected={state.inspectLevel === 'word'}
                className={`studio-level-tab${state.inspectLevel === 'word' ? ' is-active' : ''}`}
                onClick={() =>
                  dispatch({ type: 'SET_INSPECT_LEVEL', level: 'word' })
                }
              >
                {state.inspectLevel === 'word' ? (
                  <motion.span
                    layoutId="inspector-level-pill"
                    className="studio-level-pill"
                    transition={pillTransition}
                  />
                ) : null}
                <span>Word level</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={state.inspectLevel === 'sentence'}
                className={`studio-level-tab${state.inspectLevel === 'sentence' ? ' is-active' : ''}`}
                onClick={() => {
                  dispatch({ type: 'SET_INSPECT_LEVEL', level: 'sentence' });
                  setReplayNonce((n) => n + 1);
                }}
              >
                {state.inspectLevel === 'sentence' ? (
                  <motion.span
                    layoutId="inspector-level-pill"
                    className="studio-level-pill"
                    transition={pillTransition}
                  />
                ) : null}
                <span>Sentence level</span>
              </button>
            </div>
            <span className="studio-source-ref">
              {state.inspectLevel === 'word' ? 'Token lookup' : 'Clause drawer'}
            </span>
          </div>

          <div className="studio-inspector-body">
            <AnimatePresence mode="wait" initial={false}>
              {state.inspectLevel === 'word' && selectedToken && selectedToken.lookup ? (
                <motion.div
                  key={`word-${selectedToken.id}`}
                  className="studio-panel-stack"
                  initial={prefersReduced ? false : { opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
                  transition={panelTransition}
                >
                  <div className="studio-word-header">
                    <div className="studio-word-title-row">
                      <span
                        className="studio-word-surface"
                        lang={selectedToken.lang}
                        dir={fixture.targetDir}
                      >
                        {selectedToken.aid?.kind === 'inline-tashkeel'
                          ? selectedToken.aid.full
                          : selectedToken.text}
                      </span>
                      <span
                        className={`studio-stage-pill stage-${selectedStage}`}
                      >
                        {STAGE_LABELS[selectedStage]}
                      </span>
                    </div>

                    <div className="studio-word-sub">
                      <span>
                        Lemma: <strong>{selectedToken.lookup.lemma}</strong>
                      </span>
                      <span>·</span>
                      <span>{selectedToken.lookup.pos}</span>
                      <span>·</span>
                      <span>{SOURCE_LABELS[selectedToken.lookup.source]}</span>
                    </div>

                    <div className="studio-chip-row">
                      {selectedToken.lookup.reading ? (
                        <span className="studio-chip">
                          {selectedToken.lookup.reading}
                        </span>
                      ) : null}
                      {selectedToken.lookup.hanja ? (
                        <span className="studio-chip">
                          Hanja {selectedToken.lookup.hanja}
                        </span>
                      ) : null}
                      {selectedToken.lookup.ipa ? (
                        <span className="studio-chip is-mono">
                          {selectedToken.lookup.ipa}
                        </span>
                      ) : null}
                      {selectedToken.lookup.displayForm &&
                      selectedToken.lookup.displayForm !== selectedToken.text ? (
                        <span className="studio-chip">
                          {selectedToken.lookup.displayForm}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="studio-gloss-card">
                    <span className="studio-gloss-primary">
                      {selectedToken.lookup.gloss}
                    </span>
                    <p className="studio-gloss-sense">
                      {selectedToken.lookup.sense}
                    </p>
                  </div>

                  <div className="studio-morph-box">
                    <span className="studio-box-label">
                      Morphology and script note
                    </span>
                    <p className="studio-morph-text">
                      {selectedToken.lookup.morphologyRule}
                    </p>
                  </div>

                  <div className="studio-fsrs-row">
                    <span className="studio-chip is-mono">
                      FSRS-4.5 · {selectedToken.lookup.fsrsIntervalDays}d stability
                    </span>
                    <span className="studio-chip is-mono">
                      {Math.round(selectedToken.lookup.fsrsRetrievability * 100)}% retrievability
                    </span>
                  </div>

                  {selectedStage === 'mature' ? (
                    <p className="studio-adaptive-hint">
                      Mature word: adaptive gloss and script aids collapse in the passage until hovered or peeked.
                    </p>
                  ) : null}

                  <div className="studio-example-box">
                    <span className="studio-box-label">In context</span>
                    <p
                      className="studio-example-target"
                      lang={selectedToken.lang}
                      dir={fixture.targetDir}
                    >
                      {selectedToken.lookup.example}
                    </p>
                    <p className="studio-example-base">
                      {selectedToken.lookup.exampleBase}
                    </p>
                  </div>

                  <div className="studio-action-row">
                    <button
                      type="button"
                      className="studio-btn"
                      onClick={handlePlayWord}
                    >
                      {speech.isPlaying ? 'Stop' : 'Listen'}
                    </button>
                    <button
                      type="button"
                      className="studio-btn is-primary"
                      onClick={() =>
                        dispatch({
                          type: 'CYCLE_SAVE_WORD',
                          wordId: selectedToken.id,
                          currentStage: selectedStage,
                        })
                      }
                    >
                      {NEXT_STAGE_LABELS[selectedStage]}
                    </button>
                    <button
                      type="button"
                      className="studio-btn is-subtle"
                      onClick={() => {
                        speech.stop();
                        dispatch({
                          type: 'SELECT_SENTENCE',
                          sentenceId: owningSentenceForWord.id,
                          action: 'explain',
                        });
                        setReplayNonce((n) => n + 1);
                      }}
                    >
                      Inspect sentence
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key={`sentence-${activeSentence.id}-${state.sentenceAction}`}
                  className="studio-panel-stack"
                  initial={prefersReduced ? false : { opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
                  transition={panelTransition}
                >
                  <div
                    className="studio-sent-tabs"
                    role="tablist"
                    aria-label="Sentence assistance tools"
                  >
                    {SENTENCE_ACTIONS.map((action) => (
                      <button
                        key={action.id}
                        type="button"
                        role="tab"
                        aria-selected={state.sentenceAction === action.id}
                        className={`studio-sent-tab${state.sentenceAction === action.id ? ' is-active' : ''}`}
                        onClick={() => {
                          speech.stop();
                          dispatch({
                            type: 'SET_SENTENCE_ACTION',
                            action: action.id,
                          });
                          setReplayNonce((n) => n + 1);
                        }}
                      >
                        {action.label}
                      </button>
                    ))}
                  </div>

                  {state.sentenceAction === 'explain' ? (
                    <>
                      <div className="studio-stream-meta">
                        <span className="studio-demo-tag">
                          Demo preview · {activeSentence.grammarHeadings.join(' / ')}
                        </span>
                        <button
                          type="button"
                          className="studio-sent-btn"
                          onClick={() => setReplayNonce((n) => n + 1)}
                        >
                          Replay
                        </button>
                      </div>

                      <div className="studio-grammar-list">
                        {grammarChunks.map(({ point, visible, isCurrent }) => (
                          <div
                            key={`${activeSentence.id}-${point.heading}-${point.span}`}
                            className="studio-grammar-item"
                          >
                            <div className="studio-grammar-top">
                              <h4 className="studio-grammar-heading">
                                {point.heading}
                              </h4>
                              <span
                                className="studio-grammar-span"
                                lang={fixture.targetLang}
                                dir={fixture.targetDir}
                              >
                                {point.span}
                              </span>
                            </div>
                            <p className="studio-grammar-body">
                              {visible}
                              {isCurrent ? (
                                <span
                                  className="studio-stream-caret"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </p>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : null}

                  {state.sentenceAction === 'translate' ? (
                    <>
                      <div className="studio-stream-meta">
                        <span className="studio-demo-tag">
                          Demo preview ·{' '}
                          {state.translationReversed
                            ? `${baseName} to ${targetName}`
                            : `${targetName} to ${baseName}`}
                        </span>
                        <div className="studio-sent-actions">
                          <button
                            type="button"
                            className="studio-sent-btn"
                            onClick={() => {
                              dispatch({ type: 'SWAP_TRANSLATION_DIRECTION' });
                              setReplayNonce((n) => n + 1);
                            }}
                          >
                            Swap direction
                          </button>
                          <button
                            type="button"
                            className="studio-sent-btn"
                            onClick={() => setReplayNonce((n) => n + 1)}
                          >
                            Replay
                          </button>
                        </div>
                      </div>

                      <div className="studio-translate-card">
                        <p
                          className="studio-translate-text"
                          lang={
                            state.translationReversed
                              ? fixture.targetLang
                              : fixture.baseLang
                          }
                          dir={
                            state.translationReversed
                              ? fixture.targetDir
                              : 'ltr'
                          }
                        >
                          {translationStream.text}
                          {translationStream.isStreaming ? (
                            <span
                              className="studio-stream-caret"
                              aria-hidden="true"
                            />
                          ) : null}
                        </p>
                        <p className="studio-literal-note">
                          <strong>Structure note.</strong>{' '}
                          {activeSentence.translation.literalNote}
                        </p>
                      </div>
                    </>
                  ) : null}

                  {state.sentenceAction === 'listen' ? (
                    <div className="studio-audio-card">
                      <div className="studio-audio-controls">
                        <button
                          type="button"
                          className="studio-btn is-primary"
                          onClick={handleToggleSentenceAudio}
                        >
                          {speech.isPlaying ? 'Stop audio' : 'Play sentence'}
                        </button>
                        <button
                          type="button"
                          className="studio-btn is-subtle"
                          aria-pressed={state.audioTargetOnly}
                          onClick={() => {
                            speech.stop();
                            dispatch({ type: 'TOGGLE_AUDIO_TARGET_ONLY' });
                          }}
                        >
                          {state.audioTargetOnly ? 'Target only' : 'Bilingual'}
                        </button>
                      </div>

                      <div
                        className="studio-progress-track"
                        role="progressbar"
                        aria-label="Audio playback progress"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(speech.progress * 100)}
                      >
                        <div
                          className="studio-progress-fill"
                          style={{ width: `${Math.round(speech.progress * 100)}%` }}
                        />
                      </div>

                      <div className="studio-stream-meta">
                        <span className="studio-demo-tag">
                          {speech.usingFallback
                            ? 'Simulated pacing preview'
                            : `Web Speech · ${spokenLocale}`}
                        </span>
                        <span className="studio-source-ref">
                          {activeSentence.audio.rate.toFixed(2)}x rate
                        </span>
                      </div>

                      <p
                        className="studio-spoken-script"
                        lang={
                          state.audioTargetOnly
                            ? fixture.targetLang
                            : fixture.baseLang
                        }
                        dir={
                          state.audioTargetOnly && fixture.targetDir === 'rtl'
                            ? 'rtl'
                            : 'ltr'
                        }
                      >
                        {spokenText}
                      </p>
                    </div>
                  ) : null}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </aside>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { WEAVE_SPECTRUM } from '../../data/weave-spectrum';
import type { WeaveStageId } from '../../engine/types';
import { TokenSpan } from '../primitives/TokenSpan';

const STAGE_LABELS: Record<string, string> = {
  new: 'New',
  learning: 'Learning',
  young: 'Young',
  mature: 'Mature',
  due: 'Due',
};

const EMPTY_AID_MODES = {} as const;

export default function HeroWeaveStage() {
  const prefersReduced = useReducedMotion();
  const [stageId, setStageId] = useState<WeaveStageId>('phrase');
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [peekedIds, setPeekedIds] = useState<ReadonlyArray<string>>([]);

  const activeStage = useMemo(
    () =>
      WEAVE_SPECTRUM.find((stage) => stage.id === stageId) ?? WEAVE_SPECTRUM[0],
    [stageId],
  );

  const selectedToken = useMemo(() => {
    if (!selectedWordId) {
      return undefined;
    }
    return activeStage.tokens.find((token) => token.id === selectedWordId);
  }, [activeStage, selectedWordId]);

  const handleStageSelect = (nextId: WeaveStageId) => {
    setStageId(nextId);
    setSelectedWordId(null);
    setPeekedIds([]);
  };

  const handleSelectWord = (wordId: string) => {
    setSelectedWordId((current) => (current === wordId ? null : wordId));
  };

  const handlePeekChange = (wordId: string, open: boolean) => {
    setPeekedIds((current) => {
      if (open) {
        return current.includes(wordId) ? current : [...current, wordId];
      }
      return current.filter((id) => id !== wordId);
    });
  };

  const pillTransition = prefersReduced
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 460, damping: 36 };

  const proseTransition = prefersReduced
    ? { duration: 0 }
    : { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className="hero-weave" aria-label="Interactive Diglot Weave progression">
      <div className="hero-weave-controls">
        <div
          className="hero-weave-dial"
          role="tablist"
          aria-label="Weave density stages"
        >
          {WEAVE_SPECTRUM.map((stage) => {
            const isActive = stage.id === activeStage.id;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`hero-weave-tab${isActive ? ' is-active' : ''}`}
                onClick={() => handleStageSelect(stage.id)}
              >
                {isActive ? (
                  <motion.span
                    layoutId="hero-weave-pill"
                    className="hero-weave-pill"
                    transition={pillTransition}
                  />
                ) : null}
                <span>{stage.label}</span>
                <span className="hero-weave-pct">{stage.targetSharePct}%</span>
              </button>
            );
          })}
        </div>

        <div className="hero-weave-meter" aria-live="polite">
          <div className="hero-weave-track" aria-hidden="true">
            <motion.div
              className="hero-weave-fill"
              initial={false}
              animate={{ width: `${activeStage.targetSharePct}%` }}
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
              }
            />
          </div>
          <span className="hero-weave-share">
            {activeStage.targetSharePct}% target
          </span>
          <span className="hero-weave-shelf">{activeStage.shelfLabel}</span>
        </div>
      </div>

      <div className="hero-manuscript">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={activeStage.id}
            className="dg-prose hero-manuscript-prose"
            initial={prefersReduced ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
            transition={proseTransition}
          >
            {activeStage.tokens.map((token) => (
              <TokenSpan
                key={token.id}
                token={token}
                readingMode="diglot"
                glossMode="adaptive"
                aidModes={EMPTY_AID_MODES}
                effectiveStage={token.stage}
                isSelected={selectedWordId === token.id}
                isPeeked={peekedIds.includes(token.id)}
                onSelectWord={handleSelectWord}
                onPeekChange={handlePeekChange}
              />
            ))}
          </motion.p>
        </AnimatePresence>

        <p className="hero-manuscript-hint">
          Select any teal phrase to inspect its lemma, pronunciation, and FSRS stage.
        </p>

        <AnimatePresence initial={false}>
          {selectedToken && selectedToken.lookup ? (
            <motion.div
              key={selectedToken.id}
              className="hero-peek-bar"
              role="region"
              aria-label={`Word details for ${selectedToken.text}`}
              initial={prefersReduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={proseTransition}
            >
              <div className="hero-peek-main">
                <div className="hero-peek-head">
                  <span className="hero-peek-surface">{selectedToken.text}</span>
                  <span className="hero-peek-lemma">
                    {selectedToken.lookup.lemma} · {selectedToken.lookup.pos}
                  </span>
                  {selectedToken.lookup.ipa ? (
                    <span className="hero-peek-ipa" dir="ltr">
                      {selectedToken.lookup.ipa}
                    </span>
                  ) : null}
                  <span className="hero-peek-gloss">
                    {selectedToken.lookup.gloss}
                  </span>
                </div>
                <p className="hero-peek-morph">
                  {selectedToken.lookup.morphologyRule}
                </p>
              </div>
              <div className="hero-peek-meta">
                {selectedToken.stage ? (
                  <span
                    className={`studio-stage-pill stage-${selectedToken.stage}`}
                  >
                    {STAGE_LABELS[selectedToken.stage] ?? selectedToken.stage}
                  </span>
                ) : null}
                <button
                  type="button"
                  className="hero-peek-close"
                  onClick={() => setSelectedWordId(null)}
                >
                  Close
                </button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <p className="hero-weave-note">
        <strong>{activeStage.summary}</strong>
        <span>{activeStage.cognitiveNote}</span>
      </p>
    </div>
  );
}

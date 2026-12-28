import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  WEAVE_AMOUNT_PRESETS,
  WEAVE_GRAINS,
  WEAVE_LEVELS,
  WEAVE_MAX_RATIO,
  WEAVE_MIN_RATIO,
  describeWeave,
  selectWeavePassage,
} from '../../data/weave-spectrum';
import type { WeaveGrain, WeaveLevelId, WordToken } from '../../engine/types';
import { useSpeechPreview } from '../../engine/use-stream';
import { TokenSpan } from '../primitives/TokenSpan';

const EMPTY_AID_MODES = {} as const;
const POPOVER_WIDTH = 352;

interface PopoverCoords {
  readonly top: number;
  readonly left: number;
}

function computePopoverCoords(
  container: HTMLElement | null,
  anchor: HTMLElement | null,
): PopoverCoords {
  if (!container || !anchor) {
    return { top: 44, left: 0 };
  }
  const containerRect = container.getBoundingClientRect();
  const anchorRect = anchor.getBoundingClientRect();
  const maxLeft = Math.max(0, containerRect.width - POPOVER_WIDTH);
  const centered =
    anchorRect.left - containerRect.left + anchorRect.width / 2 - POPOVER_WIDTH / 2;
  return {
    top: Math.round(anchorRect.bottom - containerRect.top + 8),
    left: Math.round(Math.max(0, Math.min(centered, maxLeft))),
  };
}

export default function HeroWeaveStage() {
  const prefersReduced = useReducedMotion();
  const [grain, setGrain] = useState<WeaveGrain>('chunk');
  const [level, setLevel] = useState<WeaveLevelId>('auto');
  const [ratio, setRatio] = useState<number>(38);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [popoverCoords, setPopoverCoords] = useState<PopoverCoords>({
    top: 44,
    left: 0,
  });
  const [peekedIds, setPeekedIds] = useState<ReadonlyArray<string>>([]);

  const manuscriptRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const speech = useSpeechPreview();

  const activeGrain = useMemo(
    () => WEAVE_GRAINS.find((item) => item.id === grain) ?? WEAVE_GRAINS[0],
    [grain],
  );

  const passage = useMemo(
    () => selectWeavePassage(grain, ratio, level),
    [grain, ratio, level],
  );

  const summaryText = useMemo(
    () => describeWeave(grain, ratio, level),
    [grain, ratio, level],
  );

  const selectedToken = useMemo<WordToken | undefined>(() => {
    if (!selectedWordId) {
      return undefined;
    }
    for (const sentence of passage.sentences) {
      for (const token of sentence) {
        if (token.id === selectedWordId) {
          return token;
        }
      }
    }
    return undefined;
  }, [passage.sentences, selectedWordId]);

  const closePopover = useCallback(() => {
    setSelectedWordId(null);
  }, []);

  useEffect(() => {
    if (!selectedWordId) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closePopover();
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) {
        return;
      }
      if (
        popoverRef.current?.contains(target) ||
        target.closest('[data-word-id]')
      ) {
        return;
      }
      closePopover();
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [selectedWordId, closePopover]);

  const handleGrainSelect = (nextGrain: WeaveGrain) => {
    setGrain(nextGrain);
    setSelectedWordId(null);
    setPeekedIds([]);
  };

  const handleLevelSelect = (nextLevel: WeaveLevelId) => {
    const spec = WEAVE_LEVELS.find((item) => item.id === nextLevel);
    setLevel(nextLevel);
    if (spec) {
      setRatio(spec.suggestedRatio);
    }
    setSelectedWordId(null);
    setPeekedIds([]);
  };

  const handleRatioChange = (nextRatio: number) => {
    const clamped = Math.max(WEAVE_MIN_RATIO, Math.min(WEAVE_MAX_RATIO, nextRatio));
    setRatio(clamped);
    setSelectedWordId(null);
  };

  const handleSelectWord = (wordId: string, anchorEl: HTMLElement) => {
    if (selectedWordId === wordId) {
      setSelectedWordId(null);
      return;
    }
    setPopoverCoords(computePopoverCoords(manuscriptRef.current, anchorEl));
    setSelectedWordId(wordId);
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
    : { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className="hero-weave" aria-label="Interactive Diglota Weave controls">
      <div className="hero-weave-workbench">
        <fieldset className="hero-weave-field">
          <legend className="hero-weave-legend">
            How should the two languages mix?
          </legend>
          <div
            className="hero-grain-group"
            role="group"
            aria-label="How the two languages mix"
          >
            {WEAVE_GRAINS.map((option) => {
              const isActive = option.id === grain;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={isActive}
                  className={`hero-grain-btn${isActive ? ' is-active' : ''}`}
                  onClick={() => handleGrainSelect(option.id)}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="hero-grain-pill"
                      className="hero-grain-pill"
                      transition={pillTransition}
                    />
                  ) : null}
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
          <p className="hero-grain-blurb">{activeGrain.blurb}</p>
        </fieldset>

        <div className="hero-weave-field">
          <label className="hero-weave-legend" htmlFor="hero-weave-ratio">
            <span>How much Spanish?</span>
            <span className="hero-weave-ratio-val">{ratio}%</span>
          </label>
          <input
            id="hero-weave-ratio"
            type="range"
            className="hero-ratio-slider"
            min={WEAVE_MIN_RATIO}
            max={WEAVE_MAX_RATIO}
            step={1}
            value={ratio}
            aria-valuetext={`${ratio}%`}
            onChange={(event) => handleRatioChange(Number(event.target.value))}
          />
          <div
            className="hero-chips"
            role="group"
            aria-label="Spanish amount presets"
          >
            {WEAVE_AMOUNT_PRESETS.map((preset) => {
              const isActive = ratio === preset.ratio;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isActive}
                  title={preset.blurb}
                  className={`dg-choice is-sm${isActive ? ' is-active' : ''}`}
                  onClick={() => handleRatioChange(preset.ratio)}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <fieldset className="hero-weave-field is-wide">
          <legend className="hero-weave-legend">
            What level should the Spanish be?
          </legend>
          <div className="hero-chips" role="group" aria-label="Spanish level">
            {WEAVE_LEVELS.map((item) => {
              const isActive = item.id === level;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isActive}
                  className={`dg-choice${isActive ? ' is-active' : ''}`}
                  onClick={() => handleLevelSelect(item.id)}
                >
                  <span className="dg-choice-code">{item.label}</span>
                  <span className="dg-choice-name">{item.sublabel}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>

      <p className="hero-weave-summary" role="status" aria-live="polite">
        {summaryText}
      </p>

      <div className="hero-manuscript" ref={manuscriptRef}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={`${passage.grain}-${passage.band}-${passage.tier}`}
            className="dg-prose hero-manuscript-prose"
            initial={prefersReduced ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
            transition={proseTransition}
          >
            {passage.sentences.map((sentenceTokens, sentenceIndex) => (
              <Fragment
                key={`${passage.grain}-${passage.band}-${passage.tier}-s-${sentenceIndex}`}
              >
                {sentenceIndex > 0 ? ' ' : null}
                {sentenceTokens.map((token) => (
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
              </Fragment>
            ))}
          </motion.p>
        </AnimatePresence>

        <p className="hero-manuscript-hint">
          Click any teal Spanish word to open its lookup popover, or hover a dot to peek a faded gloss.
        </p>

        <AnimatePresence>
          {selectedToken?.lookup ? (
            <motion.div
              ref={popoverRef}
              key={selectedToken.id}
              className="dg-popover"
              role="dialog"
              aria-label={`Word lookup for ${selectedToken.lookup.lemma}`}
              style={{
                top: `${popoverCoords.top}px`,
                left: `${popoverCoords.left}px`,
              }}
              initial={prefersReduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 3 }}
              transition={proseTransition}
            >
              <div className="dg-popover-head">
                <div>
                  <div className="dg-popover-term" lang="es">
                    {selectedToken.lookup.lemma || selectedToken.text}
                  </div>
                  <div className="dg-popover-sub">
                    {[
                      selectedToken.lookup.pos,
                      selectedToken.lookup.displayForm &&
                      selectedToken.lookup.displayForm !==
                        selectedToken.lookup.lemma
                        ? `as “${selectedToken.lookup.displayForm}”`
                        : '',
                      selectedToken.lookup.sourceLabel,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                </div>
                <button
                  type="button"
                  className="dg-pop-btn is-xs"
                  onClick={closePopover}
                >
                  Close
                </button>
              </div>

              <div className="dg-popover-body">
                {selectedToken.lookup.ipa ? (
                  <div className="dg-popover-aids">
                    <span className="dg-popover-aid is-ipa">
                      {selectedToken.lookup.ipa}
                    </span>
                  </div>
                ) : null}

                <div className="dg-popover-gloss">
                  {selectedToken.lookup.gloss}
                </div>
                <p className="dg-popover-sense">{selectedToken.lookup.sense}</p>

                {selectedToken.lookup.note ? (
                  <div className="dg-popover-note">
                    {selectedToken.lookup.note}
                  </div>
                ) : null}

                {selectedToken.lookup.example ? (
                  <div className="dg-popover-example-block">
                    <div className="dg-popover-example-row">
                      <div className="dg-popover-ex" lang="es">
                        {selectedToken.lookup.example}
                      </div>
                      <button
                        type="button"
                        className="dg-pop-btn is-xs"
                        onClick={() =>
                          speech.speak({
                            text: selectedToken.lookup!.example,
                            locale: 'es-ES',
                            rate: 0.92,
                          })
                        }
                      >
                        Hear
                      </button>
                    </div>
                    <div className="dg-popover-ex-base">
                      {selectedToken.lookup.exampleBase}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="dg-popover-actions">
                <button
                  type="button"
                  className="dg-pop-btn"
                  onClick={() =>
                    speech.speak({
                      text: selectedToken.text,
                      locale: 'es-ES',
                      rate: 0.92,
                    })
                  }
                >
                  Hear it
                </button>
                <button
                  type="button"
                  className="dg-pop-btn"
                  onClick={closePopover}
                >
                  Close
                </button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  WEAVE_AMOUNT_PRESETS,
  WEAVE_GRAINS,
  WEAVE_LEVELS,
  WEAVE_MAX_RATIO,
  WEAVE_MIN_RATIO,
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

type StrandRole = 'base' | 'target';

interface WeaveStrand {
  readonly id: string;
  readonly role: StrandRole;
  readonly widthPct: number;
}

interface WeaveLine {
  readonly id: string;
  readonly maxWidthPct: number;
  readonly strands: ReadonlyArray<WeaveStrand>;
}

function clampPct(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function buildWeaveLines(grain: WeaveGrain, ratio: number): ReadonlyArray<WeaveLine> {
  const clamped = Math.max(WEAVE_MIN_RATIO, Math.min(WEAVE_MAX_RATIO, ratio));

  if (grain === 'sentence') {
    const targetMask: readonly [boolean, boolean, boolean, boolean] =
      clamped <= 28
        ? [false, true, false, false]
        : clamped <= 49
          ? [false, true, false, true]
          : clamped <= 65
            ? [true, false, true, true]
            : [true, true, false, true];

    return [
      {
        id: 'line-1',
        maxWidthPct: 96,
        strands: [
          { id: 'l1-a', role: 'base', widthPct: targetMask[0] ? 0 : 100 },
          { id: 'l1-b', role: 'target', widthPct: targetMask[0] ? 100 : 0 },
          { id: 'l1-c', role: 'base', widthPct: 0 },
        ],
      },
      {
        id: 'line-2',
        maxWidthPct: 100,
        strands: [
          { id: 'l2-a', role: 'target', widthPct: targetMask[1] ? 100 : 0 },
          { id: 'l2-b', role: 'base', widthPct: targetMask[1] ? 0 : 100 },
          { id: 'l2-c', role: 'target', widthPct: 0 },
        ],
      },
      {
        id: 'line-3',
        maxWidthPct: 91,
        strands: [
          { id: 'l3-a', role: 'base', widthPct: targetMask[2] ? 0 : 100 },
          { id: 'l3-b', role: 'target', widthPct: targetMask[2] ? 100 : 0 },
          { id: 'l3-c', role: 'base', widthPct: 0 },
        ],
      },
      {
        id: 'line-4',
        maxWidthPct: 78,
        strands: [
          { id: 'l4-a', role: 'base', widthPct: targetMask[3] ? 0 : 100 },
          { id: 'l4-b', role: 'target', widthPct: targetMask[3] ? 100 : 0 },
          { id: 'l4-c', role: 'base', widthPct: 0 },
        ],
      },
    ];
  }

  const l1Target = clampPct(clamped * 0.96, 14, 72);
  const l1Left = Math.round((100 - l1Target) * 0.42);
  const l1Right = 100 - l1Target - l1Left;

  const l2TotalTarget = clampPct(clamped * 1.04, 18, 78);
  const l2Left = Math.round(l2TotalTarget * 0.45);
  const l2Right = l2TotalTarget - l2Left;
  const l2Mid = 100 - l2TotalTarget;

  const l3Target = clampPct(clamped * 1.02, 16, 74);
  const l3Left = Math.round((100 - l3Target) * 0.26);
  const l3Right = 100 - l3Target - l3Left;

  const l4Target = clampPct(clamped * 0.98, 16, 74);
  const l4Left = Math.round((100 - l4Target) * 0.6);
  const l4Right = 100 - l4Target - l4Left;

  return [
    {
      id: 'line-1',
      maxWidthPct: 96,
      strands: [
        { id: 'l1-a', role: 'base', widthPct: l1Left },
        { id: 'l1-b', role: 'target', widthPct: l1Target },
        { id: 'l1-c', role: 'base', widthPct: l1Right },
      ],
    },
    {
      id: 'line-2',
      maxWidthPct: 100,
      strands: [
        { id: 'l2-a', role: 'target', widthPct: l2Left },
        { id: 'l2-b', role: 'base', widthPct: l2Mid },
        { id: 'l2-c', role: 'target', widthPct: l2Right },
      ],
    },
    {
      id: 'line-3',
      maxWidthPct: 91,
      strands: [
        { id: 'l3-a', role: 'base', widthPct: l3Left },
        { id: 'l3-b', role: 'target', widthPct: l3Target },
        { id: 'l3-c', role: 'base', widthPct: l3Right },
      ],
    },
    {
      id: 'line-4',
      maxWidthPct: 78,
      strands: [
        { id: 'l4-a', role: 'base', widthPct: l4Left },
        { id: 'l4-b', role: 'target', widthPct: l4Target },
        { id: 'l4-c', role: 'base', widthPct: l4Right },
      ],
    },
  ];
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

  const activeLevel = useMemo(
    () => WEAVE_LEVELS.find((item) => item.id === level) ?? WEAVE_LEVELS[0],
    [level],
  );

  const passage = useMemo(
    () => selectWeavePassage(grain, ratio, level),
    [grain, ratio, level],
  );

  const weaveLines = useMemo(
    () => buildWeaveLines(grain, ratio),
    [grain, ratio],
  );

  const sliderFillPct = Math.round(
    ((ratio - WEAVE_MIN_RATIO) / (WEAVE_MAX_RATIO - WEAVE_MIN_RATIO)) * 100,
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

  const strandTransition = prefersReduced
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 320, damping: 32, mass: 0.85 };

  const grainMicroNote =
    grain === 'chunk' ? 'Phrases weave inside sentences' : 'One language per sentence';
  const grainTag = grain === 'chunk' ? 'Mixed' : 'Whole sentences';
  const levelHeaderValue =
    activeLevel.id === 'auto' ? 'Auto' : `${activeLevel.label} · ${activeLevel.sublabel}`;

  return (
    <div className="hero-weave" aria-label="Interactive Diglota Weave controls">
      <div className="hero-control-bar">
        <fieldset className="hero-ctrl-col">
          <legend className="sr-only">Mix</legend>
          <div className="hero-ctrl-head">
            <span className="hero-ctrl-label" aria-hidden="true">
              Mix
            </span>
            <span className="hero-ctrl-meta">{grainMicroNote}</span>
          </div>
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
        </fieldset>

        <div className="hero-ctrl-col">
          <label className="hero-ctrl-head" htmlFor="hero-weave-ratio">
            <span className="hero-ctrl-label">Target share</span>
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
            style={{ ['--slider-pct' as string]: `${sliderFillPct}%` }}
            onChange={(event) => handleRatioChange(Number(event.target.value))}
          />
          <div
            className="hero-preset-row"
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

        <fieldset className="hero-ctrl-col">
          <legend className="sr-only">Level</legend>
          <div className="hero-ctrl-head">
            <span className="hero-ctrl-label" aria-hidden="true">
              Level <span className="hero-ctrl-sep">·</span>{' '}
              <span className="hero-ctrl-active">{levelHeaderValue}</span>
            </span>
          </div>
          <div className="hero-level-row" role="group" aria-label="Spanish level">
            {WEAVE_LEVELS.map((item) => {
              const isActive = item.id === level;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isActive}
                  title={`${item.label} — ${item.sublabel}`}
                  className={`hero-level-btn${isActive ? ' is-active' : ''}`}
                  onClick={() => handleLevelSelect(item.id)}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <span className="hero-ctrl-foot">
            {activeLevel.id === 'auto'
              ? 'Calibrated to the article'
              : `Grammar & glosses for ${activeLevel.label}`}
          </span>
        </fieldset>
      </div>

      <div className="hero-spread">
        <div className="hero-folio" ref={manuscriptRef}>
          <div className="hero-folio-head">
            <span className="hero-folio-title">Early Oranges at the Corner Market</span>
            <span className="hero-folio-meta">{ratio}% Spanish</span>
          </div>

          <div className="hero-folio-body">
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
          </div>

          <div className="hero-folio-foot">
            <span>Tap teal words to look up</span>
            <span>Hover dots to peek glosses</span>
          </div>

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

        <aside
          className="hero-weave-plate"
          aria-label="Live weave rhythm preview"
          aria-live="polite"
        >
          <div className="hero-plate-top">
            <span className="hero-plate-caption">How the weave adapts</span>
            <div className="hero-plate-readout">
              <span className="hero-plate-pct">{ratio}%</span>
              <span className="hero-plate-pill">
                {grainTag} · {activeLevel.label}
              </span>
            </div>
          </div>

          <div className="hero-weave-threads" aria-hidden="true">
            {weaveLines.map((line) => (
              <div
                key={line.id}
                className={`hero-thread-line${grain === 'sentence' ? ' is-sentence' : ''}`}
                style={{ width: `${line.maxWidthPct}%` }}
              >
                {line.strands.map((strand) => (
                  <motion.span
                    key={strand.id}
                    className={`hero-thread-strand is-${strand.role}`}
                    initial={false}
                    animate={{
                      width: `${strand.widthPct}%`,
                      opacity: strand.widthPct > 0 ? 1 : 0,
                    }}
                    transition={strandTransition}
                  />
                ))}
              </div>
            ))}
          </div>

          <div className="hero-plate-bottom">
            <div className="hero-plate-legend">
              <span className="hero-plate-key">
                <span className="hero-plate-swatch is-base" aria-hidden="true" />
                <span>Base prose</span>
              </span>
              <span className="hero-plate-key">
                <span className="hero-plate-swatch is-target" aria-hidden="true" />
                <span>Woven target</span>
              </span>
            </div>
            <p className="hero-plate-note">
              Click any teal phrase on the left to inspect it.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

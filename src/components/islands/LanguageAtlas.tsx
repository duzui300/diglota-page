import { useMemo, useState, type JSX } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { LANGUAGE_ORDER, LANGUAGE_PROFILES } from '../../data/language-profiles';
import { routePairSegmenter } from '../../engine/pair-routing';
import type {
  LangCode,
  LanguageProfileSpec,
  PairRouteSummary,
  ScriptId,
  SegmenterKind,
  StudioPairId,
} from '../../engine/types';

type AtlasView = 'matrix' | 'ledger';

interface LedgerGroup {
  readonly id: string;
  readonly title: string;
  readonly codes: ReadonlyArray<LangCode>;
}

const LEDGER_GROUPS: ReadonlyArray<LedgerGroup> = [
  {
    id: 'cjk',
    title: 'Unspaced and dual-script CJK',
    codes: ['zh', 'ja', 'ko'],
  },
  {
    id: 'rtl',
    title: 'Right-to-left vocalization',
    codes: ['ar'],
  },
  {
    id: 'euro',
    title: 'Latin and Cyrillic scripts',
    codes: ['en', 'es', 'fr', 'de', 'it', 'pt', 'ru'],
  },
];

const ATLAS_VIEWS: ReadonlyArray<{ readonly id: AtlasView; readonly label: string }> = [
  { id: 'matrix', label: '11x11 pair matrix' },
  { id: 'ledger', label: 'Linguistic ledger' },
];

const SCRIPT_FONT_BUCKET: Readonly<Record<ScriptId, 'cjk' | 'ar' | 'default'>> = {
  latin: 'default',
  cyrillic: 'default',
  arabic: 'ar',
  cjk: 'cjk',
  kana: 'cjk',
  hangul: 'cjk',
};

const ROUTE_KEY: Readonly<Record<SegmenterKind, 'hmm' | 'cross' | 'han'>> = {
  SameScriptHMMSegmenter: 'hmm',
  CrossScriptSegmenter: 'cross',
  HanOverlapSegmenter: 'han',
};

function formatAidMeta(profile: LanguageProfileSpec): string {
  const scope = profile.aid.appliesTo === 'both' ? 'base + target' : 'target';
  return `${profile.aid.label} (${scope})`;
}

export default function LanguageAtlas(): JSX.Element {
  const reducedMotion = useReducedMotion();
  const [view, setView] = useState<AtlasView>('matrix');
  const [baseLang, setBaseLang] = useState<LangCode>('en');
  const [targetLang, setTargetLang] = useState<LangCode>('ja');

  const summary: PairRouteSummary = useMemo(
    () => routePairSegmenter(LANGUAGE_PROFILES[baseLang], LANGUAGE_PROFILES[targetLang]),
    [baseLang, targetLang],
  );

  const matrixRoutes = useMemo(() => {
    const map = new Map<string, PairRouteSummary>();
    for (const rowCode of LANGUAGE_ORDER) {
      for (const colCode of LANGUAGE_ORDER) {
        if (rowCode === colCode) continue;
        map.set(
          `${rowCode}-${colCode}`,
          routePairSegmenter(LANGUAGE_PROFILES[rowCode], LANGUAGE_PROFILES[colCode]),
        );
      }
    }
    return map;
  }, []);

  function selectTargetFromLedger(code: LangCode) {
    if (code === targetLang) return;
    if (code === baseLang) {
      setBaseLang(targetLang);
      setTargetLang(code);
      return;
    }
    setTargetLang(code);
  }

  function handleBaseChange(nextBase: LangCode) {
    if (nextBase === targetLang) {
      setTargetLang(baseLang);
    }
    setBaseLang(nextBase);
  }

  function handleTargetChange(nextTarget: LangCode) {
    if (nextTarget === baseLang) {
      setBaseLang(targetLang);
    }
    setTargetLang(nextTarget);
  }

  function handleSwapPair() {
    setBaseLang(targetLang);
    setTargetLang(baseLang);
  }

  function handleOpenInStudio() {
    if (!summary.showcasePairId) return;
    (window as Window & { __diglotaPendingPair?: StudioPairId }).__diglotaPendingPair =
      summary.showcasePairId;
    window.dispatchEvent(
      new CustomEvent('diglota:select-pair', { detail: summary.showcasePairId }),
    );
    const studioSection = document.getElementById('reading-studio');
    if (studioSection) {
      studioSection.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  }

  const hasDualAids = summary.activeAids.length > 1;
  const targetFontBucket = SCRIPT_FONT_BUCKET[summary.target.script];
  const pillTransition = reducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 460, damping: 36 };
  const panelTransition = { duration: reducedMotion ? 0 : 0.16 };

  return (
    <div className="atlas-shell">
      <div className="atlas-toolbar">
        <div className="atlas-view-switch" role="tablist" aria-label="Language explorer view">
          {ATLAS_VIEWS.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`atlas-tab-${item.id}`}
                aria-selected={active}
                aria-controls={`atlas-panel-${item.id}`}
                className="atlas-view-tab"
                onClick={() => setView(item.id)}
              >
                {active && (
                  <motion.span
                    layoutId="atlas-view-pill"
                    className="atlas-view-pill"
                    transition={pillTransition}
                    aria-hidden="true"
                  />
                )}
                <span className="atlas-view-label">{item.label}</span>
              </button>
            );
          })}
        </div>

        <p className="atlas-summary-stat">
          11 languages · 110 directed pairs · 5 live studio specimens
        </p>
      </div>

      <div className="atlas-layout">
        <div className="atlas-main">
          <AnimatePresence mode="wait" initial={false}>
            {view === 'matrix' ? (
              <motion.div
                key="matrix"
                id="atlas-panel-matrix"
                role="tabpanel"
                aria-labelledby="atlas-tab-matrix"
                className="atlas-matrix-panel"
                initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
                transition={panelTransition}
              >
                <div className="atlas-matrix-legend">
                  <span className="atlas-matrix-hint">
                    Pick any base row and target column to inspect
                  </span>
                  <div className="atlas-legend-keys">
                    <span className="atlas-legend-item">
                      <span className="atlas-swatch atlas-swatch-hmm" aria-hidden="true" />
                      Same script
                    </span>
                    <span className="atlas-legend-item">
                      <span className="atlas-swatch atlas-swatch-cross" aria-hidden="true" />
                      Cross script
                    </span>
                    <span className="atlas-legend-item">
                      <span className="atlas-swatch atlas-swatch-han" aria-hidden="true" />
                      Shared Han
                    </span>
                    <span className="atlas-legend-item">
                      <span className="atlas-swatch atlas-swatch-showcase" aria-hidden="true" />
                      Live in studio
                    </span>
                  </div>
                </div>

                <div className="atlas-matrix-scroll">
                  <table className="atlas-matrix">
                    <caption className="sr-only">
                      Directed language pair matrix across 110 language combinations
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col" className="atlas-matrix-corner">
                          Base \ Target
                        </th>
                        {LANGUAGE_ORDER.map((colCode) => (
                          <th
                            key={colCode}
                            scope="col"
                            data-active-axis={colCode === targetLang}
                            title={LANGUAGE_PROFILES[colCode].name}
                          >
                            {colCode}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {LANGUAGE_ORDER.map((rowCode) => (
                        <tr key={rowCode}>
                          <th
                            scope="row"
                            data-active-axis={rowCode === baseLang}
                            title={LANGUAGE_PROFILES[rowCode].name}
                          >
                            {rowCode}
                          </th>
                          {LANGUAGE_ORDER.map((colCode) => {
                            if (rowCode === colCode) {
                              return (
                                <td key={colCode}>
                                  <span className="atlas-cell-self" aria-hidden="true">
                                    ·
                                  </span>
                                </td>
                              );
                            }

                            const pairKey = `${rowCode}-${colCode}`;
                            const cellRoute = matrixRoutes.get(pairKey);
                            if (!cellRoute) return <td key={colCode} />;
                            const routeKey = ROUTE_KEY[cellRoute.segmenter];
                            const selected = rowCode === baseLang && colCode === targetLang;
                            const isDual = cellRoute.activeAids.length > 1;
                            const isShowcase = Boolean(cellRoute.showcasePairId);
                            const cellLabel = `${cellRoute.base.name} to ${cellRoute.target.name}: ${cellRoute.segmenter}${isDual ? ', dual reading aids' : ''}${isShowcase ? ', live in reading studio' : ''}`;

                            return (
                              <td key={colCode}>
                                <button
                                  type="button"
                                  className="atlas-cell-btn"
                                  data-pair={pairKey}
                                  data-route={routeKey}
                                  data-selected={selected}
                                  data-showcase={isShowcase}
                                  aria-pressed={selected}
                                  aria-label={cellLabel}
                                  title={cellLabel}
                                  onClick={() => {
                                    setBaseLang(rowCode);
                                    setTargetLang(colCode);
                                  }}
                                >
                                  {routeKey === 'han' ? (
                                    <span className="atlas-cell-han" aria-hidden="true">
                                      漢
                                    </span>
                                  ) : (
                                    <span
                                      className={`atlas-cell-glyph atlas-cell-glyph-${routeKey}`}
                                      aria-hidden="true"
                                    />
                                  )}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="ledger"
                id="atlas-panel-ledger"
                role="tabpanel"
                aria-labelledby="atlas-tab-ledger"
                className="atlas-groups"
                initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
                transition={panelTransition}
              >
                {LEDGER_GROUPS.map((group) => (
                  <section key={group.id} className="atlas-group" aria-label={group.title}>
                    <div className="atlas-group-head">
                      <h3 className="atlas-group-title">{group.title}</h3>
                      <span className="atlas-group-count">
                        {group.codes.length === 1
                          ? '1 profile'
                          : `${group.codes.length} profiles`}
                      </span>
                    </div>

                    <ul className="atlas-ledger-list">
                      {group.codes.map((code) => {
                        const profile = LANGUAGE_PROFILES[code];
                        const selected = targetLang === code;
                        const fontBucket = SCRIPT_FONT_BUCKET[profile.script];
                        return (
                          <li key={code} className="atlas-ledger-item">
                            <button
                              type="button"
                              className="atlas-row-btn"
                              data-selected={selected}
                              aria-pressed={selected}
                              onClick={() => selectTargetFromLedger(code)}
                            >
                              <div className="atlas-lang-id">
                                <div className="atlas-lang-head">
                                  <span
                                    className="atlas-native-name"
                                    lang={profile.code}
                                    dir={profile.direction}
                                    data-script={fontBucket}
                                  >
                                    {profile.nativeName}
                                  </span>
                                  <span className="atlas-code">{profile.code}</span>
                                </div>
                                <span className="atlas-english-name">{profile.name}</span>
                              </div>

                              <div className="atlas-lang-body">
                                <div className="atlas-specimen-line">
                                  <span
                                    className="atlas-specimen"
                                    lang={profile.code}
                                    dir={profile.direction}
                                    data-script={fontBucket}
                                  >
                                    {profile.specimen}
                                  </span>
                                  <span className="atlas-specimen-gloss">
                                    {profile.specimenGloss}
                                  </span>
                                </div>

                                <div className="atlas-meta-strip">
                                  <span className="atlas-tag">
                                    {profile.direction.toUpperCase()}
                                  </span>
                                  <span className="atlas-tag">
                                    {profile.wordSpaced ? 'Spaced' : 'Unspaced'}
                                  </span>
                                  <span className="atlas-tag">{profile.scale}</span>
                                  <span className="atlas-tag atlas-tag-aid">
                                    {formatAidMeta(profile)}
                                  </span>
                                </div>

                                <p className="atlas-eng-note">
                                  {profile.segmentationNote} {profile.morphologyNote}
                                </p>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <aside className="atlas-inspector" aria-label="Language pair inspector">
          <div className="inspector-pair-bar">
            <div className="inspector-select-field">
              <label htmlFor="atlas-base-select">Base</label>
              <select
                id="atlas-base-select"
                value={baseLang}
                onChange={(e) => handleBaseChange(e.target.value as LangCode)}
              >
                {LANGUAGE_ORDER.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_PROFILES[code].name} ({code})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="inspector-swap-btn"
              onClick={handleSwapPair}
              aria-label="Swap base and target languages"
              title="Swap base and target languages"
            >
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M3 5.5h10m0 0-2.5-2.5M13 5.5 10.5 8M13 10.5H3m0 0L5.5 8M3 10.5 5.5 13"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <div className="inspector-select-field">
              <label htmlFor="atlas-target-select">Target</label>
              <select
                id="atlas-target-select"
                value={targetLang}
                onChange={(e) => handleTargetChange(e.target.value as LangCode)}
              >
                {LANGUAGE_ORDER.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_PROFILES[code].name} ({code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <motion.div
            key={summary.pairId}
            className="inspector-body"
            initial={reducedMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={panelTransition}
          >
            <div className="inspector-specimen">
              <div className="inspector-specimen-meta">
                <h3 className="inspector-pair-title">
                  {summary.base.name} to {summary.target.name}
                </h3>
                <span className="inspector-pair-code">{summary.pairId}</span>
              </div>
              <p
                className="inspector-specimen-text"
                lang={summary.target.code}
                dir={summary.target.direction}
                data-script={targetFontBucket}
              >
                {summary.target.specimen}
              </p>
              <p className="inspector-specimen-gloss">{summary.target.specimenGloss}</p>
            </div>

            <div className="inspector-row">
              <div className="inspector-row-head">
                <span className="inspector-label">Reading aids</span>
                {hasDualAids && (
                  <span className="inspector-dual-badge">Dual aids active</span>
                )}
              </div>
              <div className="inspector-aid-list">
                {summary.activeAids.map((aid) => (
                  <span key={`${aid.fromLang}-${aid.id}`} className="atlas-tag atlas-tag-aid">
                    {aid.label} · {LANGUAGE_PROFILES[aid.fromLang].name}
                  </span>
                ))}
              </div>
              {hasDualAids && (
                <p className="inspector-subtle-note">
                  Both {summary.base.aid.label} and {summary.target.aid.label} stay available
                  together in the same paragraph.
                </p>
              )}
            </div>

            <div className="inspector-row">
              <span className="inspector-label">
                How Diglota handles {summary.target.name}
              </span>
              <p className="inspector-copy">
                {summary.target.segmentationNote} {summary.target.morphologyNote}
              </p>
              <div className="inspector-pipeline-meta">
                <span className="inspector-pipeline-pill">{summary.segmenter}</span>
                <span className="inspector-pipeline-reason">{summary.segmenterReason}</span>
              </div>
            </div>

            <div className="inspector-row">
              <span className="inspector-label">Ready offline</span>
              <div className="inspector-chips">
                <span className="inspector-chip">
                  <span className="inspector-dot" aria-hidden="true" />
                  Offline lexicon
                </span>
                <span className="inspector-chip">{summary.target.scale} scale</span>
                <span className="inspector-chip">
                  <span
                    className={`inspector-dot${summary.hasBundledStarter ? '' : ' inspector-dot-neutral'}`}
                    aria-hidden="true"
                  />
                  {summary.hasBundledStarter ? 'Starter stories included' : 'Weave any article'}
                </span>
              </div>
            </div>

            {summary.showcasePairId ? (
              <div className="inspector-cta-wrap">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleOpenInStudio}
                >
                  Open in reading studio
                </button>
              </div>
            ) : (
              <p className="inspector-desktop-note">
                Ready in the desktop app across all 110 directed language pairs.
              </p>
            )}
          </motion.div>
        </aside>
      </div>
    </div>
  );
}

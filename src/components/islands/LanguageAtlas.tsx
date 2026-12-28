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

type AtlasView = 'ledger' | 'matrix';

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
    title: 'Latin and Cyrillic phonetics and morphology',
    codes: ['en', 'es', 'fr', 'de', 'it', 'pt', 'ru'],
  },
];

const ATLAS_VIEWS: ReadonlyArray<{ readonly id: AtlasView; readonly label: string }> = [
  { id: 'ledger', label: 'Linguistic ledger' },
  { id: 'matrix', label: '11x11 pair matrix' },
];

const SCRIPT_FONT_BUCKET: Readonly<Record<ScriptId, 'cjk' | 'ar' | 'default'>> = {
  latin: 'default',
  cyrillic: 'default',
  arabic: 'ar',
  cjk: 'cjk',
  kana: 'cjk',
  hangul: 'cjk',
};

const ROUTE_META: Readonly<
  Record<SegmenterKind, { readonly key: 'hmm' | 'cross' | 'han'; readonly short: string }>
> = {
  SameScriptHMMSegmenter: { key: 'hmm', short: 'HMM' },
  CrossScriptSegmenter: { key: 'cross', short: 'X' },
  HanOverlapSegmenter: { key: 'han', short: 'Han' },
};

function formatAidMeta(profile: LanguageProfileSpec): string {
  const scope = profile.aid.appliesTo === 'both' ? 'base + target' : 'target';
  return `${profile.aid.label} (${scope})`;
}

export default function LanguageAtlas(): JSX.Element {
  const reducedMotion = useReducedMotion();
  const [view, setView] = useState<AtlasView>('ledger');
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
          11 language profiles, 110 directed pairs, 3 segmenter pipelines
        </p>
      </div>

      <div className="atlas-layout">
        <div className="atlas-main">
          <AnimatePresence mode="wait" initial={false}>
            {view === 'ledger' ? (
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
            ) : (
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
                  <span>Rows are base language; columns are target language.</span>
                  <div className="atlas-legend-keys">
                    <span className="atlas-legend-item">
                      <span className="atlas-swatch atlas-swatch-hmm" aria-hidden="true" />
                      HMM same-script
                    </span>
                    <span className="atlas-legend-item">
                      <span className="atlas-swatch atlas-swatch-cross" aria-hidden="true" />
                      Cross-script
                    </span>
                    <span className="atlas-legend-item">
                      <span className="atlas-swatch atlas-swatch-han" aria-hidden="true" />
                      Han overlap
                    </span>
                  </div>
                </div>

                <div className="atlas-matrix-scroll">
                  <table className="atlas-matrix">
                    <caption className="sr-only">
                      Directed language pair matrix showing segmenter routing across 110 pairs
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

                            const cellRoute = matrixRoutes.get(`${rowCode}-${colCode}`);
                            if (!cellRoute) return <td key={colCode} />;
                            const routeMeta = ROUTE_META[cellRoute.segmenter];
                            const selected = rowCode === baseLang && colCode === targetLang;
                            const isDual = cellRoute.activeAids.length > 1;
                            const cellLabel = `${cellRoute.base.name} to ${cellRoute.target.name}: ${cellRoute.segmenter}${isDual ? ', dual reading aids' : ''}`;

                            return (
                              <td key={colCode}>
                                <button
                                  type="button"
                                  className="atlas-cell-btn"
                                  data-route={routeMeta.key}
                                  data-selected={selected}
                                  data-showcase={Boolean(cellRoute.showcasePairId)}
                                  aria-pressed={selected}
                                  aria-label={cellLabel}
                                  title={cellLabel}
                                  onClick={() => {
                                    setBaseLang(rowCode);
                                    setTargetLang(colCode);
                                  }}
                                >
                                  {isDual ? '2x' : routeMeta.short}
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
            )}
          </AnimatePresence>
        </div>

        <aside className="atlas-inspector" aria-label="Pair engineering inspector">
          <div className="inspector-pair-bar">
            <div className="inspector-select-field">
              <label htmlFor="atlas-base-select">Base language</label>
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
              Swap
            </button>

            <div className="inspector-select-field">
              <label htmlFor="atlas-target-select">Target language</label>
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
            <div className="inspector-heading-row">
              <h3 className="inspector-pair-title">
                {summary.base.name} to {summary.target.name}
              </h3>
              <span className="inspector-pair-code">{summary.pairId}</span>
            </div>

            <div className="inspector-block">
              <span className="inspector-label">Segmenter pipeline</span>
              <span className="inspector-segmenter-pill">{summary.segmenter}</span>
              <p className="inspector-copy">{summary.segmenterReason}</p>
            </div>

            <div className="inspector-block">
              <span className="inspector-label">Active reading aids</span>
              <div className="inspector-aid-list">
                {summary.activeAids.map((aid) => (
                  <span key={`${aid.fromLang}-${aid.id}`} className="atlas-tag atlas-tag-aid">
                    {aid.label} ({LANGUAGE_PROFILES[aid.fromLang].name})
                  </span>
                ))}
              </div>
              {hasDualAids && (
                <p className="inspector-dual-note">
                  Dual-aid pair: both {summary.base.name} ({summary.base.aid.label}) and{' '}
                  {summary.target.name} ({summary.target.aid.label}) activate together inside the
                  same paragraph.
                </p>
              )}
            </div>

            <div className="inspector-block">
              <span className="inspector-label">{summary.target.name} target profile</span>
              <dl className="inspector-dl">
                <div className="inspector-dl-row">
                  <dt>Segmentation</dt>
                  <dd>{summary.target.segmentationNote}</dd>
                </div>
                <div className="inspector-dl-row">
                  <dt>Lemmatization</dt>
                  <dd>{summary.target.morphologyNote}</dd>
                </div>
                <div className="inspector-dl-row">
                  <dt>Grammar headings</dt>
                  <dd>
                    <span
                      className="inspector-headings-list"
                      lang={summary.target.code}
                      dir={summary.target.direction}
                    >
                      {summary.target.explainHeadings.map((heading) => (
                        <span key={heading} className="atlas-tag">
                          {heading}
                        </span>
                      ))}
                    </span>
                  </dd>
                </div>
              </dl>
            </div>

            <div className="inspector-block">
              <span className="inspector-label">Offline readiness</span>
              <div className="inspector-readiness">
                <div className="inspector-readiness-item">
                  <span className="inspector-dot" aria-hidden="true" />
                  <span>Prebuilt SQLite lexicon ready</span>
                </div>
                <div className="inspector-readiness-item">
                  <span
                    className={`inspector-dot${summary.hasBundledStarter ? '' : ' inspector-dot-neutral'}`}
                    aria-hidden="true"
                  />
                  <span>
                    {summary.hasBundledStarter
                      ? 'Bundled starter lessons included'
                      : 'Composed on demand from local articles or URLs'}
                  </span>
                </div>
              </div>
            </div>

            {summary.showcasePairId && (
              <div className="inspector-cta-wrap">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleOpenInStudio}
                >
                  Open in reading studio
                </button>
              </div>
            )}
          </motion.div>
        </aside>
      </div>
    </div>
  );
}

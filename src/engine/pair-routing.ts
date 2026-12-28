import type {
  AidId,
  LangCode,
  LanguageProfileSpec,
  PairRouteSummary,
  SegmenterKind,
  StudioPairId,
} from './types';

export const BUNDLED_STARTER_PAIRS: ReadonlySet<string> = new Set([
  'en-ar',
  'en-de',
  'en-es',
  'en-fr',
  'en-it',
  'en-ja',
  'en-ko',
  'en-pt',
  'en-ru',
  'en-zh',
  'ja-ko',
]);

const SHOWCASE_PAIRS: ReadonlySet<StudioPairId> = new Set([
  'en-es',
  'en-zh',
  'en-ja',
  'ja-ko',
  'en-ar',
]);

function isStudioPairId(pairId: string): pairId is StudioPairId {
  return SHOWCASE_PAIRS.has(pairId as StudioPairId);
}

export function routePairSegmenter(
  base: LanguageProfileSpec,
  target: LanguageProfileSpec,
): PairRouteSummary {
  const pairId = `${base.code}-${target.code}`;

  let segmenter: SegmenterKind;
  let segmenterReason: string;

  const isHanOverlap =
    (base.script === 'cjk' && target.script === 'kana') ||
    (base.script === 'kana' && target.script === 'cjk');

  if (isHanOverlap) {
    segmenter = 'HanOverlapSegmenter';
    segmenterReason =
      'Chinese and Japanese share Unicode Han ideographs, so runs cannot split by script block alone; kana context, compound lexicons, and sentence priors separate base and target spans.';
  } else if (base.script !== target.script) {
    segmenter = 'CrossScriptSegmenter';
    segmenterReason = `${base.name} (${base.script}) and ${target.name} (${target.script}) occupy disjoint Unicode script ranges, enabling deterministic script-boundary segmentation with punctuation attachment.`;
  } else {
    segmenter = 'SameScriptHMMSegmenter';
    segmenterReason = `Both ${base.name} and ${target.name} share the ${base.script} script, so Diglota runs a Viterbi HMM with stop-word anchors, character n-gram emissions, and span-transition smoothing.`;
  }

  const activeAids: Array<{
    readonly id: AidId;
    readonly label: string;
    readonly fromLang: LangCode;
  }> = [
    {
      id: target.aid.id,
      label: target.aid.label,
      fromLang: target.code,
    },
  ];

  if (base.aid.appliesTo === 'both' && base.aid.id !== target.aid.id) {
    activeAids.push({
      id: base.aid.id,
      label: base.aid.label,
      fromLang: base.code,
    });
  }

  const summary: PairRouteSummary = {
    pairId,
    base,
    target,
    segmenter,
    segmenterReason,
    activeAids,
    hasBundledStarter: BUNDLED_STARTER_PAIRS.has(pairId),
    ...(isStudioPairId(pairId) ? { showcasePairId: pairId } : {}),
  };

  return summary;
}

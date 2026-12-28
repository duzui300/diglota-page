import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

async function loadTsModule(relativePath) {
  const entry = path.join(projectRoot, relativePath);
  const result = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'es2022',
  });
  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

const [
  aidResolver,
  reducerMod,
  selectorsMod,
  pairRoutingMod,
  profilesMod,
  fixturesMod,
  weaveMod,
] = await Promise.all([
  loadTsModule('src/engine/aid-resolver.ts'),
  loadTsModule('src/engine/reducer.ts'),
  loadTsModule('src/engine/selectors.ts'),
  loadTsModule('src/engine/pair-routing.ts'),
  loadTsModule('src/data/language-profiles.ts'),
  loadTsModule('src/data/studio-fixtures.ts'),
  loadTsModule('src/data/weave-spectrum.ts'),
]);

const { resolveAid, resolveGlossVisible } = aidResolver;
const { createInitialStudioState, studioReducer } = reducerMod;
const { getEffectiveStage, findTokenById, findSentenceById } = selectorsMod;
const { BUNDLED_STARTER_PAIRS, routePairSegmenter } = pairRoutingMod;
const { LANGUAGE_ORDER, LANGUAGE_PROFILES } = profilesMod;
const { STUDIO_PAIR_ORDER, STUDIO_FIXTURES } = fixturesMod;
const { WEAVE_SPECTRUM } = weaveMod;

test('resolveAid handles ruby adaptive vs all vs off and preserves okurigana split', () => {
  const furiganaAid = {
    kind: 'ruby',
    id: 'furigana',
    label: 'Furigana',
    segments: [
      { base: '温', rt: 'あたた' },
      { base: 'かい' },
    ],
  };

  assert.deepEqual(resolveAid(undefined, 'adaptive', 'new', false), { kind: 'none' });
  assert.deepEqual(resolveAid(furiganaAid, 'off', 'new', false), { kind: 'none' });

  const adaptiveNew = resolveAid(furiganaAid, 'adaptive', 'new', false);
  assert.equal(adaptiveNew.kind, 'ruby');
  assert.equal(adaptiveNew.hiddenUntilPeek, false);
  assert.deepEqual(adaptiveNew.segments, [
    { base: '温', rt: 'あたた' },
    { base: 'かい' },
  ]);

  const adaptiveMatureHidden = resolveAid(furiganaAid, 'adaptive', 'mature', false);
  assert.equal(adaptiveMatureHidden.kind, 'ruby');
  assert.equal(adaptiveMatureHidden.hiddenUntilPeek, true);

  const adaptiveMaturePeeked = resolveAid(furiganaAid, 'adaptive', 'mature', true);
  assert.equal(adaptiveMaturePeeked.kind, 'ruby');
  assert.equal(adaptiveMaturePeeked.hiddenUntilPeek, false);

  const allMature = resolveAid(furiganaAid, 'all', 'mature', false);
  assert.equal(allMature.kind, 'ruby');
  assert.equal(allMature.hiddenUntilPeek, false);
});

test('resolveAid handles inline-tashkeel bare vs full vs hover peek', () => {
  const tashkeelAid = {
    kind: 'inline-tashkeel',
    id: 'tashkeel',
    label: 'Tashkeel',
    full: 'الْمَخْبَز',
    bare: 'المخبز',
    transliteration: 'al-makhbaz',
  };

  assert.deepEqual(resolveAid(tashkeelAid, 'off', 'new', false), { kind: 'none' });

  const adaptiveLearning = resolveAid(tashkeelAid, 'adaptive', 'learning', false);
  assert.deepEqual(adaptiveLearning, {
    kind: 'inline-tashkeel',
    id: 'tashkeel',
    full: 'الْمَخْبَز',
    bare: 'المخبز',
    showFull: true,
    peekFullOnHover: false,
  });

  const adaptiveMatureBare = resolveAid(tashkeelAid, 'adaptive', 'mature', false);
  assert.deepEqual(adaptiveMatureBare, {
    kind: 'inline-tashkeel',
    id: 'tashkeel',
    full: 'الْمَخْبَز',
    bare: 'المخبز',
    showFull: false,
    peekFullOnHover: true,
  });

  const adaptiveMaturePeeked = resolveAid(tashkeelAid, 'adaptive', 'mature', true);
  assert.equal(adaptiveMaturePeeked.kind, 'inline-tashkeel');
  assert.equal(adaptiveMaturePeeked.showFull, true);
  assert.equal(adaptiveMaturePeeked.peekFullOnHover, true);

  const allMature = resolveAid(tashkeelAid, 'all', 'mature', false);
  assert.equal(allMature.kind, 'inline-tashkeel');
  assert.equal(allMature.showFull, true);
  assert.equal(allMature.peekFullOnHover, false);
});

test('resolveAid handles phonetic-ipa off and on modes', () => {
  const ipaAid = {
    kind: 'phonetic-ipa',
    id: 'ipa',
    label: 'IPA',
    ipa: '/desˈpjeɾ.ta/',
  };

  assert.deepEqual(resolveAid(ipaAid, 'off', 'new', false), { kind: 'none' });
  assert.deepEqual(resolveAid(ipaAid, 'adaptive', 'new', false), { kind: 'none' });
  assert.deepEqual(resolveAid(ipaAid, 'on', 'mature', false), {
    kind: 'phonetic-ipa',
    id: 'ipa',
    ipa: '/desˈpjeɾ.ta/',
  });
});

test('resolveGlossVisible follows readingMode, glossMode, mastery stage, and peek state', () => {
  assert.equal(resolveGlossVisible(undefined, 'all', 'diglot', 'new', false), 'hidden');
  assert.equal(resolveGlossVisible('wakes up', 'off', 'diglot', 'new', false), 'hidden');
  assert.equal(resolveGlossVisible('wakes up', 'all', 'target', 'new', false), 'hidden');
  assert.equal(resolveGlossVisible('wakes up', 'all', 'diglot', 'mature', false), 'visible');
  assert.equal(resolveGlossVisible('wakes up', 'adaptive', 'diglot', 'learning', false), 'visible');
  assert.equal(resolveGlossVisible('wakes up', 'adaptive', 'fade', 'mature', false), 'collapsed');
  assert.equal(resolveGlossVisible('wakes up', 'adaptive', 'fade', 'mature', true), 'visible');
});

test('studioReducer manages pair switches, word vs sentence inspect, peeks, and mastery cycling', () => {
  const initial = createInitialStudioState();
  assert.equal(initial.pairId, 'en-es');
  assert.equal(initial.inspectLevel, 'word');
  assert.equal(initial.sentenceAction, 'explain');
  assert.equal(initial.aidModes.ipa, 'off');
  assert.equal(initial.activeWordId, STUDIO_FIXTURES['en-es'].defaultWordId);
  assert.equal(initial.activeSentenceId, STUDIO_FIXTURES['en-es'].defaultSentenceId);

  let state = studioReducer(initial, { type: 'SET_PEEK', wordId: 'es-s1-mientras', open: true });
  state = studioReducer(state, { type: 'SET_PEEK', wordId: 'es-s1-mientras', open: true });
  assert.deepEqual(state.peekedWordIds, ['es-s1-mientras']);

  state = studioReducer(state, { type: 'SWAP_TRANSLATION_DIRECTION' });
  assert.equal(state.translationReversed, true);

  state = studioReducer(state, { type: 'SELECT_PAIR', pairId: 'ja-ko' });
  assert.equal(state.pairId, 'ja-ko');
  assert.equal(state.aidModes.hanja, 'adaptive');
  assert.equal(state.aidModes.furigana, 'adaptive');
  assert.equal(state.activeWordId, STUDIO_FIXTURES['ja-ko'].defaultWordId);
  assert.equal(state.activeSentenceId, STUDIO_FIXTURES['ja-ko'].defaultSentenceId);
  assert.deepEqual(state.peekedWordIds, []);
  assert.equal(state.translationReversed, false);

  state = studioReducer(state, {
    type: 'SELECT_SENTENCE',
    sentenceId: 'ko-s2',
    action: 'translate',
  });
  assert.equal(state.inspectLevel, 'sentence');
  assert.equal(state.activeSentenceId, 'ko-s2');
  assert.equal(state.sentenceAction, 'translate');

  state = studioReducer(state, { type: 'SELECT_WORD', wordId: 'ko-s1-sijang' });
  assert.equal(state.inspectLevel, 'word');
  assert.equal(state.activeWordId, 'ko-s1-sijang');
  assert.equal(state.activeSentenceId, 'ko-s1');

  const progression = ['new', 'learning', 'young', 'mature', 'new'];
  for (let i = 0; i < progression.length - 1; i += 1) {
    state = studioReducer(state, {
      type: 'CYCLE_SAVE_WORD',
      wordId: 'ko-s1-cheonmak',
      currentStage: progression[i],
    });
    assert.equal(state.savedWordStages['ko-s1-cheonmak'], progression[i + 1]);
  }

  state = studioReducer(state, {
    type: 'CYCLE_SAVE_WORD',
    wordId: 'ko-s1-cheonmak',
    currentStage: 'due',
  });
  assert.equal(state.savedWordStages['ko-s1-cheonmak'], 'young');

  const token = findTokenById(STUDIO_FIXTURES['ja-ko'], 'ko-s1-cheonmak');
  assert.ok(token);
  assert.equal(getEffectiveStage(token, state.savedWordStages), 'young');

  state = studioReducer(state, { type: 'TOGGLE_AUDIO_TARGET_ONLY' });
  assert.equal(state.audioTargetOnly, true);
});

test('routePairSegmenter classifies all 110 directed language pairs and dual aids accurately', () => {
  assert.equal(LANGUAGE_ORDER.length, 11);

  let directedPairCount = 0;
  let hanOverlapCount = 0;
  let crossScriptCount = 0;
  let sameScriptCount = 0;

  for (const baseCode of LANGUAGE_ORDER) {
    for (const targetCode of LANGUAGE_ORDER) {
      if (baseCode === targetCode) {
        continue;
      }
      directedPairCount += 1;
      const route = routePairSegmenter(
        LANGUAGE_PROFILES[baseCode],
        LANGUAGE_PROFILES[targetCode],
      );
      assert.equal(route.pairId, `${baseCode}-${targetCode}`);
      assert.ok(route.activeAids.length >= 1);
      assert.equal(route.hasBundledStarter, BUNDLED_STARTER_PAIRS.has(route.pairId));

      if (route.segmenter === 'HanOverlapSegmenter') {
        hanOverlapCount += 1;
      } else if (route.segmenter === 'CrossScriptSegmenter') {
        crossScriptCount += 1;
      } else {
        sameScriptCount += 1;
      }
    }
  }

  assert.equal(directedPairCount, 110);
  assert.equal(hanOverlapCount, 2);
  assert.equal(sameScriptCount, 30);
  assert.equal(crossScriptCount, 78);

  assert.equal(
    routePairSegmenter(LANGUAGE_PROFILES.ja, LANGUAGE_PROFILES.zh).segmenter,
    'HanOverlapSegmenter',
  );
  assert.equal(
    routePairSegmenter(LANGUAGE_PROFILES.zh, LANGUAGE_PROFILES.ja).segmenter,
    'HanOverlapSegmenter',
  );
  assert.equal(
    routePairSegmenter(LANGUAGE_PROFILES.en, LANGUAGE_PROFILES.ar).segmenter,
    'CrossScriptSegmenter',
  );
  assert.equal(
    routePairSegmenter(LANGUAGE_PROFILES.en, LANGUAGE_PROFILES.ja).segmenter,
    'CrossScriptSegmenter',
  );
  assert.equal(
    routePairSegmenter(LANGUAGE_PROFILES.en, LANGUAGE_PROFILES.es).segmenter,
    'SameScriptHMMSegmenter',
  );
  assert.equal(
    routePairSegmenter(LANGUAGE_PROFILES.de, LANGUAGE_PROFILES.fr).segmenter,
    'SameScriptHMMSegmenter',
  );

  const jaKo = routePairSegmenter(LANGUAGE_PROFILES.ja, LANGUAGE_PROFILES.ko);
  assert.deepEqual(
    jaKo.activeAids.map((aid) => `${aid.fromLang}:${aid.id}`),
    ['ko:hanja', 'ja:furigana'],
  );
  assert.equal(jaKo.hasBundledStarter, true);
  assert.equal(jaKo.showcasePairId, 'ja-ko');

  const enAr = routePairSegmenter(LANGUAGE_PROFILES.en, LANGUAGE_PROFILES.ar);
  assert.deepEqual(
    enAr.activeAids.map((aid) => `${aid.fromLang}:${aid.id}`),
    ['ar:tashkeel'],
  );
  assert.equal(enAr.showcasePairId, 'en-ar');

  const deAr = routePairSegmenter(LANGUAGE_PROFILES.de, LANGUAGE_PROFILES.ar);
  assert.equal(deAr.hasBundledStarter, false);
  assert.equal(deAr.showcasePairId, undefined);
});

test('studio fixtures and weave spectrum uphold domain invariants', () => {
  assert.deepEqual(STUDIO_PAIR_ORDER, ['en-es', 'en-zh', 'en-ja', 'ja-ko', 'en-ar']);

  for (const pairId of STUDIO_PAIR_ORDER) {
    const fixture = STUDIO_FIXTURES[pairId];
    assert.ok(findTokenById(fixture, fixture.defaultWordId), `${pairId} defaultWordId exists`);
    assert.ok(
      findSentenceById(fixture, fixture.defaultSentenceId),
      `${pairId} defaultSentenceId exists`,
    );
    assert.equal(fixture.sentences.length, 2, `${pairId} has 2 sentences`);

    for (const sentence of fixture.sentences) {
      const targetTokens = sentence.tokens.filter((token) => token.role === 'target');
      assert.ok(targetTokens.length >= 2, `${sentence.id} has multiple target tokens`);
      assert.ok(
        targetTokens.some((token) => token.stage === 'mature'),
        `${sentence.id} includes a mature token for adaptive hiding`,
      );
      assert.equal(sentence.grammarPoints.length, 3, `${sentence.id} has 3 grammar points`);
      assert.equal(sentence.grammarHeadings.length, 3, `${sentence.id} has 3 grammar headings`);
    }
  }

  assert.equal(WEAVE_SPECTRUM.length, 4);
  for (const stage of WEAVE_SPECTRUM) {
    const targetTokens = stage.tokens.filter((token) => token.role === 'target');
    assert.ok(targetTokens.length >= 4, `${stage.id} has clickable target tokens`);
    for (const token of targetTokens) {
      assert.ok(token.gloss, `${token.id} has gloss`);
      assert.ok(token.stage, `${token.id} has mastery stage`);
      assert.ok(token.aid, `${token.id} has aid`);
      assert.ok(token.lookup, `${token.id} has lookup entry`);
    }
  }
});

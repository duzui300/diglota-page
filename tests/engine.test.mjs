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
const { PLAYBACK_RATE_STEPS, createInitialStudioState, studioReducer } = reducerMod;
const { getEffectiveStage, findTokenById, findSentenceById, findSentenceForWord } = selectorsMod;
const { BUNDLED_STARTER_PAIRS, routePairSegmenter } = pairRoutingMod;
const { LANGUAGE_ORDER, LANGUAGE_PROFILES } = profilesMod;
const { STUDIO_PAIR_ORDER, STUDIO_FIXTURES } = fixturesMod;
const {
  WEAVE_MIN_RATIO,
  WEAVE_MAX_RATIO,
  WEAVE_LEVELS,
  WEAVE_AMOUNT_PRESETS,
  WEAVE_GRAINS,
  ratioToBand,
  selectWeavePassage,
  describeWeave,
} = weaveMod;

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

test('3-dial weave controls keep grain, ratio band, and level strictly independent', () => {
  assert.equal(WEAVE_MIN_RATIO, 15);
  assert.equal(WEAVE_MAX_RATIO, 75);
  assert.deepEqual(
    WEAVE_LEVELS.map((l) => [l.id, l.suggestedRatio, l.tier]),
    [
      ['auto', 38, 'mid'],
      ['A1', 22, 'intro'],
      ['A2', 30, 'intro'],
      ['B1', 40, 'mid'],
      ['B2', 50, 'mid'],
      ['C1', 60, 'advanced'],
      ['C2', 68, 'advanced'],
    ],
  );
  assert.deepEqual(
    WEAVE_AMOUNT_PRESETS.map((p) => [p.id, p.ratio]),
    [
      ['light', 22],
      ['balanced', 38],
      ['strong', 52],
      ['immersion', 68],
    ],
  );
  assert.deepEqual(
    WEAVE_GRAINS.map((g) => g.id),
    ['chunk', 'sentence'],
  );

  assert.equal(ratioToBand(15), 'light');
  assert.equal(ratioToBand(29), 'light');
  assert.equal(ratioToBand(30), 'balanced');
  assert.equal(ratioToBand(45), 'balanced');
  assert.equal(ratioToBand(46), 'strong');
  assert.equal(ratioToBand(59), 'strong');
  assert.equal(ratioToBand(60), 'immersion');
  assert.equal(ratioToBand(75), 'immersion');

  const sampleRatios = [22, 38, 52, 68];
  const sampleLevels = ['A1', 'B1', 'C1'];

  for (const ratio of sampleRatios) {
    for (const level of sampleLevels) {
      const sentenceVariant = selectWeavePassage('sentence', ratio, level);
      assert.equal(sentenceVariant.grain, 'sentence');
      assert.equal(sentenceVariant.sentences.length, 4);

      let hasBaseOnlySentence = false;
      let hasTargetOnlySentence = false;
      for (const sentence of sentenceVariant.sentences) {
        const hasBase = sentence.some((t) => t.role === 'base');
        const hasTarget = sentence.some((t) => t.role === 'target');
        assert.equal(
          hasBase && hasTarget,
          false,
          `sentence grain (${ratio}%, ${level}) must never mix base and target in one sentence`,
        );
        if (hasBase) hasBaseOnlySentence = true;
        if (hasTarget) hasTargetOnlySentence = true;
        for (const token of sentence.filter((t) => t.role === 'target')) {
          assert.ok(token.gloss, `${token.id} has gloss`);
          assert.ok(token.stage, `${token.id} has stage`);
          assert.ok(token.aid, `${token.id} has aid`);
          assert.ok(token.lookup && token.lookup.sourceLabel, `${token.id} has lookup`);
        }
      }
      assert.ok(hasBaseOnlySentence, `sentence grain (${ratio}%, ${level}) has English sentence`);
      assert.ok(hasTargetOnlySentence, `sentence grain (${ratio}%, ${level}) has Spanish sentence`);

      const chunkVariant = selectWeavePassage('chunk', ratio, level);
      assert.equal(chunkVariant.grain, 'chunk');
      assert.equal(chunkVariant.sentences.length, 3);
      const hasMixedSentence = chunkVariant.sentences.some(
        (s) => s.some((t) => t.role === 'base') && s.some((t) => t.role === 'target'),
      );
      assert.ok(hasMixedSentence, `chunk grain (${ratio}%, ${level}) mixes within sentences`);
      for (const sentence of chunkVariant.sentences) {
        for (const token of sentence.filter((t) => t.role === 'target')) {
          assert.ok(token.gloss, `${token.id} has gloss`);
          assert.ok(token.stage, `${token.id} has stage`);
          assert.ok(token.aid, `${token.id} has aid`);
          assert.ok(token.lookup && token.lookup.sourceLabel, `${token.id} has lookup`);
        }
      }
    }
  }

  const flattenTargetText = (variant) =>
    variant.sentences
      .flat()
      .filter((t) => t.role === 'target')
      .map((t) => t.text)
      .join(' | ');

  const chunkIntro = selectWeavePassage('chunk', 38, 'A1');
  const chunkMid = selectWeavePassage('chunk', 38, 'B1');
  const chunkAdv = selectWeavePassage('chunk', 38, 'C1');
  assert.notEqual(flattenTargetText(chunkIntro), flattenTargetText(chunkMid));
  assert.notEqual(flattenTargetText(chunkMid), flattenTargetText(chunkAdv));
  assert.ok(flattenTargetText(chunkAdv).includes('Al despuntar el alba'));

  const sentIntro = selectWeavePassage('sentence', 52, 'A1');
  const sentAdv = selectWeavePassage('sentence', 52, 'C2');
  assert.notEqual(flattenTargetText(sentIntro), flattenTargetText(sentAdv));

  const pcts = sampleRatios.map((r) => selectWeavePassage('chunk', r, 'auto').actualPct);
  assert.ok(pcts[0] < pcts[1] && pcts[1] < pcts[2] && pcts[2] < pcts[3]);

  const descChunk = describeWeave('chunk', 38, 'auto');
  assert.ok(descChunk.includes('About 38% Spanish.'));
  assert.ok(descChunk.includes('judge the level'));

  const descSentence = describeWeave('sentence', 22, 'C1');
  assert.ok(descSentence.includes('About 22% Spanish.'));
  assert.ok(descSentence.includes('Advanced:'));
  assert.ok(descSentence.includes('Spanish sentence every few lines'));
});

test('studioReducer manages popovers, sentence bar, player, font scale, and saved word sync', () => {
  const initial = createInitialStudioState();
  assert.equal(initial.pairId, 'en-es');
  assert.equal(initial.readingMode, 'diglot');
  assert.equal(initial.glossMode, 'adaptive');
  assert.equal(initial.aidModes.ipa, 'off');
  assert.equal(initial.fontSizeStep, 0);
  assert.deepEqual(initial.popover, { kind: 'closed' });
  assert.equal(initial.selectedSentenceId, null);
  assert.equal(initial.playerOpen, false);
  assert.equal(initial.activeSentenceId, STUDIO_FIXTURES['en-es'].defaultSentenceId);
  assert.equal(initial.playbackRateIndex, 3);
  assert.equal(PLAYBACK_RATE_STEPS[initial.playbackRateIndex], 1.0);
  assert.deepEqual(
    initial.savedWordIds,
    STUDIO_FIXTURES['en-es'].focusVocab
      .filter((item) => item.defaultSaved)
      .map((item) => item.tokenId),
  );

  let state = studioReducer(initial, { type: 'OPEN_WORD_POPOVER', wordId: 'es-s4-escuchar' });
  assert.deepEqual(state.popover, {
    kind: 'word',
    wordId: 'es-s4-escuchar',
    showFullEntry: false,
  });
  assert.equal(state.activeSentenceId, 'es-s4');
  assert.equal(state.selectedSentenceId, null);

  state = studioReducer(state, { type: 'TOGGLE_FULL_ENTRY' });
  assert.deepEqual(state.popover, {
    kind: 'word',
    wordId: 'es-s4-escuchar',
    showFullEntry: true,
  });

  state = studioReducer(state, { type: 'CLOSE_POPOVER' });
  assert.deepEqual(state.popover, { kind: 'closed' });

  state = studioReducer(state, { type: 'SELECT_SENTENCE_BAR', sentenceId: 'es-s2' });
  assert.equal(state.selectedSentenceId, 'es-s2');
  assert.equal(state.activeSentenceId, 'es-s2');

  state = studioReducer(state, {
    type: 'OPEN_SENTENCE_POPOVER',
    sentenceId: 'es-s2',
    action: 'translate',
  });
  assert.deepEqual(state.popover, {
    kind: 'sentence',
    sentenceId: 'es-s2',
    action: 'translate',
  });
  assert.equal(state.selectedSentenceId, null);

  state = studioReducer(state, { type: 'SWAP_TRANSLATION_DIRECTION' });
  assert.equal(state.translationReversed, true);

  state = studioReducer(state, {
    type: 'OPEN_SENTENCE_POPOVER',
    sentenceId: 'es-s2',
    action: 'explain',
  });
  assert.equal(state.popover.kind, 'sentence');
  assert.equal(state.popover.action, 'explain');

  const newToken = findTokenById(STUDIO_FIXTURES['en-es'], 'es-s1-despierta');
  const matureToken = findTokenById(STUDIO_FIXTURES['en-es'], 'es-s1-mientras');
  assert.ok(newToken && matureToken);
  assert.equal(getEffectiveStage(newToken, state.savedWordIds), 'new');
  assert.equal(getEffectiveStage(matureToken, state.savedWordIds), 'mature');

  state = studioReducer(state, { type: 'TOGGLE_SAVE_WORD', wordId: 'es-s1-despierta' });
  assert.ok(state.savedWordIds.includes('es-s1-despierta'));
  assert.equal(getEffectiveStage(newToken, state.savedWordIds), 'learning');

  state = studioReducer(state, { type: 'TOGGLE_SAVE_WORD', wordId: 'es-s1-mientras' });
  assert.equal(getEffectiveStage(matureToken, state.savedWordIds), 'mature');

  state = studioReducer(state, { type: 'TOGGLE_SAVE_WORD', wordId: 'es-s1-despierta' });
  assert.equal(state.savedWordIds.includes('es-s1-despierta'), false);
  assert.equal(getEffectiveStage(newToken, state.savedWordIds), 'new');

  for (let i = 0; i < 6; i += 1) {
    state = studioReducer(state, { type: 'STEP_FONT_SIZE', delta: 1 });
  }
  assert.equal(state.fontSizeStep, 3);
  for (let i = 0; i < 10; i += 1) {
    state = studioReducer(state, { type: 'STEP_FONT_SIZE', delta: -1 });
  }
  assert.equal(state.fontSizeStep, -2);

  state = studioReducer(state, { type: 'SET_PLAYER_OPEN', open: true, sentenceId: 'es-s3' });
  assert.equal(state.playerOpen, true);
  assert.equal(state.activeSentenceId, 'es-s3');

  const seenRates = [];
  for (let i = 0; i < PLAYBACK_RATE_STEPS.length; i += 1) {
    state = studioReducer(state, { type: 'CYCLE_PLAYBACK_RATE' });
    seenRates.push(PLAYBACK_RATE_STEPS[state.playbackRateIndex]);
  }
  assert.deepEqual(seenRates, [1.2, 1.5, 0.6, 0.75, 0.9, 1.0]);

  state = studioReducer(state, { type: 'TOGGLE_AUDIO_TARGET_ONLY' });
  assert.equal(state.audioTargetOnly, true);

  state = studioReducer(state, { type: 'SET_PEEK', wordId: 'es-s1-mientras', open: true });
  state = studioReducer(state, { type: 'SET_PEEK', wordId: 'es-s1-mientras', open: true });
  assert.deepEqual(state.peekedWordIds, ['es-s1-mientras']);

  state = studioReducer(state, { type: 'SELECT_PAIR', pairId: 'ja-ko' });
  assert.equal(state.pairId, 'ja-ko');
  assert.equal(state.aidModes.hanja, 'adaptive');
  assert.equal(state.aidModes.furigana, 'adaptive');
  assert.deepEqual(state.popover, { kind: 'closed' });
  assert.equal(state.selectedSentenceId, null);
  assert.equal(state.playerOpen, false);
  assert.equal(state.activeSentenceId, STUDIO_FIXTURES['ja-ko'].defaultSentenceId);
  assert.deepEqual(state.peekedWordIds, []);
  assert.equal(state.translationReversed, false);
  assert.deepEqual(
    state.savedWordIds,
    STUDIO_FIXTURES['ja-ko'].focusVocab
      .filter((item) => item.defaultSaved)
      .map((item) => item.tokenId),
  );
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

test('studio fixtures uphold continuous reader paragraphs, rail metadata, and lookup contracts', () => {
  assert.deepEqual(STUDIO_PAIR_ORDER, ['en-es', 'en-zh', 'en-ja', 'ja-ko', 'en-ar']);

  for (const pairId of STUDIO_PAIR_ORDER) {
    const fixture = STUDIO_FIXTURES[pairId];
    assert.ok(fixture.baseName.length > 0, `${pairId} has baseName`);
    assert.ok(fixture.targetName.length > 0, `${pairId} has targetName`);
    assert.ok(fixture.wordCount > 0, `${pairId} has wordCount`);
    assert.ok(fixture.coveragePct > 0 && fixture.coveragePct <= 100, `${pairId} coveragePct valid`);
    assert.ok(fixture.coverageSummary.length > 0, `${pairId} has coverageSummary`);
    assert.ok(fixture.newToYou.length >= 3, `${pairId} has newToYou pills`);
    assert.equal(fixture.sentences.length, 4, `${pairId} has 4 continuous sentences`);
    assert.equal(fixture.paragraphs.length, 2, `${pairId} groups into 2 paragraphs`);
    assert.deepEqual(
      fixture.paragraphs.flat(),
      fixture.sentences.map((s) => s.id),
      `${pairId} paragraphs cover every sentence in order`,
    );

    assert.ok(findTokenById(fixture, fixture.defaultWordId), `${pairId} defaultWordId exists`);
    assert.ok(
      findSentenceById(fixture, fixture.defaultSentenceId),
      `${pairId} defaultSentenceId exists`,
    );
    assert.ok(
      findSentenceForWord(fixture, fixture.defaultWordId),
      `${pairId} defaultWordId resolves to owning sentence`,
    );

    assert.ok(fixture.focusVocab.length >= 5, `${pairId} has focusVocab`);
    assert.ok(
      fixture.focusVocab.some((item) => item.defaultSaved),
      `${pairId} seeds at least one defaultSaved focus item`,
    );
    for (const item of fixture.focusVocab) {
      const token = findTokenById(fixture, item.tokenId);
      assert.ok(token && token.role === 'target', `${pairId} focusVocab ${item.id} links to target token`);
    }
    assert.equal(fixture.recycledVocab.length, 2, `${pairId} has 2 recycledVocab items`);
    assert.ok(fixture.grammarNotes.length >= 2, `${pairId} has grammarNotes`);

    for (const sentence of fixture.sentences) {
      const targetTokens = sentence.tokens.filter((token) => token.role === 'target');
      assert.ok(targetTokens.length >= 2, `${sentence.id} has multiple target tokens`);
      assert.ok(
        targetTokens.some((token) => token.stage === 'mature'),
        `${sentence.id} includes a mature token for adaptive hiding`,
      );
      for (const token of targetTokens) {
        assert.ok(token.lookup, `${token.id} has lookup`);
        assert.ok(token.lookup.sourceLabel.length > 0, `${token.id} has sourceLabel`);
        assert.ok(token.lookup.fullEntry && token.lookup.fullEntry.length > 0, `${token.id} has fullEntry`);
      }
      assert.equal(sentence.grammarPoints.length, 3, `${sentence.id} has 3 grammar points`);
      assert.equal(sentence.grammarHeadings.length, 3, `${sentence.id} has 3 grammar headings`);
    }
  }
});

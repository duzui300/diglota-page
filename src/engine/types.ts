export type LangCode =
  | 'en'
  | 'es'
  | 'fr'
  | 'de'
  | 'it'
  | 'pt'
  | 'ru'
  | 'ar'
  | 'zh'
  | 'ja'
  | 'ko';

export type ScriptId =
  | 'latin'
  | 'cjk'
  | 'kana'
  | 'hangul'
  | 'cyrillic'
  | 'arabic';

export type ThemeId = 'paper' | 'sepia' | 'night';

export type ReadingMode = 'diglot' | 'fade' | 'target';

export type GlossMode = 'adaptive' | 'all' | 'off';

export type AidId = 'pinyin' | 'furigana' | 'hanja' | 'tashkeel' | 'ipa';

export type AidMode = 'adaptive' | 'all' | 'off' | 'on';

export type MasteryStage = 'new' | 'learning' | 'young' | 'mature' | 'due';

export type SegmenterKind =
  | 'SameScriptHMMSegmenter'
  | 'CrossScriptSegmenter'
  | 'HanOverlapSegmenter';

export type StudioPairId = 'en-zh' | 'en-ja' | 'ja-ko' | 'en-ar' | 'en-es';

export type WeaveStageId = 'word' | 'phrase' | 'sentence' | 'immersion';

export type SentenceActionKind = 'listen' | 'translate' | 'explain';

export interface RubySegment {
  readonly base: string;
  readonly rt?: string;
}

export type AidSpec =
  | {
      readonly kind: 'ruby';
      readonly id: 'pinyin' | 'furigana' | 'hanja';
      readonly label: string;
      readonly segments: ReadonlyArray<RubySegment>;
    }
  | {
      readonly kind: 'inline-tashkeel';
      readonly id: 'tashkeel';
      readonly label: 'Tashkeel';
      readonly full: string;
      readonly bare: string;
      readonly transliteration: string;
    }
  | {
      readonly kind: 'phonetic-ipa';
      readonly id: 'ipa';
      readonly label: 'IPA';
      readonly ipa: string;
      readonly stressNote?: string;
    };

export type ResolvedAid =
  | {
      readonly kind: 'ruby';
      readonly id: 'pinyin' | 'furigana' | 'hanja';
      readonly segments: ReadonlyArray<RubySegment>;
      readonly hiddenUntilPeek: boolean;
    }
  | {
      readonly kind: 'inline-tashkeel';
      readonly id: 'tashkeel';
      readonly full: string;
      readonly bare: string;
      readonly showFull: boolean;
      readonly peekFullOnHover: boolean;
    }
  | {
      readonly kind: 'phonetic-ipa';
      readonly id: 'ipa';
      readonly ipa: string;
    }
  | { readonly kind: 'none' };

export interface WordLookupEntry {
  readonly lemma: string;
  readonly pos: string;
  readonly displayForm?: string;
  readonly reading?: string;
  readonly hanja?: string;
  readonly ipa?: string;
  readonly gloss: string;
  readonly sense: string;
  readonly morphologyRule: string;
  readonly source: 'offline-lexicon' | 'morphology' | 'local-llm';
  readonly fsrsIntervalDays: number;
  readonly fsrsRetrievability: number;
  readonly example: string;
  readonly exampleBase: string;
}

export interface WordToken {
  readonly id: string;
  readonly text: string;
  readonly lang: LangCode;
  readonly role: 'base' | 'target' | 'punct';
  readonly gloss?: string;
  readonly stage?: MasteryStage;
  readonly aid?: AidSpec;
  readonly lookup?: WordLookupEntry;
  readonly spaceBefore?: boolean;
  readonly spaceAfter?: boolean;
}

export interface GrammarPoint {
  readonly heading: string;
  readonly span: string;
  readonly detail: string;
}

export interface SentenceUnit {
  readonly id: string;
  readonly dir: 'ltr' | 'rtl';
  readonly tokens: ReadonlyArray<WordToken>;
  readonly translation: {
    readonly toBase: string;
    readonly toTarget: string;
    readonly literalNote: string;
  };
  readonly grammarHeadings: readonly [string, string, string];
  readonly grammarPoints: ReadonlyArray<GrammarPoint>;
  readonly audio: {
    readonly targetText: string;
    readonly bilingualText: string;
    readonly targetLocale: string;
    readonly baseLocale: string;
    readonly rate: number;
  };
}

export interface AidControlConfig {
  readonly id: AidId;
  readonly kind: AidSpec['kind'];
  readonly label: string;
  readonly appliesTo: 'target' | 'both';
  readonly defaultMode: AidMode;
  readonly modes: ReadonlyArray<AidMode>;
}

export interface StudioPairFixture {
  readonly pairId: StudioPairId;
  readonly label: string;
  readonly nativeTitle: string;
  readonly baseLang: LangCode;
  readonly targetLang: LangCode;
  readonly targetDir: 'ltr' | 'rtl';
  readonly scaleBadge: string;
  readonly segmenter: SegmenterKind;
  readonly highlightNote: string;
  readonly sourceLesson: string;
  readonly availableAids: ReadonlyArray<AidControlConfig>;
  readonly sentences: ReadonlyArray<SentenceUnit>;
  readonly defaultWordId: string;
  readonly defaultSentenceId: string;
}

export interface WeaveStageFixture {
  readonly id: WeaveStageId;
  readonly label: string;
  readonly targetSharePct: number;
  readonly shelfLabel: string;
  readonly summary: string;
  readonly cognitiveNote: string;
  readonly tokens: ReadonlyArray<WordToken>;
}

export interface LanguageProfileSpec {
  readonly code: LangCode;
  readonly name: string;
  readonly nativeName: string;
  readonly script: ScriptId;
  readonly direction: 'ltr' | 'rtl';
  readonly wordSpaced: boolean;
  readonly scale: string;
  readonly aid: {
    readonly id: AidId;
    readonly kind: AidSpec['kind'];
    readonly label: string;
    readonly defaultMode: AidMode;
    readonly appliesTo: 'target' | 'both';
  };
  readonly specimen: string;
  readonly specimenGloss: string;
  readonly segmentationNote: string;
  readonly morphologyNote: string;
  readonly explainHeadings: readonly [string, string, string];
  readonly ttsRate: number;
}

export interface PairRouteSummary {
  readonly pairId: string;
  readonly base: LanguageProfileSpec;
  readonly target: LanguageProfileSpec;
  readonly segmenter: SegmenterKind;
  readonly segmenterReason: string;
  readonly activeAids: ReadonlyArray<{
    readonly id: AidId;
    readonly label: string;
    readonly fromLang: LangCode;
  }>;
  readonly hasBundledStarter: boolean;
  readonly showcasePairId?: StudioPairId;
}

export interface StudioState {
  readonly pairId: StudioPairId;
  readonly readingMode: ReadingMode;
  readonly glossMode: GlossMode;
  readonly aidModes: Partial<Record<AidId, AidMode>>;
  readonly inspectLevel: 'word' | 'sentence';
  readonly activeWordId: string | null;
  readonly activeSentenceId: string;
  readonly sentenceAction: SentenceActionKind;
  readonly audioTargetOnly: boolean;
  readonly translationReversed: boolean;
  readonly savedWordStages: Readonly<Record<string, MasteryStage>>;
  readonly peekedWordIds: ReadonlyArray<string>;
}

export type StudioAction =
  | { readonly type: 'SELECT_PAIR'; readonly pairId: StudioPairId }
  | { readonly type: 'SET_READING_MODE'; readonly mode: ReadingMode }
  | { readonly type: 'SET_GLOSS_MODE'; readonly mode: GlossMode }
  | { readonly type: 'SET_AID_MODE'; readonly aidId: AidId; readonly mode: AidMode }
  | { readonly type: 'SELECT_WORD'; readonly wordId: string }
  | {
      readonly type: 'SELECT_SENTENCE';
      readonly sentenceId: string;
      readonly action?: SentenceActionKind;
    }
  | { readonly type: 'SET_INSPECT_LEVEL'; readonly level: 'word' | 'sentence' }
  | { readonly type: 'SET_SENTENCE_ACTION'; readonly action: SentenceActionKind }
  | { readonly type: 'TOGGLE_AUDIO_TARGET_ONLY' }
  | { readonly type: 'SWAP_TRANSLATION_DIRECTION' }
  | {
      readonly type: 'CYCLE_SAVE_WORD';
      readonly wordId: string;
      readonly currentStage: MasteryStage;
    }
  | { readonly type: 'SET_PEEK'; readonly wordId: string; readonly open: boolean };

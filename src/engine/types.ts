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

export type SentenceActionKind = 'listen' | 'translate' | 'explain';

export type WeaveGrain = 'chunk' | 'sentence';

export type WeaveLevelId = 'auto' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export type WeaveAmountPresetId = 'light' | 'balanced' | 'strong' | 'immersion';

export type WeaveBandId = 'light' | 'balanced' | 'strong' | 'immersion';

export type WeaveDifficultyTier = 'intro' | 'mid' | 'advanced';

export interface WeaveLevelSpec {
  readonly id: WeaveLevelId;
  readonly label: string;
  readonly sublabel: string;
  readonly suggestedRatio: number;
  readonly tier: WeaveDifficultyTier;
  readonly glossHint: string;
}

export interface WeaveAmountPreset {
  readonly id: WeaveAmountPresetId;
  readonly label: string;
  readonly ratio: number;
  readonly blurb: string;
}

export interface WeaveGrainSpec {
  readonly id: WeaveGrain;
  readonly label: string;
  readonly blurb: string;
  readonly exampleIn: string;
  readonly exampleOut: string;
}

export interface WeavePassageVariant {
  readonly grain: WeaveGrain;
  readonly band: WeaveBandId;
  readonly tier: WeaveDifficultyTier;
  readonly actualPct: number;
  readonly sentences: ReadonlyArray<ReadonlyArray<WordToken>>;
}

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
  readonly sourceLabel: string;
  readonly reading?: string;
  readonly hanja?: string;
  readonly ipa?: string;
  readonly pronunciationNote?: string;
  readonly gloss: string;
  readonly sense: string;
  readonly note?: string;
  readonly example: string;
  readonly exampleBase: string;
  readonly related?: ReadonlyArray<string>;
  readonly fullEntry?: string;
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

export interface FocusVocabItem {
  readonly id: string;
  readonly tokenId: string;
  readonly term: string;
  readonly reading?: string;
  readonly hanja?: string;
  readonly gloss: string;
  readonly defaultSaved?: boolean;
}

export interface RecycledVocabItem {
  readonly term: string;
  readonly gloss: string;
  readonly contextSentence: string;
}

export interface LessonGrammarNote {
  readonly title: string;
  readonly example: string;
  readonly explanation: string;
}

export interface StudioPairFixture {
  readonly pairId: StudioPairId;
  readonly label: string;
  readonly nativeTitle: string;
  readonly baseLang: LangCode;
  readonly targetLang: LangCode;
  readonly baseName: string;
  readonly targetName: string;
  readonly targetDir: 'ltr' | 'rtl';
  readonly scaleBadge: string;
  readonly segmenter: SegmenterKind;
  readonly highlightNote: string;
  readonly sourceLesson: string;
  readonly wordCount: number;
  readonly targetPct: number;
  readonly coveragePct: number;
  readonly coverageSummary: string;
  readonly newToYou: ReadonlyArray<string>;
  readonly availableAids: ReadonlyArray<AidControlConfig>;
  readonly sentences: ReadonlyArray<SentenceUnit>;
  readonly paragraphs: ReadonlyArray<ReadonlyArray<string>>;
  readonly focusVocab: ReadonlyArray<FocusVocabItem>;
  readonly recycledVocab: ReadonlyArray<RecycledVocabItem>;
  readonly grammarNotes: ReadonlyArray<LessonGrammarNote>;
  readonly defaultWordId: string;
  readonly defaultSentenceId: string;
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

export type PopoverMode =
  | { readonly kind: 'closed' }
  | { readonly kind: 'word'; readonly wordId: string; readonly showFullEntry: boolean }
  | {
      readonly kind: 'sentence';
      readonly sentenceId: string;
      readonly action: 'translate' | 'explain';
    };

export interface StudioState {
  readonly pairId: StudioPairId;
  readonly readingMode: ReadingMode;
  readonly glossMode: GlossMode;
  readonly aidModes: Partial<Record<AidId, AidMode>>;
  readonly fontSizeStep: number;
  readonly popover: PopoverMode;
  readonly selectedSentenceId: string | null;
  readonly playerOpen: boolean;
  readonly activeSentenceId: string;
  readonly playbackRateIndex: number;
  readonly audioTargetOnly: boolean;
  readonly translationReversed: boolean;
  readonly savedWordIds: ReadonlyArray<string>;
  readonly peekedWordIds: ReadonlyArray<string>;
}

export type StudioAction =
  | { readonly type: 'SELECT_PAIR'; readonly pairId: StudioPairId }
  | { readonly type: 'SET_READING_MODE'; readonly mode: ReadingMode }
  | { readonly type: 'SET_GLOSS_MODE'; readonly mode: GlossMode }
  | { readonly type: 'SET_AID_MODE'; readonly aidId: AidId; readonly mode: AidMode }
  | { readonly type: 'STEP_FONT_SIZE'; readonly delta: -1 | 1 }
  | { readonly type: 'OPEN_WORD_POPOVER'; readonly wordId: string }
  | { readonly type: 'TOGGLE_FULL_ENTRY' }
  | { readonly type: 'SELECT_SENTENCE_BAR'; readonly sentenceId: string | null }
  | {
      readonly type: 'OPEN_SENTENCE_POPOVER';
      readonly sentenceId: string;
      readonly action: 'translate' | 'explain';
    }
  | { readonly type: 'CLOSE_POPOVER' }
  | { readonly type: 'SET_PLAYER_OPEN'; readonly open: boolean; readonly sentenceId?: string }
  | { readonly type: 'SET_ACTIVE_SENTENCE'; readonly sentenceId: string }
  | { readonly type: 'CYCLE_PLAYBACK_RATE' }
  | { readonly type: 'TOGGLE_AUDIO_TARGET_ONLY' }
  | { readonly type: 'SWAP_TRANSLATION_DIRECTION' }
  | { readonly type: 'TOGGLE_SAVE_WORD'; readonly wordId: string }
  | { readonly type: 'SET_PEEK'; readonly wordId: string; readonly open: boolean };

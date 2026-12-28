import type {
  AidMode,
  AidSpec,
  GlossMode,
  MasteryStage,
  ReadingMode,
  ResolvedAid,
} from './types';

export function resolveAid(
  aid: AidSpec | undefined,
  mode: AidMode | undefined,
  stage: MasteryStage | undefined,
  isPeeked = false,
): ResolvedAid {
  if (!aid || !mode || mode === 'off') {
    return { kind: 'none' };
  }

  switch (aid.kind) {
    case 'ruby':
      if (mode === 'all' || mode === 'on') {
        return {
          kind: 'ruby',
          id: aid.id,
          segments: aid.segments,
          hiddenUntilPeek: false,
        };
      }
      return {
        kind: 'ruby',
        id: aid.id,
        segments: aid.segments,
        hiddenUntilPeek: stage === 'mature' && !isPeeked,
      };

    case 'inline-tashkeel':
      if (mode === 'all' || mode === 'on') {
        return {
          kind: 'inline-tashkeel',
          id: 'tashkeel',
          full: aid.full,
          bare: aid.bare,
          showFull: true,
          peekFullOnHover: false,
        };
      }
      return {
        kind: 'inline-tashkeel',
        id: 'tashkeel',
        full: aid.full,
        bare: aid.bare,
        showFull: stage !== 'mature' || isPeeked,
        peekFullOnHover: stage === 'mature',
      };

    case 'phonetic-ipa':
      if (mode === 'on' || mode === 'all') {
        return {
          kind: 'phonetic-ipa',
          id: 'ipa',
          ipa: aid.ipa,
        };
      }
      return { kind: 'none' };
  }
}

export function resolveGlossVisible(
  gloss: string | undefined,
  glossMode: GlossMode,
  readingMode: ReadingMode,
  stage: MasteryStage | undefined,
  isPeeked = false,
): 'visible' | 'collapsed' | 'hidden' {
  if (!gloss || glossMode === 'off' || readingMode === 'target') {
    return 'hidden';
  }
  if (glossMode === 'all') {
    return 'visible';
  }
  return stage === 'mature' && !isPeeked ? 'collapsed' : 'visible';
}

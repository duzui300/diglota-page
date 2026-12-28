import type {
  MasteryStage,
  SentenceUnit,
  StudioPairFixture,
  WordToken,
} from './types';

export function getEffectiveStage(
  token: WordToken,
  savedWordStages: Readonly<Record<string, MasteryStage>>,
): MasteryStage | undefined {
  return savedWordStages[token.id] ?? token.stage;
}

export function findTokenById(
  fixture: StudioPairFixture,
  wordId: string | null | undefined,
): WordToken | undefined {
  if (!wordId) {
    return undefined;
  }
  for (const sentence of fixture.sentences) {
    for (const token of sentence.tokens) {
      if (token.id === wordId) {
        return token;
      }
    }
  }
  return undefined;
}

export function findSentenceById(
  fixture: StudioPairFixture,
  sentenceId: string | null | undefined,
): SentenceUnit | undefined {
  if (!sentenceId) {
    return undefined;
  }
  return fixture.sentences.find((sentence) => sentence.id === sentenceId);
}

export function findSentenceForWord(
  fixture: StudioPairFixture,
  wordId: string | null | undefined,
): SentenceUnit | undefined {
  if (!wordId) {
    return undefined;
  }
  return fixture.sentences.find((sentence) =>
    sentence.tokens.some((token) => token.id === wordId),
  );
}

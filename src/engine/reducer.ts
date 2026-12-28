import { STUDIO_FIXTURES } from '../data/studio-fixtures';
import { findSentenceForWord } from './selectors';
import type {
  AidId,
  AidMode,
  MasteryStage,
  StudioAction,
  StudioPairId,
  StudioState,
} from './types';

const NEXT_MASTERY_STAGE: Readonly<Record<MasteryStage, MasteryStage>> = {
  new: 'learning',
  learning: 'young',
  young: 'mature',
  mature: 'new',
  due: 'young',
};

function buildDefaultAidModes(
  pairId: StudioPairId,
): Partial<Record<AidId, AidMode>> {
  const fixture = STUDIO_FIXTURES[pairId];
  const modes: Partial<Record<AidId, AidMode>> = {};
  for (const aid of fixture.availableAids) {
    modes[aid.id] = aid.defaultMode;
  }
  return modes;
}

export function createInitialStudioState(
  pairId: StudioPairId = 'en-es',
): StudioState {
  const fixture = STUDIO_FIXTURES[pairId];
  return {
    pairId,
    readingMode: 'diglot',
    glossMode: 'adaptive',
    aidModes: buildDefaultAidModes(pairId),
    inspectLevel: 'word',
    activeWordId: fixture.defaultWordId,
    activeSentenceId: fixture.defaultSentenceId,
    sentenceAction: 'explain',
    audioTargetOnly: false,
    translationReversed: false,
    savedWordStages: {},
    peekedWordIds: [],
  };
}

export function studioReducer(
  state: StudioState,
  action: StudioAction,
): StudioState {
  switch (action.type) {
    case 'SELECT_PAIR': {
      const fixture = STUDIO_FIXTURES[action.pairId];
      return {
        ...state,
        pairId: action.pairId,
        aidModes: buildDefaultAidModes(action.pairId),
        activeWordId: fixture.defaultWordId,
        activeSentenceId: fixture.defaultSentenceId,
        peekedWordIds: [],
        translationReversed: false,
      };
    }

    case 'SET_READING_MODE':
      return {
        ...state,
        readingMode: action.mode,
      };

    case 'SET_GLOSS_MODE':
      return {
        ...state,
        glossMode: action.mode,
      };

    case 'SET_AID_MODE':
      return {
        ...state,
        aidModes: {
          ...state.aidModes,
          [action.aidId]: action.mode,
        },
      };

    case 'SELECT_WORD': {
      const fixture = STUDIO_FIXTURES[state.pairId];
      const owningSentence = findSentenceForWord(fixture, action.wordId);
      return {
        ...state,
        activeWordId: action.wordId,
        activeSentenceId: owningSentence ? owningSentence.id : state.activeSentenceId,
        inspectLevel: 'word',
      };
    }

    case 'SELECT_SENTENCE':
      return {
        ...state,
        activeSentenceId: action.sentenceId,
        inspectLevel: 'sentence',
        sentenceAction: action.action ?? state.sentenceAction,
      };

    case 'SET_INSPECT_LEVEL':
      return {
        ...state,
        inspectLevel: action.level,
      };

    case 'SET_SENTENCE_ACTION':
      return {
        ...state,
        sentenceAction: action.action,
      };

    case 'TOGGLE_AUDIO_TARGET_ONLY':
      return {
        ...state,
        audioTargetOnly: !state.audioTargetOnly,
      };

    case 'SWAP_TRANSLATION_DIRECTION':
      return {
        ...state,
        translationReversed: !state.translationReversed,
      };

    case 'CYCLE_SAVE_WORD': {
      const nextStage = NEXT_MASTERY_STAGE[action.currentStage];
      return {
        ...state,
        savedWordStages: {
          ...state.savedWordStages,
          [action.wordId]: nextStage,
        },
      };
    }

    case 'SET_PEEK': {
      const alreadyPeeked = state.peekedWordIds.includes(action.wordId);
      if (action.open) {
        if (alreadyPeeked) {
          return state;
        }
        return {
          ...state,
          peekedWordIds: [...state.peekedWordIds, action.wordId],
        };
      }
      if (!alreadyPeeked) {
        return state;
      }
      return {
        ...state,
        peekedWordIds: state.peekedWordIds.filter((id) => id !== action.wordId),
      };
    }
  }
}

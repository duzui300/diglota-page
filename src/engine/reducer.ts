import { STUDIO_FIXTURES } from '../data/studio-fixtures';
import { findSentenceForWord } from './selectors';
import type {
  AidId,
  AidMode,
  StudioAction,
  StudioPairId,
  StudioState,
} from './types';

export const PLAYBACK_RATE_STEPS = [0.6, 0.75, 0.9, 1.0, 1.2, 1.5] as const;

const MIN_FONT_SIZE_STEP = -2;
const MAX_FONT_SIZE_STEP = 3;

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

function buildDefaultSavedWordIds(pairId: StudioPairId): ReadonlyArray<string> {
  const fixture = STUDIO_FIXTURES[pairId];
  return fixture.focusVocab
    .filter((item) => item.defaultSaved)
    .map((item) => item.tokenId);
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
    fontSizeStep: 0,
    popover: { kind: 'closed' },
    selectedSentenceId: null,
    playerOpen: false,
    activeSentenceId: fixture.defaultSentenceId,
    playbackRateIndex: 3,
    audioTargetOnly: false,
    translationReversed: false,
    savedWordIds: buildDefaultSavedWordIds(pairId),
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
        popover: { kind: 'closed' },
        selectedSentenceId: null,
        playerOpen: false,
        activeSentenceId: fixture.defaultSentenceId,
        translationReversed: false,
        savedWordIds: buildDefaultSavedWordIds(action.pairId),
        peekedWordIds: [],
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

    case 'STEP_FONT_SIZE': {
      const nextStep = Math.max(
        MIN_FONT_SIZE_STEP,
        Math.min(MAX_FONT_SIZE_STEP, state.fontSizeStep + action.delta),
      );
      if (nextStep === state.fontSizeStep) {
        return state;
      }
      return {
        ...state,
        fontSizeStep: nextStep,
      };
    }

    case 'OPEN_WORD_POPOVER': {
      const fixture = STUDIO_FIXTURES[state.pairId];
      const owningSentence = findSentenceForWord(fixture, action.wordId);
      return {
        ...state,
        popover: { kind: 'word', wordId: action.wordId, showFullEntry: false },
        selectedSentenceId: null,
        activeSentenceId: owningSentence ? owningSentence.id : state.activeSentenceId,
      };
    }

    case 'TOGGLE_FULL_ENTRY': {
      if (state.popover.kind !== 'word') {
        return state;
      }
      return {
        ...state,
        popover: {
          ...state.popover,
          showFullEntry: !state.popover.showFullEntry,
        },
      };
    }

    case 'SELECT_SENTENCE_BAR':
      return {
        ...state,
        selectedSentenceId: action.sentenceId,
        activeSentenceId: action.sentenceId ?? state.activeSentenceId,
        popover: action.sentenceId ? { kind: 'closed' } : state.popover,
      };

    case 'OPEN_SENTENCE_POPOVER':
      return {
        ...state,
        popover: {
          kind: 'sentence',
          sentenceId: action.sentenceId,
          action: action.action,
        },
        selectedSentenceId: null,
        activeSentenceId: action.sentenceId,
      };

    case 'CLOSE_POPOVER':
      if (state.popover.kind === 'closed') {
        return state;
      }
      return {
        ...state,
        popover: { kind: 'closed' },
      };

    case 'SET_PLAYER_OPEN':
      return {
        ...state,
        playerOpen: action.open,
        activeSentenceId: action.sentenceId ?? state.activeSentenceId,
      };

    case 'SET_ACTIVE_SENTENCE':
      return {
        ...state,
        activeSentenceId: action.sentenceId,
      };

    case 'CYCLE_PLAYBACK_RATE':
      return {
        ...state,
        playbackRateIndex: (state.playbackRateIndex + 1) % PLAYBACK_RATE_STEPS.length,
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

    case 'TOGGLE_SAVE_WORD': {
      const exists = state.savedWordIds.includes(action.wordId);
      return {
        ...state,
        savedWordIds: exists
          ? state.savedWordIds.filter((id) => id !== action.wordId)
          : [...state.savedWordIds, action.wordId],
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

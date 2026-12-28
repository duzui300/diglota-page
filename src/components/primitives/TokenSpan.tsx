import { Fragment, useState } from 'react';
import { resolveAid, resolveGlossVisible } from '../../engine/aid-resolver';
import type {
  AidId,
  AidMode,
  GlossMode,
  MasteryStage,
  ReadingMode,
  ResolvedAid,
  WordToken,
} from '../../engine/types';

export interface TokenSpanProps {
  readonly token: WordToken;
  readonly readingMode: ReadingMode;
  readonly glossMode: GlossMode;
  readonly aidModes: Partial<Record<AidId, AidMode>>;
  readonly effectiveStage?: MasteryStage;
  readonly isSelected: boolean;
  readonly isPeeked: boolean;
  readonly onSelectWord?: (wordId: string, anchorEl: HTMLElement) => void;
  readonly onPeekChange?: (wordId: string, open: boolean) => void;
}

function renderAidSurface(
  token: WordToken,
  resolvedAid: ResolvedAid,
  isPeeked: boolean,
) {
  if (resolvedAid.kind === 'ruby') {
    const rubyClass = [
      'dg-ruby',
      `aid-${resolvedAid.id}`,
      resolvedAid.hiddenUntilPeek ? 'is-adaptive-hidden' : '',
      isPeeked ? 'is-peeked' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <ruby className={rubyClass}>
        {resolvedAid.segments.map((segment, index) =>
          segment.rt ? (
            <Fragment key={`${token.id}-seg-${index}`}>
              {segment.base}
              <rp>(</rp>
              <rt>{segment.rt}</rt>
              <rp>)</rp>
            </Fragment>
          ) : (
            <Fragment key={`${token.id}-seg-${index}`}>{segment.base}</Fragment>
          ),
        )}
      </ruby>
    );
  }

  if (resolvedAid.kind === 'inline-tashkeel') {
    const wrapClass = [
      'aid-inline-wrap',
      resolvedAid.showFull ? '' : 'is-bare',
      resolvedAid.peekFullOnHover ? 'is-peekable' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <span className={wrapClass}>
        <span className="aid-inline-full">{resolvedAid.full}</span>
        <span className="aid-inline-bare">{resolvedAid.bare}</span>
      </span>
    );
  }

  if (token.aid?.kind === 'inline-tashkeel') {
    return token.aid.bare;
  }

  return token.text;
}

export function TokenSpan({
  token,
  readingMode,
  glossMode,
  aidModes,
  effectiveStage,
  isSelected,
  isPeeked,
  onSelectWord,
  onPeekChange,
}: TokenSpanProps) {
  const [glossHover, setGlossHover] = useState(false);

  if (token.role === 'punct') {
    return (
      <>
        {token.spaceBefore ? ' ' : null}
        <span className="dg-tok-punct">{token.text}</span>
        {token.spaceAfter ? ' ' : null}
      </>
    );
  }

  const stage = effectiveStage ?? token.stage;
  const aidMode = token.aid ? aidModes[token.aid.id] : undefined;
  const resolvedAid = resolveAid(token.aid, aidMode, stage, isPeeked);

  if (token.role === 'base') {
    if (readingMode === 'target') {
      return null;
    }

    const baseSurface = renderAidSurface(token, resolvedAid, isPeeked);

    return (
      <>
        {token.spaceBefore ? ' ' : null}
        <span
          className="dg-tok-base"
          lang={token.lang}
          onMouseEnter={
            resolvedAid.kind === 'ruby' && resolvedAid.hiddenUntilPeek
              ? () => onPeekChange?.(token.id, true)
              : undefined
          }
          onMouseLeave={
            resolvedAid.kind === 'ruby' && resolvedAid.hiddenUntilPeek
              ? () => onPeekChange?.(token.id, false)
              : undefined
          }
        >
          <bdi className="dg-tok-bdi" lang={token.lang} dir="auto">
            {baseSurface}
          </bdi>
        </span>
        {token.spaceAfter ? ' ' : null}
      </>
    );
  }

  const glossState = resolveGlossVisible(
    token.gloss,
    glossMode,
    readingMode,
    stage,
    isPeeked,
  );

  const targetClass = [
    'dg-tok-target',
    stage ? `stage-${stage}` : '',
    isSelected ? 'is-selected' : '',
    isPeeked ? 'is-peeked' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const isInlineTashkeel =
    resolvedAid.kind === 'inline-tashkeel' ||
    token.aid?.kind === 'inline-tashkeel';

  const showCollapsedGlossText = glossHover;

  return (
    <>
      {token.spaceBefore ? ' ' : null}
      <button
        type="button"
        className={targetClass}
        data-word-id={token.id}
        aria-pressed={isSelected}
        onClick={(event) => onSelectWord?.(token.id, event.currentTarget)}
      >
        <bdi
          className="dg-tok-bdi"
          lang={token.lang}
          dir={isInlineTashkeel ? 'rtl' : 'auto'}
        >
          {renderAidSurface(token, resolvedAid, isPeeked)}
        </bdi>
        {resolvedAid.kind === 'phonetic-ipa' ? (
          <span className="ipa-cue" dir="ltr">
            {resolvedAid.ipa}
          </span>
        ) : null}
      </button>
      {glossState === 'visible' && token.gloss ? (
        <span className="dg-gloss" dir="ltr">
          ({token.gloss})
        </span>
      ) : null}
      {glossState === 'collapsed' && token.gloss ? (
        <button
          type="button"
          className={`dg-gloss-trigger${showCollapsedGlossText ? ' is-peeked' : ''}`}
          dir="ltr"
          aria-label={`Reveal gloss for ${token.text}: ${token.gloss}`}
          aria-expanded={showCollapsedGlossText}
          onClick={() => onPeekChange?.(token.id, !isPeeked)}
          onMouseEnter={() => setGlossHover(true)}
          onMouseLeave={() => setGlossHover(false)}
          onFocus={() => setGlossHover(true)}
          onBlur={() => setGlossHover(false)}
        >
          {showCollapsedGlossText ? `(${token.gloss})` : '·'}
        </button>
      ) : null}
      {token.spaceAfter ? ' ' : null}
    </>
  );
}

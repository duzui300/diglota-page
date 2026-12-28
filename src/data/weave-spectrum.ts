import type {
  MasteryStage,
  WeaveAmountPreset,
  WeaveBandId,
  WeaveDifficultyTier,
  WeaveGrain,
  WeaveGrainSpec,
  WeaveLevelId,
  WeaveLevelSpec,
  WeavePassageVariant,
  WordLookupEntry,
  WordToken,
} from '../engine/types';

export const WEAVE_MIN_RATIO = 15;
export const WEAVE_MAX_RATIO = 75;

export const WEAVE_LEVELS: ReadonlyArray<WeaveLevelSpec> = [
  {
    id: 'auto',
    label: 'Auto',
    sublabel: 'Let the app estimate',
    suggestedRatio: 38,
    tier: 'mid',
    glossHint: 'about a third of them',
  },
  {
    id: 'A1',
    label: 'A1',
    sublabel: 'Beginner',
    suggestedRatio: 22,
    tier: 'intro',
    glossHint: 'almost every Spanish phrase',
  },
  {
    id: 'A2',
    label: 'A2',
    sublabel: 'Elementary',
    suggestedRatio: 30,
    tier: 'intro',
    glossHint: 'most Spanish phrases',
  },
  {
    id: 'B1',
    label: 'B1',
    sublabel: 'Intermediate',
    suggestedRatio: 40,
    tier: 'mid',
    glossHint: 'about a third of them',
  },
  {
    id: 'B2',
    label: 'B2',
    sublabel: 'Upper intermediate',
    suggestedRatio: 50,
    tier: 'mid',
    glossHint: 'only where the meaning is not obvious',
  },
  {
    id: 'C1',
    label: 'C1',
    sublabel: 'Advanced',
    suggestedRatio: 60,
    tier: 'advanced',
    glossHint: 'rarely, and only for true idioms',
  },
  {
    id: 'C2',
    label: 'C2',
    sublabel: 'Mastery',
    suggestedRatio: 68,
    tier: 'advanced',
    glossHint: 'almost never, only for obscure or culturally opaque idioms',
  },
];

export const WEAVE_AMOUNT_PRESETS: ReadonlyArray<WeaveAmountPreset> = [
  {
    id: 'light',
    label: 'Light',
    ratio: 22,
    blurb: 'short Spanish phrases inside comfortable English',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    ratio: 38,
    blurb: 'a real weave: the two languages trade off',
  },
  {
    id: 'strong',
    label: 'Strong',
    ratio: 52,
    blurb: 'Spanish carries whole clauses; English scaffolds',
  },
  {
    id: 'immersion',
    label: 'Immersion',
    ratio: 68,
    blurb: 'Spanish-dominant; English for the hard parts only',
  },
];

export const WEAVE_GRAINS: ReadonlyArray<WeaveGrainSpec> = [
  {
    id: 'chunk',
    label: 'Mixed, as it reads best',
    blurb:
      'The weaver picks the unit per sentence: a phrase, a clause, a whole sentence, and both languages may share one sentence. Denser practice per line, and the form that adapts most to the article.',
    exampleIn:
      'Painters feared the camera would replace them, but it forced them to evolve.',
    exampleOut:
      'Los pintores temían que la cámara los reemplazara (*would replace them*), but it forced them to evolve.',
  },
  {
    id: 'sentence',
    label: 'Whole sentences only',
    blurb:
      'Some sentences are entirely Spanish and the rest entirely English, so each one is read with one language in your head rather than switching mid-clause.',
    exampleIn:
      'The camera did not kill painting. It forced it to evolve. Something similar is happening now.',
    exampleOut:
      'La cámara no mató la pintura. It forced it to evolve. Algo parecido está pasando ahora.',
  },
];

const LEVEL_GRAMMAR_SUMMARY: Readonly<Record<Exclude<WeaveLevelId, 'auto'>, string>> = {
  A1: 'simple present-tense sentences and core connectors',
  A2: 'everyday past, present, and near-future tenses with common clause connectors',
  B1: 'most everyday tenses, natural clause connectives, and standard subordinate clauses used in essays and journalism',
  B2: 'complex subordination, passive and impersonal constructions, and longer multi-clause sentences',
  C1: 'full grammatical range, including literary or formal register and deliberate variation in sentence length and rhythm',
  C2: 'full native-like grammatical mastery, subtle register shifts, and nuanced literary or rhetorical constructions',
};

export function ratioToBand(ratio: number): WeaveBandId {
  if (ratio <= 29) {
    return 'light';
  }
  if (ratio <= 45) {
    return 'balanced';
  }
  if (ratio <= 59) {
    return 'strong';
  }
  return 'immersion';
}

export function describeWeave(
  grain: WeaveGrain,
  ratio: number,
  level: WeaveLevelId,
): string {
  const clamped = Math.max(WEAVE_MIN_RATIO, Math.min(WEAVE_MAX_RATIO, ratio));
  const percent = Math.round(clamped);

  let feel: string;
  if (grain === 'chunk') {
    if (clamped <= 26) {
      feel = 'Easy going: the Spanish arrives in short, frequent bursts.';
    } else if (clamped <= 44) {
      feel = 'A genuine weave: roughly every other sentence turns over.';
    } else if (clamped <= 58) {
      feel = 'Demanding: Spanish holds the argument and English fills the gaps.';
    } else {
      feel = 'Immersion: you will be reading Spanish, with English for the hard parts.';
    }
  } else {
    if (clamped <= 26) {
      feel = 'Easy going: a Spanish sentence every few lines, the rest untouched.';
    } else if (clamped <= 44) {
      feel = 'A genuine weave: you alternate between whole Spanish and English sentences.';
    } else if (clamped <= 58) {
      feel = 'Demanding: most sentences are Spanish, and the English ones are the break.';
    } else {
      feel = 'Immersion: nearly every sentence is Spanish.';
    }
  }

  const levelSpec = WEAVE_LEVELS.find((item) => item.id === level) ?? WEAVE_LEVELS[0];
  const kind =
    levelSpec.id === 'auto'
      ? 'The app will judge the level from the article itself.'
      : `${levelSpec.sublabel}: ${LEVEL_GRAMMAR_SUMMARY[levelSpec.id]}.`;

  return `${feel} About ${percent}% Spanish. ${kind}`;
}

interface LexEntry {
  readonly ipa: string;
  readonly lookup: WordLookupEntry;
}

const LEX = {
  barrio: {
    ipa: '/el ˈba.rjo/',
    lookup: {
      lemma: 'barrio',
      pos: 'noun (m.)',
      sourceLabel: 'from this lesson',
      ipa: '/ˈba.rjo/',
      gloss: 'neighborhood',
      sense: 'A local residential quarter with its own corner shops and morning rhythm.',
      note: 'Masculine noun; takes el barrio.',
      example: 'El barrio despierta temprano cada sábado.',
      exampleBase: 'The neighborhood wakes up early every Saturday.',
      related: ['vecino', 'plaza'],
      fullEntry: 'barrio (m.) names both a city district and the tight-knit social circle of neighbors who greet one another daily.',
    },
  },
  calle: {
    ipa: '/en la ˈka.ʝe/',
    lookup: {
      lemma: 'calle',
      pos: 'noun (f.)',
      sourceLabel: 'from your deck',
      ipa: '/ˈka.ʝe/',
      gloss: 'street',
      sense: 'A neighborhood street or lane; pairs with en where English uses on.',
      note: 'Feminine noun ending in -e (la calle, las calles).',
      example: 'Hay buena sombra en la calle antes de las nueve.',
      exampleBase: 'There is good shade on the street before nine.',
      related: ['esquina', 'callejón'],
      fullEntry: 'Everyday Spanish uses en la calle for "on the street" or "outdoors"; avoid literal sobre la calle.',
    },
  },
  sonrisa: {
    ipa: '/ˈu.na sonˈri.sa/',
    lookup: {
      lemma: 'sonrisa',
      pos: 'noun (f.)',
      sourceLabel: 'from this lesson',
      ipa: '/sonˈri.sa/',
      gloss: 'smile',
      sense: 'A warm expression of greeting between neighbors.',
      note: 'Derived from sonreír (to smile).',
      example: 'Sofía saluda a Mateo con una sonrisa.',
      exampleBase: 'Sofia greets Mateo with a smile.',
      related: ['sonreír', 'saludo'],
      fullEntry: 'Pairs naturally with con una sonrisa ("with a smile") and the verb esbozar or dedicar in literary prose.',
    },
  },
  naranjas: {
    ipa: '/naˈɾaŋ.xas ˈdul.θes/',
    lookup: {
      lemma: 'naranja',
      pos: 'noun (f. pl.)',
      sourceLabel: 'from this lesson',
      ipa: '/naˈɾaŋ.xas/',
      gloss: 'sweet oranges',
      sense: 'Ripe citrus fruit piled into wooden market crates.',
      note: 'Adjective dulces follows the noun and takes plural -s.',
      example: 'Estas naranjas dulces llegan de Valencia.',
      exampleBase: 'These sweet oranges arrive from Valencia.',
      related: ['fruta', 'limón'],
      fullEntry: 'Spanish places descriptive adjectives like dulces after the noun unless emphasizing an inherent poetic quality.',
    },
  },
  cafe: {
    ipa: '/kaˈfe kaˈljen.te/',
    lookup: {
      lemma: 'café',
      pos: 'noun (m.)',
      sourceLabel: 'from your deck',
      ipa: '/kaˈfe/',
      gloss: 'hot coffee',
      sense: 'Freshly brewed coffee poured into small paper or porcelain cups.',
      note: 'Caliente is invariant for gender (café caliente, leche caliente).',
      example: 'Tomás sirve café caliente desde un termo.',
      exampleBase: 'Tomas pours hot coffee from a thermos.',
      related: ['taza', 'termo'],
      fullEntry: 'Refers to both the beverage and a neighborhood coffeehouse; café solo means espresso, café negro black coffee.',
    },
  },
  plaza: {
    ipa: '/la ˈpla.θa/',
    lookup: {
      lemma: 'plaza',
      pos: 'noun (f.)',
      sourceLabel: 'from your deck',
      ipa: '/ˈpla.θa/',
      gloss: 'the square',
      sense: 'An open public square where the weekend market sets up.',
      note: 'Feminine noun; common in en la plaza and plaza mayor.',
      example: 'La plaza todavía está tranquila antes de las nueve.',
      exampleBase: 'The square is still quiet before nine.',
      related: ['mercado', 'sombra'],
      fullEntry: 'Central meeting point of a Spanish-speaking neighborhood; also denotes a stall space or market square.',
    },
  },
  temprano: {
    ipa: '/temˈpɾa.no/',
    lookup: {
      lemma: 'temprano',
      pos: 'adverb',
      sourceLabel: 'from your deck',
      ipa: '/temˈpɾa.no/',
      gloss: 'early',
      sense: 'Before the usual rush hour or opening crowd.',
      note: 'Invariant as an adverb; pairs with llegar, abrir, and despertar.',
      example: 'El mercado abre temprano los sábados.',
      exampleBase: 'The market opens early on Saturdays.',
      related: ['mañana', 'tarde'],
      fullEntry: 'Functions as both adverb (llega temprano) and adjective (hora temprana).',
    },
  },
  despierta: {
    ipa: '/desˈpjeɾ.ta/',
    lookup: {
      lemma: 'despertar',
      pos: 'verb (3sg pres.)',
      sourceLabel: 'from this lesson',
      ipa: '/desˈpjeɾ.ta/',
      gloss: 'wakes up',
      sense: 'Stirs to life at daybreak; often used for a street or neighborhood.',
      note: 'Stem-changing e -> ie in stressed present forms (despierta -> despertar).',
      example: 'El barrio despierta antes del primer autobús.',
      exampleBase: 'The neighborhood wakes up before the first bus.',
      related: ['amanecer', 'madrugar'],
      fullEntry: 'Used intransitively or reflexively (despertarse); literary prose frequently personifies a street or city as its subject.',
    },
  },
  sabado: {
    ipa: '/el ˈsa.βa.ðo poɾ la maˈɲa.na/',
    lookup: {
      lemma: 'sábado · mañana',
      pos: 'time phrase',
      sourceLabel: 'from this lesson',
      ipa: '/ˈsa.βa.ðo/',
      gloss: 'Saturday morning',
      sense: 'Idiomatic framing for a specific day plus part of day.',
      note: 'Days of the week take el; "in the morning" uses por la mañana.',
      example: 'El sábado por la mañana nadie corre.',
      exampleBase: 'On Saturday morning nobody rushes.',
      related: ['domingo', 'temprano'],
      fullEntry: 'Spanish omits any equivalent of English "on" before days of the week, using el sábado (singular) or los sábados (habitual).',
    },
  },
  detiene: {
    ipa: '/se ðeˈtje.ne/',
    lookup: {
      lemma: 'detenerse',
      pos: 'verb (refl. 3sg)',
      sourceLabel: 'from this lesson',
      ipa: '/de.teˈneɾ.se/',
      gloss: 'stops',
      sense: 'Pauses mid-walk to linger at a stall or greet a neighbor.',
      note: 'Reflexive se + irregular stem tener (e -> ie).',
      example: 'Sofía se detiene en el puesto de fruta.',
      exampleBase: 'Sofia stops at the fruit stall.',
      related: ['parar', 'quedar'],
      fullEntry: 'More deliberate and unhurried than parar; conjugates exactly like tener (detengo, detienes, detiene).',
    },
  },
  puesto: {
    ipa: '/en el ˈpwes.to/',
    lookup: {
      lemma: 'puesto',
      pos: 'noun (m.)',
      sourceLabel: 'from this lesson',
      ipa: '/ˈpwes.to/',
      gloss: 'at the stall',
      sense: 'An open-air wooden stand or vendor booth at a street market.',
      note: 'Nominalized participle of poner; masculine noun.',
      example: 'En el puesto de al lado sirven café recién hecho.',
      exampleBase: 'At the next stall they pour freshly brewed coffee.',
      related: ['caja', 'toldo'],
      fullEntry: 'Means a market stand, workplace post, or assigned spot; en el puesto de al lado = "at the neighboring stall".',
    },
  },
  escoger: {
    ipa: '/ˈpa.ɾa es.koˈxeɾ/',
    lookup: {
      lemma: 'escoger',
      pos: 'verb (inf.)',
      sourceLabel: 'from this lesson',
      ipa: '/es.koˈxeɾ/',
      gloss: 'to pick out',
      sense: 'To select carefully by hand from several choices.',
      note: 'Purpose clauses take para + infinitive; g -> j before o/a (escojo).',
      example: 'Se acerca para escoger tomates maduros.',
      exampleBase: 'She steps over to pick out ripe tomatoes.',
      related: ['elegir', 'pesar'],
      fullEntry: 'Everyday verb for choosing produce or objects carefully; interchangeable with elegir in most contexts.',
    },
  },
  cajas: {
    ipa: '/las ˈka.xas de maˈðe.ɾa/',
    lookup: {
      lemma: 'caja',
      pos: 'noun (f. pl.)',
      sourceLabel: 'from this lesson',
      ipa: '/ˈka.xa/',
      gloss: 'wooden crates',
      sense: 'Slatted crates used to haul and display market fruit.',
      note: 'Material phrases use de + bare noun without an article (de madera).',
      example: 'Mateo limpia las cajas de madera con un paño.',
      exampleBase: 'Mateo wipes the wooden crates with a cloth.',
      related: ['madera', 'puesto'],
      fullEntry: 'Also means cash register or box; de madera exemplifies Spanish material modifiers.',
    },
  },
  perejil: {
    ipa: '/pe.ɾeˈxil ˈfɾes.ko/',
    lookup: {
      lemma: 'perejil',
      pos: 'noun (m.)',
      sourceLabel: 'from this lesson',
      ipa: '/pe.ɾeˈxil/',
      gloss: 'fresh parsley',
      sense: 'A small sprig of parsley traditionally tucked into a market bag for free.',
      note: 'Final -l carries natural stress without a written accent.',
      example: 'Añade un manojo de perejil fresco sin cobrarle.',
      exampleBase: 'He adds a bunch of fresh parsley without charging her.',
      related: ['manojo', 'regalar'],
      fullEntry: 'In traditional Spanish markets, gifting a sprig of perejil is a classic sign of neighborhood hospitality.',
    },
  },
  sirve: {
    ipa: '/ˈsiɾ.βe/',
    lookup: {
      lemma: 'servir',
      pos: 'verb (3sg pres.)',
      sourceLabel: 'from this lesson',
      ipa: '/seɾˈβiɾ/',
      gloss: 'pours / serves',
      sense: 'Pours coffee or serves food across a counter.',
      note: 'Stem-changing e -> i in present indicative (sirvo, sirves, sirve).',
      example: 'Tomás sirve café negro en vasos pequeños.',
      exampleBase: 'Tomas pours black coffee into small cups.',
      related: ['verter', 'atender'],
      fullEntry: 'Used for pouring drinks, serving dishes, and also "to be useful for" (sirve para).',
    },
  },
  antesGente: {
    ipa: '/ˈan.tes de ke ˈʝe.ɣe la ˈxen.te/',
    lookup: {
      lemma: 'antes de que',
      pos: 'subordinating conj.',
      sourceLabel: 'from this lesson',
      ipa: '/ˈan.tes de ke/',
      gloss: 'before the crowd arrives',
      sense: 'Marks an action completed ahead of an upcoming event.',
      note: 'Antes de que always triggers the present subjunctive (llegue).',
      example: 'Conversan tranquilos antes de que llegue la gente.',
      exampleBase: 'They chat unhurriedly before the crowd arrives.',
      related: ['llegar', 'multitud'],
      fullEntry: 'One of the handful of Spanish conjunctions (antes de que, sin que, para que) that unconditionally require the subjunctive mood.',
    },
  },
  mientras: {
    ipa: '/ˈmjen.tɾas/',
    lookup: {
      lemma: 'mientras',
      pos: 'conjunction',
      sourceLabel: 'from your deck',
      ipa: '/ˈmjen.tɾas/',
      gloss: 'while',
      sense: 'Links two simultaneous scenes unfolding side by side.',
      note: 'Takes the indicative for ongoing factual scenes.',
      example: 'Mientras el barrio despierta, Mateo ordena la fruta.',
      exampleBase: 'While the neighborhood wakes up, Mateo arranges the fruit.',
      related: ['durante', 'entretanto'],
      fullEntry: 'Contrast mientras + indicative (simultaneous action) with mientras + subjunctive (as long as / future condition).',
    },
  },
  alba: {
    ipa: '/al des.punˈtaɾ el ˈal.βa/',
    lookup: {
      lemma: 'despuntar el alba',
      pos: 'idiomatic phrase',
      sourceLabel: 'from this lesson',
      ipa: '/des.punˈtaɾ el ˈal.βa/',
      gloss: 'at the break of dawn',
      sense: 'Literary idiom for the exact moment first light edges over the rooftops.',
      note: 'Al + infinitive means "upon / at the moment of"; el alba is feminine despite el.',
      example: 'Al despuntar el alba, los carros ya cruzan la plaza.',
      exampleBase: 'At the break of dawn, the carts already cross the square.',
      related: ['amanecer', 'madrugada'],
      fullEntry: 'Alba is a feminine noun starting with stressed a-, so it takes el in the singular (el alba) to avoid vowel clash while keeping feminine adjectives (el alba clara).',
    },
  },
  cobraVida: {
    ipa: '/ˈko.βɾa ˈβi.ða/',
    lookup: {
      lemma: 'cobrar vida',
      pos: 'verbal idiom',
      sourceLabel: 'from this lesson',
      ipa: '/koˈβɾaɾ ˈβi.ða/',
      gloss: 'comes alive',
      sense: 'Shifts from stillness into lively motion and sound.',
      note: 'Collocation using cobrar ("to acquire / take on") + bare noun vida.',
      example: 'El mercado cobra vida en cuanto suben los toldos.',
      exampleBase: 'The market comes alive as soon as the awnings go up.',
      related: ['animarse', 'despertar'],
      fullEntry: 'Cobrar forms several high-register collocations: cobrar vida (come alive), cobrar sentido (make sense), cobrar impulso (gather momentum).',
    },
  },
  empedrado: {
    ipa: '/ka.ʝeˈxon em.peˈðɾa.ðo/',
    lookup: {
      lemma: 'empedrado',
      pos: 'noun phrase',
      sourceLabel: 'from this lesson',
      ipa: '/em.peˈðɾa.ðo/',
      gloss: 'cobblestone lane',
      sense: 'A narrow old-quarter street paved with worn stone blocks.',
      note: 'Derived from piedra (stone) via en- + piedra + -ado.',
      example: 'El sonido de las cajas resuena sobre el callejón empedrado.',
      exampleBase: 'The sound of the crates echoes across the cobblestone lane.',
      related: ['piedra', 'callejón'],
      fullEntry: 'Participial adjective from empedrar ("to pave with stone"); also used as a noun (el empedrado, "the cobblestones").',
    },
  },
  mediaVoz: {
    ipa: '/a ˈme.ðja ˈβoθ/',
    lookup: {
      lemma: 'a media voz',
      pos: 'adverbial idiom',
      sourceLabel: 'from this lesson',
      ipa: '/a ˈme.ðja ˈβoθ/',
      gloss: 'in an undertone',
      sense: 'Speaking softly so the quiet morning air is not broken.',
      note: 'Fixed prepositional phrase: a + media + voz (no article).',
      example: 'Los vecinos conversan a media voz frente al puesto.',
      exampleBase: 'The neighbors converse in an undertone in front of the stall.',
      related: ['en voz baja', 'susurrar'],
      fullEntry: 'More evocative than en voz baja; suggests quiet intimacy or respect for early-morning stillness.',
    },
  },
  sinEscatimar: {
    ipa: '/sin es.ka.tiˈmaɾ/',
    lookup: {
      lemma: 'sin escatimar',
      pos: 'idiomatic phrase',
      sourceLabel: 'from this lesson',
      ipa: '/es.ka.tiˈmaɾ/',
      gloss: 'without stinting',
      sense: 'Generously, holding nothing back in quantity or warmth.',
      note: 'Sin + infinitive expresses "without -ing" with no conjugation.',
      example: 'Mateo añade fruta de sobra sin escatimar.',
      exampleBase: 'Mateo adds extra fruit without stinting.',
      related: ['escatimar esfuerzos', 'generoso'],
      fullEntry: 'Escatimar means "to skimp on" or "begrudge"; negated with sin or no it expresses open-handed generosity.',
    },
  },
  buenaGana: {
    ipa: '/de ˈβwe.na ˈɣa.na/',
    lookup: {
      lemma: 'de buena gana',
      pos: 'adverbial idiom',
      sourceLabel: 'from this lesson',
      ipa: '/de ˈβwe.na ˈɣa.na/',
      gloss: 'gladly / willingly',
      sense: 'Done cheerfully, with genuine pleasure rather than obligation.',
      note: 'Antonym: de mala gana ("reluctantly").',
      example: 'Reparte el género de buena gana antes de las ocho.',
      exampleBase: 'He sets out the produce gladly before eight.',
      related: ['con gusto', 'de mala gana'],
      fullEntry: 'Gana ("desire/appetite") appears in everyday idioms like tener ganas de and de buena gana.',
    },
  },
  bullicio: {
    ipa: '/ˈan.tes del βuˈʝi.θjo/',
    lookup: {
      lemma: 'bullicio',
      pos: 'noun (m.)',
      sourceLabel: 'from this lesson',
      ipa: '/buˈʝi.θjo/',
      gloss: 'before the bustle',
      sense: 'The lively hum, chatter, and foot traffic of a crowded market.',
      note: 'De + el contracts mandatorily to del (antes del bullicio).',
      example: 'Disfrutan del café antes del bullicio de la plaza.',
      exampleBase: 'They enjoy coffee before the bustle of the square.',
      related: ['ajetreo', 'murmullo'],
      fullEntry: 'Related to bullir ("to boil / teem"); captures energetic crowd noise without necessarily sounding harsh.',
    },
  },
  genero: {
    ipa: '/reˈpaɾ.te el ˈxe.ne.ɾo/',
    lookup: {
      lemma: 'género',
      pos: 'noun (m.)',
      sourceLabel: 'from this lesson',
      ipa: '/ˈxe.ne.ɾo/',
      gloss: 'lays out the produce',
      sense: 'In market speech, género means the merchant’s stock or fresh merchandise.',
      note: 'False friend alert: here género means "goods/produce", not "genre".',
      example: 'Mateo reparte el género recién traído del campo.',
      exampleBase: 'Mateo lays out the produce freshly brought from the countryside.',
      related: ['mercancía', 'fruta'],
      fullEntry: 'In Spanish retail and markets, buen género is high praise for top-quality produce or fabric.',
    },
  },
} as const satisfies Record<string, LexEntry>;

type LexKey = keyof typeof LEX;

function en(id: string, text: string, spaceAfter = true): WordToken {
  return { id, text, lang: 'en', role: 'base', spaceAfter };
}

function p(id: string, text: string, lang: 'en' | 'es', spaceAfter = true): WordToken {
  return { id, text, lang, role: 'punct', spaceAfter };
}

function es(
  id: string,
  text: string,
  lexKey: LexKey,
  stage: MasteryStage,
  gloss?: string,
  spaceAfter = true,
): WordToken {
  const entry = LEX[lexKey];
  return {
    id,
    text,
    lang: 'es',
    role: 'target',
    gloss: gloss ?? entry.lookup.gloss,
    stage,
    aid: {
      kind: 'phonetic-ipa',
      id: 'ipa',
      label: 'IPA',
      ipa: entry.ipa,
    },
    lookup: entry.lookup,
    spaceAfter,
  };
}

function buildChunkIntro(band: WeaveBandId): WeavePassageVariant {
  if (band === 'light') {
    return {
      grain: 'chunk',
      band,
      tier: 'intro',
      actualPct: 22,
      sentences: [
        [
          en('ci-l-1a', 'Saturday morning arrives early while'),
          es('ci-l-1b', 'el barrio', 'barrio', 'learning', 'the neighborhood'),
          en('ci-l-1c', 'wakes up on'),
          es('ci-l-1d', 'la calle', 'calle', 'young', 'the street', false),
          p('ci-l-1p', '.', 'en', false),
        ],
        [
          en('ci-l-2a', 'Sofia stops at Mateo’s wooden stand with'),
          es('ci-l-2b', 'una sonrisa', 'sonrisa', 'new', 'a smile'),
          en('ci-l-2c', 'to pick out'),
          es('ci-l-2d', 'naranjas dulces', 'naranjas', 'new', 'sweet oranges', false),
          p('ci-l-2p', '.', 'en', false),
        ],
        [
          en('ci-l-3a', 'At the next stall, Tomas pours'),
          es('ci-l-3b', 'café caliente', 'cafe', 'learning', 'hot coffee'),
          en('ci-l-3c', 'before the crowd fills the square.'),
        ],
      ],
    };
  }

  if (band === 'balanced') {
    return {
      grain: 'chunk',
      band,
      tier: 'intro',
      actualPct: 38,
      sentences: [
        [
          en('ci-b-1a', 'Saturday morning arrives'),
          es('ci-b-1b', 'temprano', 'temprano', 'young', 'early', false),
          p('ci-b-1c', ',', 'en'),
          en('ci-b-1d', 'while'),
          es('ci-b-1e', 'el barrio', 'barrio', 'learning', 'the neighborhood'),
          es('ci-b-1f', 'despierta', 'despierta', 'new', 'wakes up'),
          es('ci-b-1g', 'en la calle', 'calle', 'young', 'on the street', false),
          p('ci-b-1p', '.', 'en', false),
        ],
        [
          en('ci-b-2a', 'Sofia stops'),
          es('ci-b-2b', 'en el puesto', 'puesto', 'new', 'at the stall'),
          en('ci-b-2c', 'with'),
          es('ci-b-2d', 'una sonrisa', 'sonrisa', 'learning', 'a smile'),
          en('ci-b-2e', 'to buy'),
          es('ci-b-2f', 'naranjas dulces', 'naranjas', 'new', 'sweet oranges', false),
          p('ci-b-2p', '.', 'en', false),
        ],
        [
          en('ci-b-3a', 'At the next stall, Tomas'),
          es('ci-b-3b', 'sirve', 'sirve', 'new', 'pours'),
          es('ci-b-3c', 'café caliente', 'cafe', 'learning', 'hot coffee'),
          en('ci-b-3d', 'in'),
          es('ci-b-3e', 'la plaza', 'plaza', 'young', 'the square', false),
          p('ci-b-3p', '.', 'en', false),
        ],
      ],
    };
  }

  if (band === 'strong') {
    return {
      grain: 'chunk',
      band,
      tier: 'intro',
      actualPct: 52,
      sentences: [
        [
          es('ci-s-1a', 'El sábado por la mañana', 'sabado', 'learning', 'Saturday morning'),
          en('ci-s-1b', 'arrives'),
          es('ci-s-1c', 'temprano', 'temprano', 'young', 'early', false),
          p('ci-s-1d', ',', 'en'),
          es('ci-s-1e', 'mientras', 'mientras', 'young', 'while'),
          es('ci-s-1f', 'el barrio', 'barrio', 'young', 'the neighborhood'),
          es('ci-s-1g', 'despierta', 'despierta', 'learning', 'wakes up'),
          es('ci-s-1h', 'en la calle', 'calle', 'mature', 'on the street', false),
          p('ci-s-1p', '.', 'es', false),
        ],
        [
          en('ci-s-2a', 'Sofia stops'),
          es('ci-s-2b', 'en el puesto', 'puesto', 'learning', 'at the stall'),
          en('ci-s-2c', 'with'),
          es('ci-s-2d', 'una sonrisa', 'sonrisa', 'learning', 'a smile'),
          es('ci-s-2e', 'para escoger', 'escoger', 'new', 'to pick out'),
          es('ci-s-2f', 'naranjas dulces', 'naranjas', 'young', 'sweet oranges', false),
          p('ci-s-2p', '.', 'es', false),
        ],
        [
          en('ci-s-3a', 'Mateo wipes'),
          es('ci-s-3b', 'las cajas de madera', 'cajas', 'new', 'the wooden crates'),
          en('ci-s-3c', 'while Tomas'),
          es('ci-s-3d', 'sirve', 'sirve', 'learning', 'pours'),
          es('ci-s-3e', 'café caliente', 'cafe', 'young', 'hot coffee'),
          en('ci-s-3f', 'in'),
          es('ci-s-3g', 'la plaza', 'plaza', 'mature', 'the square', false),
          p('ci-s-3p', '.', 'es', false),
        ],
      ],
    };
  }

  return {
    grain: 'chunk',
    band: 'immersion',
    tier: 'intro',
    actualPct: 68,
    sentences: [
      [
        es('ci-i-1a', 'El sábado por la mañana', 'sabado', 'young', 'Saturday morning'),
        en('ci-i-1b', 'begins'),
        es('ci-i-1c', 'temprano', 'temprano', 'mature', 'early', false),
        p('ci-i-1d', ',', 'es'),
        es('ci-i-1e', 'mientras', 'mientras', 'mature', 'while'),
        es('ci-i-1f', 'el barrio', 'barrio', 'young', 'the neighborhood'),
        es('ci-i-1g', 'despierta', 'despierta', 'learning', 'wakes up'),
        es('ci-i-1h', 'en la calle', 'calle', 'mature', 'on the street', false),
        p('ci-i-1p', '.', 'es', false),
      ],
      [
        en('ci-i-2a', 'Sofia'),
        es('ci-i-2b', 'se detiene', 'detiene', 'new', 'stops'),
        es('ci-i-2c', 'en el puesto', 'puesto', 'learning', 'at the stall'),
        en('ci-i-2d', 'with'),
        es('ci-i-2e', 'una sonrisa', 'sonrisa', 'young', 'a smile'),
        es('ci-i-2f', 'para escoger', 'escoger', 'learning', 'to pick out'),
        es('ci-i-2g', 'naranjas dulces', 'naranjas', 'young', 'sweet oranges', false),
        p('ci-i-2p', '.', 'es', false),
      ],
      [
        en('ci-i-3a', 'Mateo adds'),
        es('ci-i-3b', 'perejil fresco', 'perejil', 'new', 'fresh parsley'),
        en('ci-i-3c', 'as Tomas'),
        es('ci-i-3d', 'sirve', 'sirve', 'learning', 'pours'),
        es('ci-i-3e', 'café caliente', 'cafe', 'young', 'hot coffee'),
        en('ci-i-3f', 'across'),
        es('ci-i-3g', 'la plaza', 'plaza', 'mature', 'the square', false),
        p('ci-i-3p', '.', 'es', false),
      ],
    ],
  };
}

function buildChunkMid(band: WeaveBandId): WeavePassageVariant {
  if (band === 'light') {
    return {
      grain: 'chunk',
      band,
      tier: 'mid',
      actualPct: 23,
      sentences: [
        [
          en('cm-l-1a', 'Saturday morning arrives early,'),
          es('cm-l-1b', 'mientras', 'mientras', 'mature', 'while'),
          es('cm-l-1c', 'el barrio', 'barrio', 'young', 'the neighborhood'),
          es('cm-l-1d', 'despierta', 'despierta', 'learning', 'wakes up'),
          en('cm-l-1e', 'along the avenue.'),
        ],
        [
          en('cm-l-2a', 'Sofia pauses at Mateo’s stall'),
          es('cm-l-2b', 'para escoger', 'escoger', 'new', 'to pick out'),
          es('cm-l-2c', 'naranjas dulces', 'naranjas', 'young', 'sweet oranges'),
          en('cm-l-2d', 'for her sister’s visit.'),
        ],
        [
          en('cm-l-3a', 'At the next counter, Tomas pours dark coffee'),
          es('cm-l-3b', 'antes de que llegue la gente', 'antesGente', 'new', 'before the crowd arrives', false),
          p('cm-l-3p', '.', 'en', false),
        ],
      ],
    };
  }

  if (band === 'balanced') {
    return {
      grain: 'chunk',
      band,
      tier: 'mid',
      actualPct: 39,
      sentences: [
        [
          es('cm-b-1a', 'El sábado por la mañana', 'sabado', 'young', 'Saturday morning'),
          en('cm-b-1b', 'arrives early,'),
          es('cm-b-1c', 'mientras', 'mientras', 'mature', 'while'),
          es('cm-b-1d', 'el barrio', 'barrio', 'mature', 'the neighborhood'),
          es('cm-b-1e', 'despierta', 'despierta', 'learning', 'wakes up'),
          es('cm-b-1f', 'en la calle', 'calle', 'mature', 'on the street', false),
          p('cm-b-1p', '.', 'es', false),
        ],
        [
          en('cm-b-2a', 'Sofia'),
          es('cm-b-2b', 'se detiene', 'detiene', 'learning', 'stops'),
          es('cm-b-2c', 'en el puesto', 'puesto', 'young', 'at the stall'),
          en('cm-b-2d', 'with a warm smile'),
          es('cm-b-2e', 'para escoger', 'escoger', 'new', 'to pick out'),
          es('cm-b-2f', 'naranjas dulces', 'naranjas', 'mature', 'sweet oranges', false),
          p('cm-b-2p', '.', 'es', false),
        ],
        [
          en('cm-b-3a', 'Beside the flowers, Tomas'),
          es('cm-b-3b', 'sirve', 'sirve', 'learning', 'pours'),
          es('cm-b-3c', 'café caliente', 'cafe', 'mature', 'hot coffee'),
          es('cm-b-3d', 'antes de que llegue la gente', 'antesGente', 'new', 'before the crowd arrives', false),
          p('cm-b-3p', '.', 'es', false),
        ],
      ],
    };
  }

  if (band === 'strong') {
    return {
      grain: 'chunk',
      band,
      tier: 'mid',
      actualPct: 54,
      sentences: [
        [
          es('cm-s-1a', 'El sábado por la mañana', 'sabado', 'mature', 'Saturday morning'),
          en('cm-s-1b', 'begins'),
          es('cm-s-1c', 'temprano', 'temprano', 'mature', 'early', false),
          p('cm-s-1d', ',', 'es'),
          es('cm-s-1e', 'mientras', 'mientras', 'mature', 'while'),
          es('cm-s-1f', 'el barrio', 'barrio', 'mature', 'the neighborhood'),
          es('cm-s-1g', 'despierta', 'despierta', 'young', 'wakes up'),
          es('cm-s-1h', 'en la calle', 'calle', 'mature', 'on the street', false),
          p('cm-s-1p', '.', 'es', false),
        ],
        [
          en('cm-s-2a', 'Sofia'),
          es('cm-s-2b', 'se detiene', 'detiene', 'learning', 'stops'),
          es('cm-s-2c', 'en el puesto', 'puesto', 'young', 'at the stall'),
          es('cm-s-2d', 'para escoger', 'escoger', 'learning', 'to pick out'),
          es('cm-s-2e', 'naranjas dulces', 'naranjas', 'mature', 'sweet oranges'),
          en('cm-s-2f', 'and Mateo tucks in'),
          es('cm-s-2g', 'perejil fresco', 'perejil', 'new', 'fresh parsley', false),
          p('cm-s-2p', '.', 'es', false),
        ],
        [
          en('cm-s-3a', 'At the corner, Tomas'),
          es('cm-s-3b', 'sirve', 'sirve', 'young', 'pours'),
          es('cm-s-3c', 'café caliente', 'cafe', 'mature', 'hot coffee'),
          es('cm-s-3d', 'en la plaza', 'plaza', 'mature', 'in the square'),
          es('cm-s-3e', 'antes de que llegue la gente', 'antesGente', 'learning', 'before the crowd arrives', false),
          p('cm-s-3p', '.', 'es', false),
        ],
      ],
    };
  }

  return {
    grain: 'chunk',
    band: 'immersion',
    tier: 'mid',
    actualPct: 69,
    sentences: [
      [
        es('cm-i-1a', 'El sábado por la mañana', 'sabado', 'mature', 'Saturday morning'),
        es('cm-i-1b', 'temprano', 'temprano', 'mature', 'early', false),
        p('cm-i-1c', ',', 'es'),
        es('cm-i-1d', 'mientras', 'mientras', 'mature', 'while'),
        es('cm-i-1e', 'el barrio', 'barrio', 'mature', 'the neighborhood'),
        es('cm-i-1f', 'despierta', 'despierta', 'young', 'wakes up'),
        es('cm-i-1g', 'en la calle', 'calle', 'mature', 'on the street', false),
        p('cm-i-1h', ',', 'es'),
        en('cm-i-1i', 'the first shutters rise.'),
      ],
      [
        en('cm-i-2a', 'Sofia'),
        es('cm-i-2b', 'se detiene', 'detiene', 'young', 'stops'),
        es('cm-i-2c', 'en el puesto', 'puesto', 'mature', 'at the stall'),
        es('cm-i-2d', 'con una sonrisa', 'sonrisa', 'mature', 'with a smile'),
        es('cm-i-2e', 'para escoger', 'escoger', 'learning', 'to pick out'),
        es('cm-i-2f', 'naranjas dulces', 'naranjas', 'mature', 'sweet oranges'),
        en('cm-i-2g', 'from'),
        es('cm-i-2h', 'las cajas de madera', 'cajas', 'learning', 'the wooden crates', false),
        p('cm-i-2p', '.', 'es', false),
      ],
      [
        en('cm-i-3a', 'Nearby, Tomas'),
        es('cm-i-3b', 'sirve', 'sirve', 'young', 'pours'),
        es('cm-i-3c', 'café caliente', 'cafe', 'mature', 'hot coffee'),
        es('cm-i-3d', 'antes de que llegue la gente', 'antesGente', 'learning', 'before the crowd arrives'),
        en('cm-i-3e', 'to'),
        es('cm-i-3f', 'la plaza', 'plaza', 'mature', 'the square', false),
        p('cm-i-3p', '.', 'es', false),
      ],
    ],
  };
}

function buildChunkAdvanced(band: WeaveBandId): WeavePassageVariant {
  if (band === 'light') {
    return {
      grain: 'chunk',
      band,
      tier: 'advanced',
      actualPct: 24,
      sentences: [
        [
          es('ca-l-1a', 'Al despuntar el alba', 'alba', 'new', 'at the break of dawn', false),
          p('ca-l-1b', ',', 'es'),
          en('ca-l-1c', 'the old quarter'),
          es('ca-l-1d', 'cobra vida', 'cobraVida', 'learning', 'comes alive'),
          en('ca-l-1e', 'before the first buses pass.'),
        ],
        [
          en('ca-l-2a', 'Sofia lingers at Mateo’s stand and chats'),
          es('ca-l-2b', 'a media voz', 'mediaVoz', 'new', 'in an undertone'),
          en('ca-l-2c', 'while weighing sweet oranges.'),
        ],
        [
          en('ca-l-3a', 'Mateo tucks fresh parsley into her paper bag'),
          es('ca-l-3b', 'sin escatimar', 'sinEscatimar', 'new', 'without stinting', false),
          p('ca-l-3p', '.', 'en', false),
        ],
      ],
    };
  }

  if (band === 'balanced') {
    return {
      grain: 'chunk',
      band,
      tier: 'advanced',
      actualPct: 40,
      sentences: [
        [
          es('ca-b-1a', 'Al despuntar el alba', 'alba', 'learning', 'at the break of dawn', false),
          p('ca-b-1b', ',', 'es'),
          es('ca-b-1c', 'el barrio', 'barrio', 'mature', 'the neighborhood'),
          es('ca-b-1d', 'cobra vida', 'cobraVida', 'learning', 'comes alive'),
          en('ca-b-1e', 'along the'),
          es('ca-b-1f', 'callejón empedrado', 'empedrado', 'new', 'cobblestone lane', false),
          p('ca-b-1p', '.', 'es', false),
        ],
        [
          en('ca-b-2a', 'Sofia'),
          es('ca-b-2b', 'se detiene', 'detiene', 'mature', 'stops'),
          en('ca-b-2c', 'and speaks'),
          es('ca-b-2d', 'a media voz', 'mediaVoz', 'new', 'in an undertone'),
          en('ca-b-2e', 'while Mateo adds parsley'),
          es('ca-b-2f', 'sin escatimar', 'sinEscatimar', 'new', 'without stinting', false),
          p('ca-b-2p', '.', 'es', false),
        ],
        [
          en('ca-b-3a', 'Beside the awning, Tomas pours coffee'),
          es('ca-b-3b', 'de buena gana', 'buenaGana', 'learning', 'gladly'),
          es('ca-b-3c', 'antes del bullicio', 'bullicio', 'new', 'before the bustle', false),
          p('ca-b-3p', '.', 'es', false),
        ],
      ],
    };
  }

  if (band === 'strong') {
    return {
      grain: 'chunk',
      band,
      tier: 'advanced',
      actualPct: 55,
      sentences: [
        [
          es('ca-s-1a', 'Al despuntar el alba', 'alba', 'learning', 'at the break of dawn', false),
          p('ca-s-1b', ',', 'es'),
          es('ca-s-1c', 'el barrio', 'barrio', 'mature', 'the neighborhood'),
          es('ca-s-1d', 'cobra vida', 'cobraVida', 'young', 'comes alive'),
          en('ca-s-1e', 'across the'),
          es('ca-s-1f', 'callejón empedrado', 'empedrado', 'learning', 'cobblestone lane', false),
          p('ca-s-1p', '.', 'es', false),
        ],
        [
          en('ca-s-2a', 'Sofia'),
          es('ca-s-2b', 'se detiene', 'detiene', 'mature', 'stops'),
          es('ca-s-2c', 'en el puesto', 'puesto', 'mature', 'at the stall'),
          en('ca-s-2d', 'and talks'),
          es('ca-s-2e', 'a media voz', 'mediaVoz', 'learning', 'in an undertone'),
          es('ca-s-2f', 'mientras', 'mientras', 'mature', 'while'),
          en('ca-s-2g', 'Mateo'),
          es('ca-s-2h', 'reparte el género', 'genero', 'new', 'lays out the produce'),
          es('ca-s-2i', 'sin escatimar', 'sinEscatimar', 'learning', 'without stinting', false),
          p('ca-s-2p', '.', 'es', false),
        ],
        [
          en('ca-s-3a', 'At the corner, Tomas'),
          es('ca-s-3b', 'sirve', 'sirve', 'mature', 'pours'),
          es('ca-s-3c', 'café caliente', 'cafe', 'mature', 'hot coffee'),
          es('ca-s-3d', 'de buena gana', 'buenaGana', 'young', 'gladly'),
          es('ca-s-3e', 'antes del bullicio', 'bullicio', 'learning', 'before the bustle', false),
          p('ca-s-3p', '.', 'es', false),
        ],
      ],
    };
  }

  return {
    grain: 'chunk',
    band: 'immersion',
    tier: 'advanced',
    actualPct: 70,
    sentences: [
      [
        es('ca-i-1a', 'Al despuntar el alba', 'alba', 'young', 'at the break of dawn', false),
        p('ca-i-1b', ',', 'es'),
        es('ca-i-1c', 'el barrio', 'barrio', 'mature', 'the neighborhood'),
        es('ca-i-1d', 'cobra vida', 'cobraVida', 'young', 'comes alive'),
        en('ca-i-1e', 'along'),
        es('ca-i-1f', 'el callejón empedrado', 'empedrado', 'learning', 'the cobblestone lane', false),
        p('ca-i-1p', '.', 'es', false),
      ],
      [
        en('ca-i-2a', 'Sofia'),
        es('ca-i-2b', 'se detiene', 'detiene', 'mature', 'stops'),
        es('ca-i-2c', 'en el puesto', 'puesto', 'mature', 'at the stall'),
        es('ca-i-2d', 'a media voz', 'mediaVoz', 'learning', 'in an undertone'),
        es('ca-i-2e', 'para escoger', 'escoger', 'mature', 'to pick out'),
        es('ca-i-2f', 'naranjas dulces', 'naranjas', 'mature', 'sweet oranges'),
        en('ca-i-2g', 'as Mateo'),
        es('ca-i-2h', 'reparte el género', 'genero', 'new', 'lays out the produce'),
        es('ca-i-2i', 'sin escatimar', 'sinEscatimar', 'learning', 'without stinting', false),
        p('ca-i-2p', '.', 'es', false),
      ],
      [
        en('ca-i-3a', 'Tomas'),
        es('ca-i-3b', 'sirve', 'sirve', 'mature', 'pours'),
        es('ca-i-3c', 'café caliente', 'cafe', 'mature', 'hot coffee'),
        es('ca-i-3d', 'de buena gana', 'buenaGana', 'young', 'gladly'),
        es('ca-i-3e', 'antes del bullicio', 'bullicio', 'learning', 'before the bustle'),
        es('ca-i-3f', 'en la plaza', 'plaza', 'mature', 'in the square', false),
        p('ca-i-3p', '.', 'es', false),
      ],
    ],
  };
}

function buildSentenceBank(tier: WeaveDifficultyTier): {
  readonly en1: ReadonlyArray<WordToken>;
  readonly en2: ReadonlyArray<WordToken>;
  readonly en3: ReadonlyArray<WordToken>;
  readonly en4: ReadonlyArray<WordToken>;
  readonly enShort: ReadonlyArray<WordToken>;
  readonly es1: ReadonlyArray<WordToken>;
  readonly es2: ReadonlyArray<WordToken>;
  readonly es3: ReadonlyArray<WordToken>;
  readonly es4: ReadonlyArray<WordToken>;
} {
  const en1 = [
    en('s-en-1', 'Saturday morning arrives early while the neighborhood wakes up on the street.', false),
  ];
  const en2 = [
    en('s-en-2', 'Sofia stops at Mateo’s wooden stand with a warm smile to pick out sweet oranges.', false),
  ];
  const en3 = [
    en('s-en-3', 'Mateo wipes the wooden crates and adds a small bunch of fresh parsley without charging her.', false),
  ];
  const en4 = [
    en('s-en-4', 'At the next stall, Tomas pours hot coffee before the weekend crowd fills the square.', false),
  ];
  const enShort = [
    en('s-en-short', 'The plaza is still quiet before nine.', false),
  ];

  if (tier === 'intro') {
    return {
      en1,
      en2,
      en3,
      en4,
      enShort,
      es1: [
        es('si-1a', 'El barrio', 'barrio', 'learning', 'The neighborhood'),
        es('si-1b', 'despierta', 'despierta', 'new', 'wakes up'),
        es('si-1c', 'temprano', 'temprano', 'young', 'early'),
        es('si-1d', 'en la calle', 'calle', 'young', 'on the street', false),
        p('si-1p', '.', 'es', false),
      ],
      es2: [
        p('si-2a', 'Sofía', 'es'),
        es('si-2b', 'se detiene', 'detiene', 'new', 'stops'),
        es('si-2c', 'en el puesto', 'puesto', 'learning', 'at the stall'),
        p('si-2d', 'con', 'es'),
        es('si-2e', 'una sonrisa', 'sonrisa', 'learning', 'a smile'),
        es('si-2f', 'para escoger', 'escoger', 'new', 'to pick out'),
        es('si-2g', 'naranjas dulces', 'naranjas', 'new', 'sweet oranges', false),
        p('si-2p', '.', 'es', false),
      ],
      es3: [
        p('si-3a', 'Mateo limpia', 'es'),
        es('si-3b', 'las cajas de madera', 'cajas', 'new', 'the wooden crates'),
        p('si-3c', 'y regala', 'es'),
        es('si-3d', 'perejil fresco', 'perejil', 'new', 'fresh parsley', false),
        p('si-3p', '.', 'es', false),
      ],
      es4: [
        p('si-4a', 'Tomás', 'es'),
        es('si-4b', 'sirve', 'sirve', 'learning', 'pours'),
        es('si-4c', 'café caliente', 'cafe', 'learning', 'hot coffee'),
        es('si-4d', 'en la plaza', 'plaza', 'young', 'in the square', false),
        p('si-4p', '.', 'es', false),
      ],
    };
  }

  if (tier === 'mid') {
    return {
      en1,
      en2,
      en3,
      en4,
      enShort,
      es1: [
        es('sm-1a', 'El sábado por la mañana', 'sabado', 'young', 'Saturday morning'),
        p('sm-1b', 'llega', 'es'),
        es('sm-1c', 'temprano', 'temprano', 'mature', 'early', false),
        p('sm-1d', ',', 'es'),
        es('sm-1e', 'mientras', 'mientras', 'mature', 'while'),
        es('sm-1f', 'el barrio', 'barrio', 'mature', 'the neighborhood'),
        es('sm-1g', 'despierta', 'despierta', 'learning', 'wakes up'),
        es('sm-1h', 'en la calle', 'calle', 'mature', 'on the street', false),
        p('sm-1p', '.', 'es', false),
      ],
      es2: [
        p('sm-2a', 'Sofía', 'es'),
        es('sm-2b', 'se detiene', 'detiene', 'learning', 'stops'),
        es('sm-2c', 'en el puesto', 'puesto', 'young', 'at the stall'),
        p('sm-2d', 'de Mateo', 'es'),
        es('sm-2e', 'para escoger', 'escoger', 'new', 'to pick out'),
        es('sm-2f', 'naranjas dulces', 'naranjas', 'mature', 'sweet oranges', false),
        p('sm-2p', '.', 'es', false),
      ],
      es3: [
        p('sm-3a', 'Mateo limpia', 'es'),
        es('sm-3b', 'las cajas de madera', 'cajas', 'learning', 'the wooden crates'),
        p('sm-3c', 'y añade', 'es'),
        es('sm-3d', 'perejil fresco', 'perejil', 'new', 'fresh parsley'),
        p('sm-3e', 'sin cobrarle.', 'es', false),
      ],
      es4: [
        es('sm-4a', 'En el puesto', 'puesto', 'mature', 'At the stall'),
        p('sm-4b', 'de al lado, Tomás', 'es'),
        es('sm-4c', 'sirve', 'sirve', 'young', 'pours'),
        es('sm-4d', 'café caliente', 'cafe', 'mature', 'hot coffee'),
        es('sm-4e', 'antes de que llegue la gente', 'antesGente', 'new', 'before the crowd arrives'),
        p('sm-4f', 'a', 'es'),
        es('sm-4g', 'la plaza', 'plaza', 'mature', 'the square', false),
        p('sm-4p', '.', 'es', false),
      ],
    };
  }

  return {
    en1,
    en2,
    en3,
    en4,
    enShort,
    es1: [
      es('sa-1a', 'Al despuntar el alba', 'alba', 'learning', 'At the break of dawn', false),
      p('sa-1b', ',', 'es'),
      es('sa-1c', 'el barrio', 'barrio', 'mature', 'the neighborhood'),
      es('sa-1d', 'cobra vida', 'cobraVida', 'young', 'comes alive'),
      p('sa-1e', 'sobre el', 'es'),
      es('sa-1f', 'callejón empedrado', 'empedrado', 'learning', 'cobblestone lane', false),
      p('sa-1p', '.', 'es', false),
    ],
    es2: [
      p('sa-2a', 'Sofía', 'es'),
      es('sa-2b', 'se detiene', 'detiene', 'mature', 'stops'),
      es('sa-2c', 'en el puesto', 'puesto', 'mature', 'at the stall'),
      p('sa-2d', 'y conversa', 'es'),
      es('sa-2e', 'a media voz', 'mediaVoz', 'new', 'in an undertone'),
      es('sa-2f', 'mientras', 'mientras', 'mature', 'while'),
      p('sa-2g', 'escoge', 'es'),
      es('sa-2h', 'naranjas dulces', 'naranjas', 'mature', 'sweet oranges', false),
      p('sa-2p', '.', 'es', false),
    ],
    es3: [
      p('sa-3a', 'Mateo', 'es'),
      es('sa-3b', 'reparte el género', 'genero', 'new', 'lays out the produce'),
      es('sa-3c', 'de buena gana', 'buenaGana', 'learning', 'gladly'),
      p('sa-3d', 'y añade', 'es'),
      es('sa-3e', 'perejil fresco', 'perejil', 'mature', 'fresh parsley'),
      es('sa-3f', 'sin escatimar', 'sinEscatimar', 'new', 'without stinting', false),
      p('sa-3p', '.', 'es', false),
    ],
    es4: [
      p('sa-4a', 'Junto a la esquina, Tomás', 'es'),
      es('sa-4b', 'sirve', 'sirve', 'mature', 'pours'),
      es('sa-4c', 'café caliente', 'cafe', 'mature', 'hot coffee'),
      es('sa-4d', 'antes del bullicio', 'bullicio', 'learning', 'before the bustle'),
      p('sa-4e', 'de', 'es'),
      es('sa-4f', 'la plaza', 'plaza', 'mature', 'the square', false),
      p('sa-4p', '.', 'es', false),
    ],
  };
}

function buildSentenceVariant(
  band: WeaveBandId,
  tier: WeaveDifficultyTier,
): WeavePassageVariant {
  const b = buildSentenceBank(tier);

  if (band === 'light') {
    return {
      grain: 'sentence',
      band,
      tier,
      actualPct: 24,
      sentences: [b.en1, b.es2, b.en3, b.en4],
    };
  }
  if (band === 'balanced') {
    return {
      grain: 'sentence',
      band,
      tier,
      actualPct: 44,
      sentences: [b.es1, b.en2, b.es3, b.en4],
    };
  }
  if (band === 'strong') {
    return {
      grain: 'sentence',
      band,
      tier,
      actualPct: 58,
      sentences: [b.es1, b.es2, b.en3, b.es4],
    };
  }
  return {
    grain: 'sentence',
    band: 'immersion',
    tier,
    actualPct: 72,
    sentences: [b.es1, b.es2, b.es3, b.enShort],
  };
}

export function selectWeavePassage(
  grain: WeaveGrain,
  ratio: number,
  level: WeaveLevelId,
): WeavePassageVariant {
  const band = ratioToBand(ratio);
  const levelSpec = WEAVE_LEVELS.find((item) => item.id === level) ?? WEAVE_LEVELS[0];
  const tier = levelSpec.tier;

  if (grain === 'sentence') {
    return buildSentenceVariant(band, tier);
  }
  if (tier === 'intro') {
    return buildChunkIntro(band);
  }
  if (tier === 'advanced') {
    return buildChunkAdvanced(band);
  }
  return buildChunkMid(band);
}

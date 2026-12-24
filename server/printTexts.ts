// F23: the texts of the printed card (server/printCard.ts): the recipient's own ones, or these Dutch defaults.
// They are separate from the start card's texts of the game (F22, src/levelConfig.ts). Pure data and one function.
import { DEFAULT_FROM, fillName } from '../src/levelConfig.ts';
import type { CardSceneId } from '../src/sceneList.ts';

/** The four fields as stored in recipients.json, with their limits (characters as typed, so {name} is 6). */
export const PRINT_LIMITS = { printTitle: 60, printMessage: 500, printClosing: 80, printInstruction: 80 } as const;
export type PrintField = keyof typeof PRINT_LIMITS;
export const PRINT_FIELDS = Object.keys(PRINT_LIMITS) as PrintField[];
/** Line breaks allowed in the message; an empty line starts a new paragraph. */
export const PRINT_MESSAGE_MAX_LINE_BREAKS = 10;

const CHRISTMAS_TITLE = 'Vrolijk kerstfeest,\n{name}!'; // the name on a line of its own
const INSTRUCTION = 'Scan de QR-code voor je cadeautje!';
const CLOSING = 'Tot snel!';

/** Verse, the same for every scene: each line stays on one line (PrintTexts.verse). */
const MESSAGE = [
  'Eerst wat ruimen, dan pas feest,',
  'zo is het met kerst altijd geweest.',
  'Scan en sleep, en wees niet traag:',
  'jouw cadeautje wacht vandaag!',
  'Een warme kerst, met lach en licht,',
  'en een nieuwjaar met een blij gezicht!',
].join('\n');
/** F28: for a card without a present, only with christmas wishes. */
const WISH_INSTRUCTION = 'Zin in een spelletje?\nScan de QR-code!'; // the question on a line of its own
const WISH_MESSAGE = [
  'Geen strik, geen pakje, geen cadeau,',
  'maar warme wensen, sowieso!',
  'Een fijne kerst, een prachtig jaar,',
  'vol geluk en met elkaar.',
  'En heb je zin in een kerstig spel?',
  'Scan de code, dan lukt het wel!',
].join('\n');
/** The office is also for people who get no christmas card. */
const TITLES: Partial<Record<CardSceneId, string>> = { office: 'Een kaartje voor {name}' };

export interface PrintTexts {
  title: string;
  message: string;
  /** The message is a standard verse: smaller letters before a line breaks in two. A typed text wraps as before. */
  verse?: true;
  closing: string;
  /** Below the closing, in the green serif. */
  from: string;
  instruction: string;
}

/** What the card says, names filled in. An empty (or missing) field gives its default. */
export function printTexts(r: { name: string; from: string; scene: CardSceneId; noPresent?: boolean } & Partial<Record<PrintField, string>>): PrintTexts {
  const own = (text: string | undefined, standard: string) => fillName(text?.trim() || standard, r.name);
  return {
    title: own(r.printTitle, TITLES[r.scene] ?? CHRISTMAS_TITLE),
    message: own(r.printMessage, r.noPresent ? WISH_MESSAGE : MESSAGE),
    ...(r.printMessage?.trim() ? {} : { verse: true as const }),
    closing: own(r.printClosing, CLOSING),
    from: r.from.trim() || DEFAULT_FROM,
    instruction: own(r.printInstruction, r.noPresent ? WISH_INSTRUCTION : INSTRUCTION),
  };
}

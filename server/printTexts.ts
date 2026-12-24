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

/** Per scene, because the message tells which room is a mess and where the present will be. */
const MESSAGES: Readonly<Record<CardSceneId, string>> = {
  'living-room': 'Het feest is voorbij en de woonkamer is een rommeltje.\n\nRuim jij alles op? Dan staat je cadeautje klaar onder de boom.',
  kitchen: 'De koekjes zijn gebakken, maar de keuken is een rommeltje.\n\nRuim jij alles op? Dan staat je cadeautje klaar op de keukentafel.',
  attic: 'De kerstdozen zijn open en de zolder is een rommeltje.\n\nRuim jij alles op? Dan staat je cadeautje klaar op de oude hutkoffer.',
  porch: 'De sneeuwpop is klaar, maar de veranda is een rommeltje.\n\nRuim jij alles op? Dan staat je cadeautje klaar op de deurmat.',
  bedroom: 'Het is kerstavond en de kinderkamer is een rommeltje.\n\nRuim jij alles op? Dan staat je cadeautje klaar aan het voeteneinde van het bed.',
  office: 'De werkdag is voorbij en het kantoor is een rommeltje.\n\nRuim jij alles op? Dan staat je cadeautje klaar, midden in het kantoor.',
};
/** The office is also for people who get no christmas card. */
const TITLES: Partial<Record<CardSceneId, string>> = { office: 'Een kaartje voor {name}' };

export interface PrintTexts {
  title: string;
  message: string;
  closing: string;
  /** Below the closing, in the green serif. */
  from: string;
  instruction: string;
}

/** What the card says, names filled in. An empty (or missing) field gives its default. */
export function printTexts(r: { name: string; from: string; scene: CardSceneId } & Partial<Record<PrintField, string>>): PrintTexts {
  const own = (text: string | undefined, standard: string) => fillName(text?.trim() || standard, r.name);
  return {
    title: own(r.printTitle, TITLES[r.scene] ?? CHRISTMAS_TITLE),
    message: own(r.printMessage, MESSAGES[r.scene]),
    closing: own(r.printClosing, CLOSING),
    from: r.from.trim() || DEFAULT_FROM,
    instruction: own(r.printInstruction, INSTRUCTION),
  };
}

// F17: the iOS audio session for the music. Safari's default for Web Audio (and 'ambient') is muted by
// the ring/silent switch, which most iPhones have on, so the music stayed silent after the tap that
// turned it on. The music is off by default and only ever plays after that explicit tap, so it asks
// for 'playback': audible with the switch on (other audio, a podcast, pauses meanwhile). Set before
// the AudioContext is created, inside the same tap. Pure: the node tests pass a fake navigator.

export const MUSIC_SESSION_TYPE = 'playback';

interface AudioSessionLike {
  type: string;
}

/** Sets navigator.audioSession.type to 'playback' where the API exists (Safari 16.4+). True if it took. */
export function usePlaybackSession(nav: unknown): boolean {
  const session = (nav as { audioSession?: AudioSessionLike } | null | undefined)?.audioSession;
  if (!session) return false;
  try {
    session.type = MUSIC_SESSION_TYPE;
    return session.type === MUSIC_SESSION_TYPE;
  } catch {
    return false; // not settable here
  }
}

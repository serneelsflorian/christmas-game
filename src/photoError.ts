/** Why the present photo did not arrive: "network" can be retried, "broken" cannot (reveal.md section 7). */
export class PhotoError extends Error {
  readonly kind: 'network' | 'broken';
  constructor(kind: 'network' | 'broken') {
    super(`photo ${kind}`);
    this.kind = kind;
  }
}

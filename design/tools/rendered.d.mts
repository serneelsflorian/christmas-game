// Types of rendered.mjs for vite.config.ts and the tests.
export const SCENES: string;
export const BUDGET: number;
export const TEXTS: Record<'roomLabel' | 'defaultGreeting' | 'cardTitle' | 'cardEyebrow' | 'presentPlace' | 'basketWord', number>;
export function isRaceOnly(id: string): boolean;
export function webpInfo(buf: Uint8Array): { width: number; height: number; alpha: boolean } | null;
export function renderedScenes(scenes?: string): string[];
export function checkRender(
  id: string,
  scenes?: string,
): { errors: string[]; warnings: string[]; info: string; placeholder: boolean; layoutFile: string | null; things: { normal: number; easy: number } | null; labels: Record<string, string> };

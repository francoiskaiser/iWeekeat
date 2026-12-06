/**
 * Durees reperees dans le texte d'une etape de recette, pour proposer un
 * minuteur en un toucher : « 40 minutes », « 5 min », « 2 heures »,
 * « 1 h 30 », « 10 à 15 minutes » (on garde la plus longue).
 */
export interface FoundDuration {
  /** Texte tel qu'il apparait dans l'etape. */
  label: string;
  seconds: number;
}

const PATTERN =
  /(\d+)\s*(?:(?:à|a|-)\s*(\d+)\s*)?(h(?:eures?)?|min(?:utes?)?|s(?:ec(?:ondes?)?)?)\b(?:\s*(\d{1,2})(?!\s*(?:°|min|h|s)))?/gi;

export function findDurations(text: string): FoundDuration[] {
  const found: FoundDuration[] = [];
  for (const m of text.matchAll(PATTERN)) {
    const value = Math.max(Number(m[1]), m[2] ? Number(m[2]) : 0);
    const unit = m[3].toLowerCase();
    let seconds: number;
    if (unit.startsWith('h')) seconds = value * 3600 + (m[4] ? Number(m[4]) * 60 : 0);
    else if (unit.startsWith('m')) seconds = value * 60;
    else seconds = value;
    // Une seconde isolee (« 5 s ») ou une duree absurde n'aide personne.
    if (seconds < 30 || seconds > 12 * 3600) continue;
    if (found.some((f) => f.seconds === seconds)) continue;
    found.push({ label: m[0].trim(), seconds });
  }
  return found;
}

/** « 4:05 », « 1:02:30 ». */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`;
}

/** « 40 min », « 1 h 30 ». */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.round(totalSeconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

export interface GlossaryEntry {
  /** Canonical English spelling used everywhere in the app (as in Kite). */
  term: string;
  aliases?: string[];
  /** Short Marathi name / gist */
  mr: string;
  explain: string;
  example: string;
}

export type Level = 'beginner' | 'intermediate' | 'advanced';

export interface LessonChart {
  title?: string;
  caption: string;
  intraday?: boolean;
  /** [open, high, low, close, volume?] */
  bars: [number, number, number, number, number?][];
  lines?: { price: number; label: string; tone: 'entry' | 'stop' | 'target' | 'ref' }[];
  notes?: { i: number; price: number; label: string; tone: 'good' | 'bad' | 'info' }[];
  showVwap?: boolean;
  sma?: number;
  /** first and last bar index to frame (pattern candles) */
  highlight?: [number, number];
}

export type Block =
  | { type: 'p' | 'h' | 'tip' | 'warn' | 'example'; text: string }
  | { type: 'chart'; chart: LessonChart };

export interface Question {
  q: string;
  options: string[];
  correct: number;
  explain: string;
}

export interface Lesson {
  id: string;
  level: Level;
  title: string;
  summary: string;
  minutes: number;
  blocks: Block[];
  quiz: Question[];
}

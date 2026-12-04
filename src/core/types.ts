export type Penalty = "none" | "+2" | "dnf";

export interface Session {
  id: string;
  name: string;
  createdAt: number;
}

export interface Solve {
  id: string;
  sessionId: string;
  /** Measured time. Never rewritten by penalties or display precision. */
  rawMs: number;
  penalty: Penalty;
  scramble: string;
  comment: string;
  /** Epoch ms; 0 when an imported solve carried no timestamp. */
  createdAt: number;
  inspectionMs?: number;
  /** Intermediate phase times carried over from a csTimer multi-phase solve. */
  phases?: number[];
}

export type CubeColor =
  | "white"
  | "yellow"
  | "green"
  | "blue"
  | "red"
  | "orange";

export interface StageAttempt {
  id: string;
  stage: "cross" | "f2l";
  scramble: string;
  crossColor?: CubeColor;
  rawMs: number;
  /** Cumulative times at each manual pair split. */
  splits: number[];
  note: string;
  createdAt: number;
  inspectionMs?: number;
}

export interface CustomAlg {
  id: string;
  caseId: string;
  /** Shared by every revision of the same saved algorithm. */
  lineageId: string;
  revision: number;
  name: string;
  notation: string;
  preAuf: "" | "U" | "U2" | "U'";
  finalAuf: "" | "U" | "U2" | "U'";
  verified: boolean;
  createdAt: number;
  /** Superseded or removed revisions stay so past attempts keep their identity. */
  archived: boolean;
}

export type DrillMode = "execution" | "recognition";

export interface AlgAttempt {
  id: string;
  caseId: string;
  algId: string;
  mode: DrillMode;
  createdAt: number;
  rawMs: number;
  hintUsed: boolean;
  miss: boolean;
  note: string;
  /** U turn added to the setup for this attempt. */
  auf: "" | "U" | "U2" | "U'";
  /** Groups the repetitions of one practice set. */
  setId: string;
}

export interface CaseMeta {
  caseId: string;
  favorite: boolean;
  status: "none" | "learning" | "learned";
  preferredAlgId?: string;
  /** Quarter turns of the diagram view. */
  viewTurns: number;
  updatedAt: number;
}

export interface LayoutSettings {
  theme: "charcoal" | "light";
  accent: string;
  timerFont: "jetbrains" | "plex" | "system";
  timerScale: number;
  precision: 0 | 1 | 2 | 3;
  cubeColors: Record<CubeColor, string>;
  /** Grip used for OLL and PLL practice. */
  topColor: CubeColor;
  frontColor: CubeColor;
  holdMs: number;
  inspection: boolean;
  cues: "off" | "visual" | "sound";
  showScrambleDiagram: boolean;
  showHistory: boolean;
  stats: {
    best: boolean;
    ao5: boolean;
    ao12: boolean;
    bestAo5: boolean;
    bestAo12: boolean;
    count: boolean;
    mean: boolean;
  };
}

export interface Settings extends LayoutSettings {
  activeSessionId: string;
  crossColor: CubeColor;
  f2lSplits: boolean;
  stageInspection: boolean;
  randomAuf: boolean;
  setSize: number;
  pools: { oll: string[]; pll: string[] };
}

export interface LayoutPreset {
  id: string;
  name: string;
  layout: LayoutSettings;
  createdAt: number;
}

export const DEFAULT_LAYOUT: LayoutSettings = {
  theme: "charcoal",
  accent: "#e0a458",
  timerFont: "jetbrains",
  timerScale: 1,
  precision: 2,
  cubeColors: {
    white: "#f4f4f2",
    yellow: "#ffd91a",
    green: "#12a85a",
    blue: "#1f6fe0",
    red: "#d92f2f",
    orange: "#ff8a1f",
  },
  topColor: "yellow",
  frontColor: "green",
  holdMs: 300,
  inspection: false,
  cues: "visual",
  showScrambleDiagram: false,
  showHistory: true,
  stats: {
    best: true,
    ao5: true,
    ao12: true,
    bestAo5: true,
    bestAo12: true,
    count: true,
    mean: false,
  },
};

export const DEFAULT_SESSION_ID = "default";

export const DEFAULT_SETTINGS: Settings = {
  ...DEFAULT_LAYOUT,
  activeSessionId: DEFAULT_SESSION_ID,
  crossColor: "white",
  f2lSplits: false,
  stageInspection: false,
  randomAuf: false,
  setSize: 10,
  pools: { oll: [], pll: [] },
};

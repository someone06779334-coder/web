export type ResponseMode = 'fast' | 'verified' | 'deep';

export type ViewMode = 'thread' | 'map';

export interface SourceCitation {
  url: string;
  title?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  mode?: ResponseMode;
  sources?: SourceCitation[];
  elapsedMs?: number;
  firstTokenMs?: number;
  parentId?: string;
  note?: string;
  error?: string;
  isStreaming?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export type StreamEventPayload =
  | { type: 'start'; mode: ResponseMode; startedAt: number }
  | { type: 'first_token'; firstTokenMs: number }
  | { type: 'delta'; text: string }
  | { type: 'sources'; sources: SourceCitation[] }
  | { type: 'done'; elapsedMs: number; firstTokenMs?: number; sources: SourceCitation[]; note?: string }
  | { type: 'error'; message: string; code?: string };

export type EngineMode = 'relay' | 'local';
export type ThinkingDepth = 'low' | 'medium' | 'high';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  data: string; // base64 without data URL prefix
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: Attachment[];
  createdAt: number;
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
}

export interface HermesSettings {
  engineMode: EngineMode;
  thinkingDepth: ThinkingDepth;
  localEndpointUrl: string;
  localModel: string;
  systemInstruction: string;
}

export const DEFAULT_SETTINGS: HermesSettings = {
  engineMode: 'relay',
  thinkingDepth: 'medium',
  localEndpointUrl: 'http://127.0.0.1:11434/v1',
  localModel: 'hermes3:8b',
  systemInstruction:
    'You are Hermes, a concise, accurate, and thoughtful AI assistant. Format technical steps clearly with Markdown and match the user language naturally.',
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  FileText,
  Laptop,
  Menu,
  Moon,
  Paperclip,
  RotateCcw,
  Square,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { EngineSettingsModal } from './components/EngineSettingsModal';
import { HermesLogo } from './components/HermesLogo';
import { MarkdownRenderer } from './components/MarkdownRenderer';
import { PlatformGuideModal } from './components/PlatformGuideModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { Sidebar } from './components/Sidebar';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  DEFAULT_SETTINGS,
  type Attachment,
  type ChatMessage,
  type Conversation,
  type HermesSettings,
  type ThinkingDepth,
} from './types/chat';

const STORAGE_CHATS_KEY = 'hermes_conversations_v1';
const STORAGE_SETTINGS_KEY = 'hermes_settings_v1';
const STORAGE_THEME_KEY = 'hermes_theme_v1';

const STARTER_PROMPTS = [
  {
    title: 'Konfigurasi Wayland di Arch Linux',
    prompt:
      'Berikan panduan ringkas mengoptimalkan Hyprland dan battery life (TLP / power-profiles-daemon) di Arch Linux untuk laptop.',
  },
  {
    title: 'Hubungkan Ollama ke Android',
    prompt:
      'Bagaimana cara menjalankan Hermes 3 dengan Ollama di Arch Linux agar bisa diakses aman dari Android lewat Tailscale?',
  },
  {
    title: 'Skrip backup rsync otomatis',
    prompt:
      'Buatkan skrip bash minimalis menggunakan rsync dan systemd user timer untuk backup folder ~/Projects setiap hari.',
  },
  {
    title: 'Audit konfigurasi systemd',
    prompt:
      'Jelaskan cara memeriksa unit systemd yang gagal boot dan membersihkan journal log yang membesar di Arch Linux.',
  },
];

function createId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function readStoredConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_CHATS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readStoredSettings(): HermesSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const isOnline = useOnlineStatus();

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY);
      if (saved === 'light') return false;
      if (saved === 'dark') return true;
    } catch {
      // Ignore storage error
    }
    return true;
  });

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [conversations, setConversations] = useState<Conversation[]>(
    readStoredConversations,
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [settings, setSettings] = useState<HermesSettings>(readStoredSettings);

  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [guideModalOpen, setGuideModalOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync theme class & meta theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#131314' : '#FAFAFA');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [isDark]);

  // Persist conversations (strip large inline base64 previews if quota tight)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CHATS_KEY, JSON.stringify(conversations));
    } catch {
      // Fallback: strip base64 data before saving if localStorage is full
      try {
        const lightweight = conversations.map((c) => ({
          ...c,
          messages: c.messages.map((m) => ({
            ...m,
            attachments: m.attachments?.map((a) => ({
              ...a,
              data: '',
              previewUrl: undefined,
            })),
          })),
        }));
        localStorage.setItem(STORAGE_CHATS_KEY, JSON.stringify(lightweight));
      } catch {
        // Ignore
      }
    }
  }, [conversations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }, [settings]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId],
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length, isStreaming]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const handleNewChat = useCallback(() => {
    if (isStreaming) {
      abortRef.current?.abort();
      setIsStreaming(false);
    }
    setActiveId(null);
    setInput('');
    setAttachments([]);
    textareaRef.current?.focus();
  }, [isStreaming]);

  const handleDeleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeId === id) {
        setActiveId(null);
      }
    },
    [activeId],
  );

  const handleExportConversation = useCallback(
    (id: string) => {
      const conv = conversations.find((c) => c.id === id);
      if (!conv) return;
      const md = conv.messages
        .map(
          (m) =>
            `### ${m.role === 'user' ? 'User' : 'Hermes'}\n\n${m.content}\n`,
        )
        .join('\n---\n\n');
      const blob = new Blob([`# ${conv.title}\n\n${md}`], {
        type: 'text/markdown;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${conv.title.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 40) || 'hermes-chat'}.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
    [conversations],
  );

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const added: Attachment[] = [];
    for (const file of files.slice(0, 4)) {
      if (file.size > 6 * 1024 * 1024) continue;
      if (file.type.startsWith('image/')) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
        const base64 = dataUrl.split(',')[1] || '';
        if (base64) {
          added.push({
            id: createId(),
            name: file.name,
            mimeType: file.type,
            data: base64,
            previewUrl: dataUrl,
          });
        }
      } else {
        // Read text/code file and embed safely into prompt context
        const text = await file.text().catch(() => '');
        if (text) {
          setInput((prev) =>
            prev
              ? `${prev}\n\n\`\`\`${file.name}\n${text.slice(0, 12000)}\n\`\`\``
              : `\`\`\`${file.name}\n${text.slice(0, 12000)}\n\`\`\``,
          );
        }
      }
    }

    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added].slice(0, 4));
    }
    e.target.value = '';
  };

  const streamAssistantReply = useCallback(
    async (
      convId: string,
      historyMessages: ChatMessage[],
      assistantMsgId: string,
    ) => {
      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      const endpoint =
        settings.engineMode === 'local' ? '/api/hermes/chat' : '/api/chat';

      const payloadMessages = historyMessages.map((m) => ({
        role: m.role,
        content: m.content,
        attachments: m.attachments
          ?.filter((a) => Boolean(a.data))
          .map((a) => ({
            mimeType: a.mimeType,
            data: a.data,
            name: a.name,
          })),
      }));

      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: payloadMessages,
            systemInstruction: settings.systemInstruction,
            thinkingLevel: settings.thinkingDepth,
            endpointUrl: settings.localEndpointUrl,
            model: settings.localModel,
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          const errJson = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(
            errJson.error || `Server error (${res.status})`,
          );
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() ?? '';

          for (const event of events) {
            const line = event
              .split('\n')
              .find((l) => l.startsWith('data:'));
            if (!line) continue;
            const raw = line.slice(5).trim();
            if (raw === '[DONE]') break;
            try {
              const parsed = JSON.parse(raw) as {
                text?: string;
                error?: string;
              };
              if (parsed.error) {
                throw new Error(parsed.error);
              }
              if (parsed.text) {
                const delta = parsed.text;
                setConversations((prev) =>
                  prev.map((c) => {
                    if (c.id !== convId) return c;
                    return {
                      ...c,
                      updatedAt: Date.now(),
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId
                          ? { ...m, content: m.content + delta }
                          : m,
                      ),
                    };
                  }),
                );
              }
            } catch (err) {
              if (err instanceof Error && err.message !== 'Unexpected end of JSON input') {
                throw err;
              }
            }
          }
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          const message =
            err instanceof Error
              ? err.message
              : 'Gagal menerima respons dari Hermes.';
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== convId) return c;
              return {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId ? { ...m, error: message } : m,
                ),
              };
            }),
          );
        }
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [settings],
  );

  const handleSend = useCallback(
    async (overridePrompt?: string) => {
      const text = (overridePrompt ?? input).trim();
      if ((!text && attachments.length === 0) || isStreaming) return;

      const userMsg: ChatMessage = {
        id: createId(),
        role: 'user',
        content: text,
        attachments: attachments.length > 0 ? attachments : undefined,
        createdAt: Date.now(),
      };

      const assistantMsg: ChatMessage = {
        id: createId(),
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      };

      let targetConvId = activeId;
      let nextHistory: ChatMessage[] = [];

      if (!targetConvId) {
        const newId = createId();
        targetConvId = newId;
        const title = text.slice(0, 48) || 'Lampiran Gambar';
        nextHistory = [userMsg];
        const newConv: Conversation = {
          id: newId,
          title,
          messages: [userMsg, assistantMsg],
          updatedAt: Date.now(),
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveId(newId);
      } else {
        const existing = conversations.find((c) => c.id === targetConvId);
        nextHistory = [...(existing?.messages ?? []), userMsg];
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConvId
              ? {
                  ...c,
                  updatedAt: Date.now(),
                  messages: [...c.messages, userMsg, assistantMsg],
                }
              : c,
          ),
        );
      }

      if (!overridePrompt) {
        setInput('');
        setAttachments([]);
      }

      await streamAssistantReply(targetConvId, nextHistory, assistantMsg.id);
    },
    [
      activeId,
      attachments,
      conversations,
      input,
      isStreaming,
      streamAssistantReply,
    ],
  );

  const handleRegenerate = useCallback(
    async (assistantMsgId: string) => {
      if (!activeConversation || isStreaming) return;
      const idx = activeConversation.messages.findIndex(
        (m) => m.id === assistantMsgId,
      );
      if (idx <= 0) return;

      const historyBefore = activeConversation.messages.slice(0, idx);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? {
                ...c,
                messages: [
                  ...historyBefore,
                  { ...c.messages[idx], content: '', error: undefined },
                ],
              }
            : c,
        ),
      );

      await streamAssistantReply(
        activeConversation.id,
        historyBefore,
        assistantMsgId,
      );
    },
    [activeConversation, isStreaming, streamAssistantReply],
  );

  const handleCopyMessage = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageId(id);
      setTimeout(() => setCopiedMessageId(null), 1600);
    } catch {
      // Ignore
    }
  };

  const cycleThinkingDepth = () => {
    const order: ThinkingDepth[] = ['low', 'medium', 'high'];
    const idx = order.indexOf(settings.thinkingDepth);
    const next = order[(idx + 1) % order.length];
    setSettings((prev) => ({ ...prev, thinkingDepth: next }));
  };

  const thinkingLabel =
    settings.thinkingDepth === 'low'
      ? 'Cepat'
      : settings.thinkingDepth === 'medium'
        ? 'Seimbang'
        : 'Mendalam';

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#FAFAFA] text-[#111315] dark:bg-[#131314] dark:text-[#E3E3E3]">
      <Sidebar
        isOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        conversations={conversations}
        activeId={activeId}
        onSelectConversation={(id) => setActiveId(id)}
        onNewChat={handleNewChat}
        onDeleteConversation={handleDeleteConversation}
        onExportConversation={handleExportConversation}
        onOpenSettings={() => setSettingsModalOpen(true)}
        onOpenPlatformGuide={() => setGuideModalOpen(true)}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        settings={settings}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean 1-row Top Bar */}
        <header className="pt-safe flex h-14 shrink-0 items-center justify-between gap-4 border-b border-black/6 px-3 sm:px-5 dark:border-white/6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Buka atau tutup sidebar"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#444746] transition-colors hover:bg-black/5 dark:text-[#C4C7C5] dark:hover:bg-white/8"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span className="font-display text-lg font-semibold tracking-tight text-[#111315] whitespace-nowrap shrink-0 dark:text-white">
              Hermes
            </span>

            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              className="inline-flex min-h-[36px] max-w-[175px] items-center gap-1.5 rounded-full bg-black/[0.04] px-3 py-1 text-xs font-medium text-[#444746] transition-colors hover:bg-black/[0.08] whitespace-nowrap dark:bg-white/[0.06] dark:text-[#C4C7C5] dark:hover:bg-white/[0.1]"
            >
              <span className="truncate">
                {settings.engineMode === 'local'
                  ? settings.localModel || 'Local Node'
                  : 'Hydrogen Relay'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton compact />

            <button
              type="button"
              onClick={() => setGuideModalOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-xs font-medium text-[#444746] transition-colors hover:bg-black/5 whitespace-nowrap shrink-0 dark:text-[#C4C7C5] dark:hover:bg-white/8"
            >
              <Laptop className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Arch & Android</span>
            </button>

            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#444746] transition-colors hover:bg-black/5 dark:text-[#C4C7C5] dark:hover:bg-white/8"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Main Chat Viewport */}
        <main className="flex-1 overflow-y-auto">
          {!activeConversation || activeConversation.messages.length === 0 ? (
            <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center px-4 py-10 sm:px-6">
              <div className="mb-8 space-y-3">
                <HermesLogo size={36} />
                <h1 className="font-display text-3xl font-semibold tracking-tight text-balance text-[#111315] sm:text-4xl dark:text-white">
                  Halo, ada yang bisa{' '}
                  <span className="text-[#1A73E8] dark:text-[#8AB4F8]">
                    Hermes
                  </span>{' '}
                  bantu?
                </h1>
                <p className="max-w-xl text-sm leading-relaxed text-[#5F6368] dark:text-[#9AA0A6]">
                  Antarmuka minimalis untuk Arch Linux dan Android. Hubungkan ke node lokal Anda atau mulai langsung dengan relay bawaan.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => handleSend(item.prompt)}
                    className="group flex min-h-[84px] flex-col justify-between rounded-2xl border border-black/8 bg-white p-4 text-left transition-colors hover:border-[#4C8DF6]/50 hover:bg-[#F4F6F8] dark:border-white/8 dark:bg-[#1E1F20] dark:hover:border-[#8AB4F8]/40 dark:hover:bg-[#282A2C]"
                  >
                    <span className="font-display text-sm font-medium text-[#111315] dark:text-white">
                      {item.title}
                    </span>
                    <span className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#5F6368] dark:text-[#9AA0A6]">
                      {item.prompt}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
              {activeConversation.messages.map((msg, index) => {
                const isLast = index === activeConversation.messages.length - 1;
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[88%] rounded-3xl bg-[#E9EEF6] px-5 py-3.5 text-[15.5px] leading-relaxed text-[#111315] sm:max-w-[78%] dark:bg-[#282A2C] dark:text-[#E3E3E3]">
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mb-2.5 flex flex-wrap gap-2">
                            {msg.attachments.map((att) =>
                              att.previewUrl ? (
                                <img
                                  key={att.id}
                                  src={att.previewUrl}
                                  alt={att.name}
                                  className="max-h-48 rounded-xl object-cover"
                                />
                              ) : (
                                <div
                                  key={att.id}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-black/8 px-2.5 py-1.5 text-xs dark:bg-white/10"
                                >
                                  <FileText className="h-3.5 w-3.5" />
                                  <span>{att.name}</span>
                                </div>
                              ),
                            )}
                          </div>
                        )}
                        {msg.content && (
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                        )}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex items-start gap-3.5">
                    <div className="mt-1 shrink-0">
                      <HermesLogo
                        size={24}
                        spinning={isStreaming && isLast && !msg.error}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      {msg.error ? (
                        <div className="rounded-2xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                          {msg.error}
                        </div>
                      ) : msg.content ? (
                        <MarkdownRenderer content={msg.content} />
                      ) : (
                        <div className="space-y-2.5 py-1.5">
                          <div className="h-3.5 w-3/4 animate-pulse rounded-full bg-black/8 dark:bg-white/10" />
                          <div className="h-3.5 w-1/2 animate-pulse rounded-full bg-black/6 dark:bg-white/8" />
                        </div>
                      )}

                      {(!isStreaming || !isLast) && (msg.content || msg.error) && (
                        <div className="mt-2 flex items-center gap-1">
                          {msg.content && (
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyMessage(msg.id, msg.content)
                              }
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-2.5 text-xs text-[#5F6368] transition-colors hover:bg-black/5 hover:text-[#111315] dark:text-[#9AA0A6] dark:hover:bg-white/8 dark:hover:text-white"
                            >
                              {copiedMessageId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-[#1A73E8] dark:text-[#8AB4F8]" />
                                  <span>Disalin</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>Salin</span>
                                </>
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRegenerate(msg.id)}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-2.5 text-xs text-[#5F6368] transition-colors hover:bg-black/5 hover:text-[#111315] dark:text-[#9AA0A6] dark:hover:bg-white/8 dark:hover:text-white"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Ulangi</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        {/* Bottom Composer */}
        <div className="pb-safe shrink-0 px-3 pt-2 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <div className="rounded-3xl border border-black/10 bg-[#F0F4F9] px-3 pt-2.5 pb-2 transition-colors focus-within:border-[#4C8DF6]/60 dark:border-white/10 dark:bg-[#1E1F20] dark:focus-within:border-[#8AB4F8]/50">
              {attachments.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-2 px-2">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="relative overflow-hidden rounded-xl border border-black/10 bg-white dark:border-white/10 dark:bg-[#131314]"
                    >
                      {att.previewUrl ? (
                        <img
                          src={att.previewUrl}
                          alt={att.name}
                          className="h-16 w-16 object-cover"
                        />
                      ) : (
                        <div className="flex h-16 items-center px-3 text-xs">
                          {att.name}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) =>
                            prev.filter((a) => a.id !== att.id),
                          )
                        }
                        aria-label={`Hapus ${att.name}`}
                        className="absolute top-1 right-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Tanya Hermes..."
                aria-label="Tulis pesan untuk Hermes"
                className="max-h-[180px] w-full resize-none bg-transparent px-2.5 py-1.5 text-[15.5px] leading-relaxed text-[#111315] placeholder-[#5F6368] outline-none dark:text-[#E3E3E3] dark:placeholder-[#9AA0A6]"
              />

              <div className="mt-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*,.txt,.md,.py,.ts,.tsx,.js,.json,.sh,.conf,.yaml,.yml"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Lampirkan gambar atau berkas teks"
                    title="Lampirkan gambar atau kode"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#444746] transition-colors hover:bg-black/6 dark:text-[#C4C7C5] dark:hover:bg-white/8"
                  >
                    <Paperclip className="h-4.5 w-4.5" />
                  </button>

                  {settings.engineMode === 'relay' && (
                    <button
                      type="button"
                      onClick={cycleThinkingDepth}
                      title="Ubah kedalaman penalaran"
                      className="inline-flex min-h-[36px] items-center rounded-full px-3 text-xs font-medium text-[#444746] transition-colors hover:bg-black/6 whitespace-nowrap dark:text-[#C4C7C5] dark:hover:bg-white/8"
                    >
                      Penalaran: {thinkingLabel}
                    </button>
                  )}
                </div>

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={() => {
                      abortRef.current?.abort();
                      setIsStreaming(false);
                    }}
                    aria-label="Hentikan generasi"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#111315] text-white transition-transform active:scale-95 dark:bg-[#E3E3E3] dark:text-[#131314]"
                  >
                    <Square className="h-4 w-4 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSend()}
                    disabled={!input.trim() && attachments.length === 0}
                    aria-label="Kirim pesan"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#1A73E8] text-white transition-all hover:bg-[#1557B0] active:scale-95 disabled:cursor-not-allowed disabled:bg-black/10 disabled:text-black/30 dark:bg-[#8AB4F8] dark:text-[#131314] dark:hover:bg-[#AECBFA] dark:disabled:bg-white/10 dark:disabled:text-white/30"
                  >
                    <ArrowUp className="h-5 w-5" />
                  </button>
                )}
              </div>
            </div>

            <p className="mt-2 text-center text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
              Hermes dapat membuat kesalahan. Periksa kembali informasi penting.
            </p>
          </div>
        </div>
      </div>

      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Mode Offline — Riwayat lokal tetap tersedia.</span>
        </div>
      )}

      <EngineSettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        settings={settings}
        onSave={setSettings}
      />

      <PlatformGuideModal
        isOpen={guideModalOpen}
        onClose={() => setGuideModalOpen(false)}
      />
    </div>
  );
}

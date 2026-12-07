import React, { useMemo, useState } from 'react';
import {
  Download,
  MessageSquare,
  Moon,
  Plus,
  Search,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { Conversation, HermesSettings } from '../types/chat';

interface SidebarProps {
  isOpen: boolean;
  onCloseMobile: () => void;
  conversations: Conversation[];
  activeId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
  onExportConversation: (id: string) => void;
  onOpenSettings: () => void;
  onOpenPlatformGuide: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  settings: HermesSettings;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onCloseMobile,
  conversations,
  activeId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onExportConversation,
  onOpenSettings,
  onOpenPlatformGuide,
  isDark,
  onToggleTheme,
  settings,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted;
    return sorted.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q)),
    );
  }, [conversations, searchQuery]);

  const content = (
    <div className="flex h-full w-[272px] flex-col border-r border-black/8 bg-[#F0F4F9] dark:border-white/8 dark:bg-[#1E1F20]">
      <div className="flex items-center justify-between px-3 pt-3 pb-2">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex min-h-[44px] flex-1 items-center gap-2.5 rounded-full bg-[#E3E8EE] px-4 py-2 text-sm font-medium text-[#1F1F1F] transition-colors hover:bg-[#D7DFE8] focus-visible:outline-2 focus-visible:outline-[#4C8DF6] whitespace-nowrap dark:bg-[#282A2C] dark:text-[#E3E3E3] dark:hover:bg-[#333537]"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Percakapan baru</span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup sidebar"
          className="ml-2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#5F6368] hover:bg-black/5 lg:hidden dark:text-[#9AA0A6] dark:hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {conversations.length > 0 && (
        <div className="px-3 py-1.5">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#5F6368] dark:text-[#9AA0A6]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari riwayat..."
              aria-label="Cari riwayat percakapan"
              className="min-h-[38px] w-full rounded-full border border-black/8 bg-white/75 pr-3 pl-8 text-xs text-[#1F1F1F] placeholder-[#5F6368] outline-none focus:border-[#4C8DF6] dark:border-white/8 dark:bg-[#131314]/70 dark:text-[#E3E3E3] dark:placeholder-[#9AA0A6]"
            />
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-2 py-2">
        <p className="px-3 pb-1.5 text-xs font-medium text-[#5F6368] dark:text-[#9AA0A6]">
          Riwayat
        </p>

        {filteredConversations.length === 0 ? (
          <p className="px-3 py-4 text-xs text-[#5F6368] dark:text-[#9AA0A6]">
            {conversations.length === 0
              ? 'Belum ada percakapan tersimpan.'
              : 'Tidak ada percakapan yang cocok.'}
          </p>
        ) : (
          <ul className="space-y-0.5">
            {filteredConversations.map((conv) => {
              const isActive = conv.id === activeId;
              return (
                <li key={conv.id} className="group relative flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectConversation(conv.id);
                      onCloseMobile();
                    }}
                    className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-full px-3 pr-16 text-left text-sm transition-colors ${
                      isActive
                        ? 'bg-[#D3E3FD] font-medium text-[#041E49] dark:bg-[#004A77] dark:text-[#C2E7FF]'
                        : 'text-[#1F1F1F] hover:bg-black/5 dark:text-[#E3E3E3] dark:hover:bg-white/6'
                    }`}
                  >
                    <MessageSquare className="h-4 w-4 shrink-0 opacity-70" />
                    <span className="truncate">{conv.title}</span>
                  </button>

                  <div className="absolute right-1.5 flex items-center gap-0.5 opacity-100 lg:opacity-0 lg:transition-opacity lg:group-hover:opacity-100 lg:group-focus-within:opacity-100">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onExportConversation(conv.id);
                      }}
                      title="Ekspor Markdown"
                      aria-label={`Ekspor ${conv.title}`}
                      className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-full text-[#5F6368] hover:bg-black/10 hover:text-[#111315] dark:text-[#9AA0A6] dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteConversation(conv.id);
                      }}
                      title="Hapus percakapan"
                      aria-label={`Hapus ${conv.title}`}
                      className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-full text-[#5F6368] hover:bg-red-500/15 hover:text-red-600 dark:text-[#9AA0A6] dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t border-black/8 p-2 space-y-0.5 dark:border-white/8">
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className="flex min-h-[44px] w-full items-center justify-between rounded-full px-3 text-left text-sm text-[#1F1F1F] transition-colors hover:bg-black/5 dark:text-[#E3E3E3] dark:hover:bg-white/6"
        >
          <span className="flex items-center gap-2.5 truncate">
            <SlidersHorizontal className="h-4 w-4 shrink-0 opacity-75" />
            <span className="truncate">Engine & Model</span>
          </span>
          <span className="ml-2 truncate text-xs text-[#5F6368] dark:text-[#9AA0A6]">
            {settings.engineMode === 'local' ? 'Local Node' : 'Relay'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenPlatformGuide();
            onCloseMobile();
          }}
          className="flex min-h-[44px] w-full items-center gap-2.5 rounded-full px-3 text-left text-sm text-[#1F1F1F] transition-colors hover:bg-black/5 dark:text-[#E3E3E3] dark:hover:bg-white/6"
        >
          <Smartphone className="h-4 w-4 shrink-0 opacity-75" />
          <span className="truncate">Arch Linux & Android</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex min-h-[44px] w-full items-center justify-between rounded-full px-3 text-left text-sm text-[#1F1F1F] transition-colors hover:bg-black/5 dark:text-[#E3E3E3] dark:hover:bg-white/6"
        >
          <span className="flex items-center gap-2.5">
            {isDark ? (
              <Sun className="h-4 w-4 shrink-0 opacity-75" />
            ) : (
              <Moon className="h-4 w-4 shrink-0 opacity-75" />
            )}
            <span>{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:block shrink-0 overflow-hidden transition-[width] duration-200 ease-out ${
          isOpen ? 'w-[272px]' : 'w-0'
        }`}
      >
        {isOpen && content}
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{content}</aside>
        </div>
      )}
    </>
  );
};

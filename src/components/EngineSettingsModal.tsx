import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Server, Sparkles, X, AlertCircle } from 'lucide-react';
import type { HermesSettings, ThinkingDepth } from '../types/chat';

interface EngineSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: HermesSettings;
  onSave: (next: HermesSettings) => void;
}

const ENDPOINT_PRESETS = [
  { label: 'Ollama (Arch)', url: 'http://127.0.0.1:11434/v1', model: 'hermes3:8b' },
  { label: 'llama.cpp', url: 'http://127.0.0.1:8080/v1', model: 'hermes-3' },
  { label: 'vLLM / LocalAI', url: 'http://127.0.0.1:8000/v1', model: 'NousResearch/Hermes-3-Llama-3.1-8B' },
];

export const EngineSettingsModal: React.FC<EngineSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSave,
}) => {
  const [draft, setDraft] = useState<HermesSettings>(settings);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    models?: string[];
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(settings);
      setTestResult(null);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleTestEndpoint = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/hermes/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpointUrl: draft.localEndpointUrl }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        models?: string[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setTestResult({
          ok: false,
          message: data.error || 'Gagal terhubung ke endpoint lokal.',
        });
      } else {
        const list = data.models || [];
        setTestResult({
          ok: true,
          message:
            list.length > 0
              ? `Terhubung (${list.length} model tersedia)`
              : 'Endpoint merespons, siap digunakan.',
          models: list,
        });
        if (list.length > 0 && !list.includes(draft.localModel)) {
          setDraft((prev) => ({ ...prev, localModel: list[0] }));
        }
      }
    } catch {
      setTestResult({
        ok: false,
        message: 'Tidak dapat menjangkau server proxy lokal.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-black/10 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#1E1F20]">
        <div className="flex items-center justify-between border-b border-black/8 pb-4 dark:border-white/8">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111315] dark:text-white">
              Konfigurasi Engine Hermes
            </h2>
            <p className="mt-0.5 text-xs text-[#5F6368] dark:text-[#9AA0A6]">
              Pilih antara relay bawaan atau node lokal di Arch Linux / LAN.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#5F6368] hover:bg-black/5 dark:text-[#9AA0A6] dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <label className="mb-2 block text-xs font-medium text-[#444746] dark:text-[#C4C7C5]">
              Mode Backend
            </label>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F0F4F9] p-1 dark:bg-[#131314]">
              <button
                type="button"
                onClick={() => setDraft({ ...draft, engineMode: 'relay' })}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  draft.engineMode === 'relay'
                    ? 'bg-white text-[#111315] shadow-xs dark:bg-[#282A2C] dark:text-white'
                    : 'text-[#5F6368] hover:text-[#111315] dark:text-[#9AA0A6] dark:hover:text-white'
                }`}
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>Hermes Relay</span>
              </button>
              <button
                type="button"
                onClick={() => setDraft({ ...draft, engineMode: 'local' })}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  draft.engineMode === 'local'
                    ? 'bg-white text-[#111315] shadow-xs dark:bg-[#282A2C] dark:text-white'
                    : 'text-[#5F6368] hover:text-[#111315] dark:text-[#9AA0A6] dark:hover:text-white'
                }`}
              >
                <Server className="h-4 w-4 shrink-0" />
                <span>Node Lokal / LAN</span>
              </button>
            </div>
          </div>

          {draft.engineMode === 'relay' ? (
            <div>
              <label className="mb-2 block text-xs font-medium text-[#444746] dark:text-[#C4C7C5]">
                Kedalaman Penalaran (Thinking)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'low', label: 'Cepat' },
                    { id: 'medium', label: 'Seimbang' },
                    { id: 'high', label: 'Mendalam' },
                  ] as Array<{ id: ThinkingDepth; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, thinkingDepth: item.id })
                    }
                    className={`min-h-[44px] rounded-xl border px-3 text-sm font-medium transition-colors ${
                      draft.thinkingDepth === item.id
                        ? 'border-[#1A73E8] bg-[#E8F0FE] text-[#1A73E8] dark:border-[#8AB4F8] dark:bg-[#004A77]/50 dark:text-[#C2E7FF]'
                        : 'border-black/10 text-[#444746] hover:bg-black/5 dark:border-white/10 dark:text-[#C4C7C5] dark:hover:bg-white/5'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                Menggunakan server relay bawaan sehingga langsung berjalan di Arch Linux maupun Android tanpa setup tambahan.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-medium text-[#444746] dark:text-[#C4C7C5]">
                    URL Endpoint OpenAI-Compatible
                  </label>
                </div>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {ENDPOINT_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          localEndpointUrl: preset.url,
                          localModel: preset.model,
                        })
                      }
                      className="min-h-[32px] rounded-lg border border-black/10 px-2.5 text-xs font-medium text-[#444746] hover:bg-black/5 dark:border-white/10 dark:text-[#C4C7C5] dark:hover:bg-white/8"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="url"
                  value={draft.localEndpointUrl}
                  onChange={(e) =>
                    setDraft({ ...draft, localEndpointUrl: e.target.value })
                  }
                  placeholder="http://127.0.0.1:11434/v1"
                  className="min-h-[44px] w-full rounded-xl border border-black/12 bg-[#FAFAFA] px-3.5 font-mono text-sm text-[#111315] outline-none focus:border-[#4C8DF6] dark:border-white/12 dark:bg-[#131314] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-[#444746] dark:text-[#C4C7C5]">
                  Nama Model Hermes
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={draft.localModel}
                    onChange={(e) =>
                      setDraft({ ...draft, localModel: e.target.value })
                    }
                    placeholder="hermes3:8b"
                    className="min-h-[44px] flex-1 rounded-xl border border-black/12 bg-[#FAFAFA] px-3.5 font-mono text-sm text-[#111315] outline-none focus:border-[#4C8DF6] dark:border-white/12 dark:bg-[#131314] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleTestEndpoint}
                    disabled={testing}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-black/12 px-4 text-xs font-medium text-[#1F1F1F] hover:bg-black/5 disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-white/12 dark:text-[#E3E3E3] dark:hover:bg-white/10"
                  >
                    {testing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : null}
                    <span>Uji Koneksi</span>
                  </button>
                </div>

                {testResult && (
                  <div
                    className={`mt-2.5 flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs ${
                      testResult.ok
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'bg-red-500/10 text-red-700 dark:text-red-300'
                    }`}
                  >
                    {testResult.ok ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p>{testResult.message}</p>
                      {testResult.models && testResult.models.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {testResult.models.slice(0, 8).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({ ...prev, localModel: m }))
                              }
                              className="rounded-md bg-black/8 px-2 py-1 font-mono text-[11px] hover:bg-black/15 dark:bg-white/10 dark:hover:bg-white/20"
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="mb-2 block text-xs font-medium text-[#444746] dark:text-[#C4C7C5]">
              System Instruction
            </label>
            <textarea
              rows={3}
              value={draft.systemInstruction}
              onChange={(e) =>
                setDraft({ ...draft, systemInstruction: e.target.value })
              }
              className="w-full rounded-xl border border-black/12 bg-[#FAFAFA] p-3 text-sm leading-relaxed text-[#111315] outline-none focus:border-[#4C8DF6] dark:border-white/12 dark:bg-[#131314] dark:text-white"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-black/8 pt-4 dark:border-white/8">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-full px-5 text-sm font-medium text-[#5F6368] hover:bg-black/5 dark:text-[#C4C7C5] dark:hover:bg-white/8"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="min-h-[44px] rounded-full bg-[#1A73E8] px-6 text-sm font-medium text-white hover:bg-[#1557B0] dark:bg-[#8AB4F8] dark:text-[#131314] dark:hover:bg-[#AECBFA]"
          >
            Simpan
          </button>
        </div>
      </div>
    </div>
  );
};

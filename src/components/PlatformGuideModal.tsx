import React, { useState } from 'react';
import { Check, Copy, Download, Laptop, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PlatformGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ARCH_DESKTOP_FILE = `[Desktop Entry]
Name=Hermes
Comment=Minimalist Gemini-style GUI for Hermes
Exec=chromium --app=http://localhost:3000 --ozone-platform=wayland --class=HermesGUI
Terminal=false
Type=Application
Categories=Utility;Network;
StartupWMClass=HermesGUI
`;

const ARCH_SYSTEMD_UNIT = `[Unit]
Description=Hermes Minimalist GUI Server
After=network.target

[Service]
Type=simple
WorkingDirectory=%h/hermes-gui
ExecStart=/usr/bin/npm start
Restart=on-failure
Environment=NODE_ENV=production
Environment=PORT=3000

[Install]
WantedBy=default.target`;

const CopySnippet: React.FC<{ title: string; code: string }> = ({
  title,
  code,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-black/10 bg-[#F4F6F8] dark:border-white/10 dark:bg-[#131314]">
      <div className="flex items-center justify-between border-b border-black/6 px-3.5 py-2 text-xs text-[#5F6368] dark:border-white/6 dark:text-[#9AA0A6]">
        <span className="font-medium">{title}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[28px] items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[#444746] hover:bg-black/5 dark:text-[#C4C7C5] dark:hover:bg-white/10"
        >
          {copied ? (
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
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-[#1F1F1F] dark:text-[#E3E3E3]">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export const PlatformGuideModal: React.FC<PlatformGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'arch' | 'android'>('arch');
  const { isInstallable, isInstalled, install } = usePWAInstall();

  if (!isOpen) return null;

  const handleDownloadDesktopFile = () => {
    const blob = new Blob([ARCH_DESKTOP_FILE], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hermes.desktop';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-black/10 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#1E1F20]">
        <div className="flex items-center justify-between border-b border-black/8 pb-4 dark:border-white/8">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111315] dark:text-white">
              Jalankan di Arch Linux & Android
            </h2>
            <p className="mt-0.5 text-xs text-[#5F6368] dark:text-[#9AA0A6]">
              Aplikasi ini dibangun sebagai PWA lintas-platform dengan mode native window.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#5F6368] hover:bg-black/5 dark:text-[#9AA0A6] dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-[#F0F4F9] p-1 dark:bg-[#131314]">
          <button
            type="button"
            onClick={() => setActiveTab('arch')}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'arch'
                ? 'bg-white text-[#111315] shadow-xs dark:bg-[#282A2C] dark:text-white'
                : 'text-[#5F6368] hover:text-[#111315] dark:text-[#9AA0A6] dark:hover:text-white'
            }`}
          >
            <Laptop className="h-4 w-4 shrink-0" />
            <span>Arch Linux</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('android')}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'android'
                ? 'bg-white text-[#111315] shadow-xs dark:bg-[#282A2C] dark:text-white'
                : 'text-[#5F6368] hover:text-[#111315] dark:text-[#9AA0A6] dark:hover:text-white'
            }`}
          >
            <Smartphone className="h-4 w-4 shrink-0" />
            <span>Android</span>
          </button>
        </div>

        {activeTab === 'arch' ? (
          <div className="mt-5 space-y-4 text-sm text-[#444746] dark:text-[#C4C7C5]">
            <p className="leading-relaxed">
              Jalankan sebagai jendela desktop minimalis tanpa toolbar browser (mendukung Wayland / Hyprland / Sway / GNOME / KDE) dan sambungkan langsung ke Ollama atau llama.cpp lokal.
            </p>

            <CopySnippet
              title="1. Jalankan server produksi lokal + Ollama CORS/LAN"
              code={`# Build & jalankan Hermes GUI\nnpm install && npm run build && NODE_ENV=production npm start\n\n# Opsional: jalankan model Hermes di Arch\nollama pull hermes3:8b\nOLLAMA_HOST=0.0.0.0:11434 ollama serve`}
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#111315] dark:text-white">
                  2. Launcher Desktop (~/.local/share/applications/hermes.desktop)
                </span>
                <button
                  type="button"
                  onClick={handleDownloadDesktopFile}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#E8F0FE] px-3 text-xs font-medium text-[#1A73E8] hover:bg-[#D2E3FC] dark:bg-[#004A77] dark:text-[#C2E7FF]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Unduh .desktop</span>
                </button>
              </div>
              <CopySnippet title="hermes.desktop" code={ARCH_DESKTOP_FILE} />
            </div>

            <CopySnippet
              title="3. Opsional: systemd user service (~/.config/systemd/user/hermes-gui.service)"
              code={ARCH_SYSTEMD_UNIT}
            />
          </div>
        ) : (
          <div className="mt-5 space-y-4 text-sm text-[#444746] dark:text-[#C4C7C5]">
            <p className="leading-relaxed">
              Di Android, Hermes berjalan sebagai <strong>Standalone PWA</strong> dengan layar penuh tanpa address bar, tombol sentuh 44px+, dan dukungan offline shell.
            </p>

            {isInstallable && !isInstalled && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#1A73E8]/25 bg-[#E8F0FE]/60 p-4 dark:border-[#8AB4F8]/25 dark:bg-[#004A77]/30">
                <div>
                  <p className="font-medium text-[#111315] dark:text-white">
                    Siap dipasang di perangkat ini
                  </p>
                  <p className="mt-0.5 text-xs text-[#444746] dark:text-[#C4C7C5]">
                    Tambahkan Hermes ke layar utama Android.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={install}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1A73E8] px-4 text-xs font-medium text-white whitespace-nowrap shrink-0 dark:bg-[#8AB4F8] dark:text-[#131314]"
                >
                  <Download className="h-4 w-4" />
                  <span>Install App</span>
                </button>
              </div>
            )}

            <div className="space-y-2 rounded-xl border border-black/10 p-4 dark:border-white/10">
              <p className="font-medium text-[#111315] dark:text-white">
                Cara pasang di Android (Chrome / Brave / Vanadium)
              </p>
              <ol className="list-decimal space-y-1.5 pl-5 text-xs leading-relaxed">
                <li>Buka URL aplikasi ini di Chrome/Brave Android.</li>
                <li>Ketuk tombol <strong>Install App</strong> di bilah atas atau menu <strong>⋮ → Install app / Add to Home screen</strong>.</li>
                <li>Buka ikon <strong>Hermes</strong> dari app drawer untuk tampilan layar penuh.</li>
              </ol>
            </div>

            <CopySnippet
              title="Opsional: Hubungkan Android ke node Hermes di Arch Linux via Tailscale / Wi-Fi"
              code={`# Di Arch Linux (pastikan firewall mengizinkan port 3000 & 11434):\n# Buka Engine & Model -> Node Lokal / LAN -> isi:\nhttp://<ip-tailscale-atau-lan-arch>:11434/v1\n\n# Atau jalankan server langsung di Termux Android:\npkg install nodejs-lts\nnpm install && npm run build && NODE_ENV=production npm start`}
            />
          </div>
        )}
      </div>
    </div>
  );
};

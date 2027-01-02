import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCw, WifiOff, RefreshCw, Gamepad2 } from 'lucide-react';
import type { NetworkErrorCode } from '../hooks/useOnlineStatus';

interface OfflinePageProps {
  errorCode?: NetworkErrorCode;
  targetUrl?: string;
  connectionType?: string;
  locale?: 'en' | 'id';
  message?: string;
  onRetry: () => void;
}

const COPY = {
  en: {
    disconnectedTitle: 'No internet',
    networkChangedTitle: 'Your connection was interrupted',
    failedTitle: "This site can't be reached",
    disconnectedDesc: 'You appear to be offline. Fogser will reload automatically once your signal returns.',
    networkChangedDesc: 'A network change was detected (for example switching Wi-Fi and mobile data).',
    failedDesc: 'Fogser could not establish a connection to the requested page or search gateway.',
    tryHeading: 'Try:',
    tipsDisconnected: [
      'Checking your Wi-Fi, mobile data, or network cables',
      'Turning off Airplane mode if enabled',
      'Moving closer to your router or restarting your modem',
    ],
    tipsChanged: [
      'Waiting a moment while your device stabilizes on the new network',
      'Checking your VPN or proxy connection',
      'Reloading the page once connected',
    ],
    reload: 'Reload',
    details: 'Details',
    hideDetails: 'Hide details',
    playGame: 'Play Signal Run',
    stopGame: 'Hide game',
    gameHint: 'Press Space or tap to jump over signal drops',
    gameOver: 'Signal lost — press Space or tap to restart',
    score: 'Score',
    best: 'Best',
    statusLabel: 'Connection status',
    targetLabel: 'Requested URL',
    codeLabel: 'Error code',
  },
  id: {
    disconnectedTitle: 'Tidak ada koneksi internet',
    networkChangedTitle: 'Koneksi jaringan terputus sementara',
    failedTitle: 'Halaman ini tidak dapat dijangkau',
    disconnectedDesc: 'Perangkat Anda sedang offline. Fogser akan otomatis memuat ulang saat sinyal kembali.',
    networkChangedDesc: 'Terdeteksi perubahan jaringan (misalnya berpindah antara Wi-Fi dan data seluler).',
    failedDesc: 'Fogser gagal terhubung ke halaman atau server pencarian yang diminta.',
    tryHeading: 'Coba langkah berikut:',
    tipsDisconnected: [
      'Periksa koneksi Wi-Fi, data seluler, atau kabel jaringan Anda',
      'Pastikan mode Pesawat tidak sedang aktif',
      'Dekatkan perangkat ke router atau mulai ulang modem',
    ],
    tipsChanged: [
      'Tunggu beberapa detik sampai jaringan baru stabil',
      'Periksa pengaturan VPN atau proxy Anda',
      'Muat ulang halaman setelah koneksi tersambung',
    ],
    reload: 'Muat ulang',
    details: 'Detail',
    hideDetails: 'Sembunyikan detail',
    playGame: 'Main Signal Run',
    stopGame: 'Tutup game',
    gameHint: 'Tekan Spasi atau ketuk untuk melompati hambatan sinyal',
    gameOver: 'Sinyal terputus — tekan Spasi atau ketuk untuk ulang',
    score: 'Skor',
    best: 'Terbaik',
    statusLabel: 'Status koneksi',
    targetLabel: 'URL tujuan',
    codeLabel: 'Kode error',
  },
} as const;

export function OfflinePage({
  errorCode = 'ERR_INTERNET_DISCONNECTED',
  targetUrl,
  connectionType = 'offline',
  locale = 'en',
  message,
  onRetry,
}: OfflinePageProps) {
  const t = COPY[locale];
  const [showDetails, setShowDetails] = useState(false);
  const [showGame, setShowGame] = useState(false);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem('fogser_offline_best_v1') || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [gameOver, setGameOver] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    running: true,
    y: 0,
    vy: 0,
    speed: 4.6,
    score: 0,
    obstacles: [] as Array<{ x: number; w: number; h: number }>,
    spawnTimer: 55,
  });

  const resetGame = useCallback(() => {
    stateRef.current = {
      running: true,
      y: 0,
      vy: 0,
      speed: 4.6,
      score: 0,
      obstacles: [],
      spawnTimer: 55,
    };
    setScore(0);
    setGameOver(false);
  }, []);

  const triggerJump = useCallback(() => {
    const s = stateRef.current;
    if (!s.running) {
      resetGame();
      return;
    }
    if (s.y <= 0.5) {
      s.vy = 10.6;
    }
  }, [resetGame]);

  useEffect(() => {
    if (!showGame) return;
    resetGame();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        triggerJump();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) {
      return () => window.removeEventListener('keydown', onKeyDown);
    }

    let rafId = 0;
    const groundY = 112;
    const playerX = 48;
    const playerSize = 18;

    const loop = () => {
      const s = stateRef.current;
      const isDark = document.documentElement.classList.contains('dark');
      const fg = isDark ? '#e5e7eb' : '#18181b';
      const muted = isDark ? '#52525b' : '#a1a1aa';
      const bg = isDark ? '#14161a' : '#f4f4f5';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Ground line
      ctx.strokeStyle = muted;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(canvas.width, groundY);
      ctx.stroke();

      if (s.running) {
        s.vy -= 0.58;
        s.y = Math.max(0, s.y + s.vy);
        if (s.y === 0) s.vy = 0;

        s.spawnTimer -= 1;
        if (s.spawnTimer <= 0) {
          const h = 16 + Math.floor(Math.random() * 18);
          const w = 10 + Math.floor(Math.random() * 8);
          s.obstacles.push({ x: canvas.width + 10, w, h });
          s.spawnTimer = Math.max(38, Math.floor(66 - s.speed * 2 + Math.random() * 34));
        }

        s.speed = Math.min(9.5, 4.6 + s.score * 0.008);
        s.score += 0.12;

        const nextObstacles: Array<{ x: number; w: number; h: number }> = [];
        for (const obs of s.obstacles) {
          obs.x -= s.speed;
          if (obs.x + obs.w > 0) {
            nextObstacles.push(obs);
          }
          // Collision check
          const pyTop = groundY - playerSize - s.y;
          const pyBottom = groundY - s.y;
          const obsTop = groundY - obs.h;
          const hitX = playerX + playerSize - 3 > obs.x && playerX + 3 < obs.x + obs.w;
          const hitY = pyBottom > obsTop + 2 && pyTop < groundY;
          if (hitX && hitY) {
            s.running = false;
            const finalScore = Math.floor(s.score);
            setGameOver(true);
            setScore(finalScore);
            setBest((prev) => {
              const nextBest = Math.max(prev, finalScore);
              try {
                window.localStorage.setItem('fogser_offline_best_v1', String(nextBest));
              } catch {
                // Ignore storage errors
              }
              return nextBest;
            });
          }
        }
        s.obstacles = nextObstacles;

        if (Math.floor(s.score) !== score) {
          setScore(Math.floor(s.score));
        }
      }

      // Draw obstacles (broken signal towers)
      ctx.fillStyle = fg;
      for (const obs of s.obstacles) {
        ctx.fillRect(obs.x, groundY - obs.h, obs.w, obs.h);
        ctx.fillRect(obs.x - 2, groundY - obs.h, obs.w + 4, 3);
      }

      // Draw player (minimal rounded Fogser node)
      const py = groundY - playerSize - s.y;
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.roundRect(playerX, py, playerSize, playerSize, 4);
      ctx.fill();
      ctx.fillStyle = bg;
      ctx.fillRect(playerX + 5, py + 5, 8, 2.5);
      ctx.fillRect(playerX + 5, py + 10, 5, 2.5);

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showGame, resetGame, triggerJump]);

  const title =
    errorCode === 'ERR_NETWORK_CHANGED'
      ? t.networkChangedTitle
      : errorCode === 'ERR_INTERNET_DISCONNECTED'
      ? t.disconnectedTitle
      : t.failedTitle;

  const description =
    message ||
    (errorCode === 'ERR_NETWORK_CHANGED'
      ? t.networkChangedDesc
      : errorCode === 'ERR_INTERNET_DISCONNECTED'
      ? t.disconnectedDesc
      : t.failedDesc);

  const tips = errorCode === 'ERR_NETWORK_CHANGED' ? t.tipsChanged : t.tipsDisconnected;

  return (
    <div className="h-full w-full overflow-y-auto bg-[var(--bg-viewport)] text-[var(--text-primary)] flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-[560px]">
        <div className="mb-6 flex items-center gap-3">
          <div className="w-14 h-14 rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)]">
            {errorCode === 'ERR_NETWORK_CHANGED' ? (
              <RefreshCw className="w-7 h-7" strokeWidth={1.7} />
            ) : (
              <WifiOff className="w-7 h-7" strokeWidth={1.7} />
            )}
          </div>
          <span className="font-mono text-[11.5px] px-2.5 py-1 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
            {errorCode}
          </span>
        </div>

        <h1 className="text-[26px] sm:text-[28px] font-semibold tracking-[-0.025em] leading-tight text-[var(--text-primary)]">
          {title}
        </h1>
        <p className="mt-2.5 text-[14.5px] text-[var(--text-secondary)] leading-[1.6]">
          {description}
        </p>

        <div className="mt-5 text-[13.5px] text-[var(--text-secondary)]">
          <p className="font-medium text-[var(--text-primary)] mb-2">{t.tryHeading}</p>
          <ul className="space-y-1.5 list-disc list-inside text-[var(--text-secondary)]">
            {tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRetry}
            className="h-9 px-5 rounded-[8px] bg-[var(--accent)] hover:opacity-90 text-[#111318] text-[13px] font-semibold inline-flex items-center gap-2 transition-opacity cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>{t.reload}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDetails((v) => !v)}
            className="h-9 px-4 rounded-[8px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>{showDetails ? t.hideDetails : t.details}</span>
            {showDetails ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowGame((v) => !v)}
            className="h-9 px-4 rounded-[8px] border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>{showGame ? t.stopGame : t.playGame}</span>
          </button>
        </div>

        {showDetails && (
          <div className="mt-5 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 text-[12.5px] space-y-2">
            <div className="flex items-start justify-between gap-4">
              <span className="text-[var(--text-muted)] shrink-0">{t.codeLabel}</span>
              <span className="font-mono text-[var(--text-primary)] text-right">{errorCode}</span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <span className="text-[var(--text-muted)] shrink-0">{t.statusLabel}</span>
              <span className="text-[var(--text-primary)] text-right">{connectionType}</span>
            </div>
            {targetUrl && (
              <div className="flex items-start justify-between gap-4">
                <span className="text-[var(--text-muted)] shrink-0">{t.targetLabel}</span>
                <span className="font-mono text-[var(--text-secondary)] truncate text-right max-w-[320px]">
                  {targetUrl}
                </span>
              </div>
            )}
          </div>
        )}

        {showGame && (
          <div className="mt-6 rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3.5">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-muted)] mb-2">
              <span>{gameOver ? t.gameOver : t.gameHint}</span>
              <span className="font-mono tabular-nums text-[var(--text-primary)]">
                {t.score}: {score} · {t.best}: {best}
              </span>
            </div>
            <canvas
              ref={canvasRef}
              width={520}
              height={136}
              onClick={triggerJump}
              className="w-full h-[136px] rounded-[8px] border border-[var(--border-hairline)] cursor-pointer block"
            />
          </div>
        )}
      </div>
    </div>
  );
}

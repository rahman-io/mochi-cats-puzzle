import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Calendar,
  Check,
  Clock,
  Download,
  Heart,
  HelpCircle,
  Lightbulb,
  Maximize2,
  Menu,
  RotateCcw,
  Sparkles,
  Star,
  Undo2,
  Volume2,
  VolumeX,
  X as XIcon,
  Zap,
} from 'lucide-react';
import { CatdokuScene } from './game/CatdokuScene';
import { GameSnapshot } from './game/types';
import { usePWAInstall } from './hooks/usePWAInstall';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/** Minimal outlined cat-head icon matching the reference component sheet */
function CatOutlineIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M8.5 13L7 4.5C7 3.7 7.9 3.3 8.5 3.8L14 8.2C15.3 7.8 16.6 7.6 18 7.6C19.4 7.6 20.7 7.8 22 8.2L27.5 3.8C28.1 3.3 29 3.7 29 4.5L27.5 13C29.4 14.9 30.5 17.3 30.5 19.8C30.5 24.8 25.1 28.4 18 28.4C10.9 28.4 5.5 24.8 5.5 19.8C5.5 17.3 6.6 14.9 8.5 13Z"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path d="M2.5 18.8H7.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M3 22.8L7.8 21.8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M33.5 18.8H28.8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M33 22.8L28.2 21.8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/** Cozy warm amber flame icon matching the reference component sheet */
function FlameIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M14.6 2.5C14.6 2.5 20.8 7.8 22.2 14.2C23.5 20.2 19.8 27.5 14 27.5C8.2 27.5 4.8 22.2 5.6 16.5C6.1 13.1 8.4 10.6 8.4 10.6C8.4 10.6 8.2 14.1 10.4 15.1C9.8 11.4 11.4 6.1 14.6 2.5Z"
        fill="#F4A84E"
        stroke="#DF862F"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M14.2 13.5C14.2 13.5 17.5 16.8 17.6 20.4C17.7 23.1 16.1 25.1 14 25.1C11.9 25.1 10.3 23.2 10.5 20.7C10.6 18.2 12.6 15.6 14.2 13.5Z"
        fill="#FCE38A"
      />
    </svg>
  );
}

/** Subtle paw-print mark icon */
function PawIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="currentColor" className={className} aria-hidden="true">
      <ellipse cx="14" cy="18.2" rx="5.8" ry="4.4" />
      <ellipse cx="7.2" cy="12.5" rx="2.2" ry="2.8" transform="rotate(-24 7.2 12.5)" />
      <ellipse cx="11.4" cy="8.2" rx="2.2" ry="3.1" transform="rotate(-8 11.4 8.2)" />
      <ellipse cx="16.6" cy="8.2" rx="2.2" ry="3.1" transform="rotate(8 16.6 8.2)" />
      <ellipse cx="20.8" cy="12.5" rx="2.2" ry="2.8" transform="rotate(24 20.8 12.5)" />
    </svg>
  );
}

/** Cute warm ceramic cartoon pointing hand — fingertip aligned near (10, 6) */
function PointingHandIcon({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      style={{ filter: 'drop-shadow(0 6px 10px rgba(89, 74, 62, 0.3))' }}
      aria-hidden="true"
    >
      {/* Rounded palm + pointing index + tucked fingers */}
      <path
        d="M11.5 8.5C13.8 6.5 17.5 6.9 19.3 9.3L28.5 22C29.8 19.7 32.8 19.1 35 20.6C36.5 21.6 37.3 23.1 37.6 24.7C39.2 23.6 41.5 23.7 43.1 25C44.4 26.1 45 27.6 45 29.2C46.8 28.4 49 28.9 50.3 30.5C52 32.6 52.3 35.8 51.2 38.9C49.6 43.6 46.8 48.2 42.3 51.2C36.8 54.9 29.5 54.7 24.2 50.8C20.2 47.9 17.3 43.8 15.1 39.2C13.6 36.1 14.3 32.6 17.1 30.9C18.3 30.1 19.7 29.9 21 30.1L10.3 15.9C8.6 13.5 9.1 10.4 11.5 8.5Z"
        fill="#FFF5EA"
        stroke="#594A3E"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Warm peach shading inside palm */}
      <path
        d="M25.5 34C27.5 31.8 32 31.4 35.2 33.4C38.6 35.5 40.6 39.6 39.5 43.8C38.4 48 34.4 50.6 30.1 50.1C26.2 49.6 23.2 46.9 22 43.1C21.2 40.4 22.8 36.8 25.5 34Z"
        fill="#F6D4BD"
        opacity="0.7"
      />
      {/* Soft fingertip nail sheen */}
      <ellipse
        cx="13.8"
        cy="12.2"
        rx="2.3"
        ry="1.7"
        transform="rotate(-38 13.8 12.2)"
        fill="#F5BFA6"
      />
      {/* Tucked finger creases */}
      <path
        d="M28.5 22L31.4 26.8M37.6 24.7L39.6 29.4M45 29.2L45.9 33.5"
        stroke="#594A3E"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Cozy ivory wrist cuff hint */}
      <path
        d="M32.8 49.4C37.2 48.2 41.2 45.6 44.1 42"
        stroke="#D7B299"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.75"
      />
    </svg>
  );
}

/** Mini visual rule diagrams for zero-confusion Cara Main card */
function MiniRuleGrid({ type }: { type: 'row' | 'col' | 'color' | 'touch' }) {
  if (type === 'row') {
    return (
      <div className="grid grid-cols-3 gap-1 w-14 shrink-0">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-4 rounded-[4px] bg-[#EED278] flex items-center justify-center text-[9px] font-bold text-[#6B5748]"
          >
            {i === 0 ? '●' : '×'}
          </div>
        ))}
      </div>
    );
  }
  if (type === 'col') {
    return (
      <div className="grid grid-cols-1 gap-1 w-5 mx-4 shrink-0">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-4 rounded-[4px] bg-[#9BBFD9] flex items-center justify-center text-[9px] font-bold text-[#355269]"
          >
            {i === 1 ? '●' : '×'}
          </div>
        ))}
      </div>
    );
  }
  if (type === 'color') {
    return (
      <div className="grid grid-cols-2 gap-1 w-10 mx-2 shrink-0">
        <div className="h-4 rounded-[4px] bg-[#B2CB8C] flex items-center justify-center text-[9px] font-bold text-[#425B28]">
          ●
        </div>
        <div className="h-4 rounded-[4px] bg-[#B2CB8C] flex items-center justify-center text-[9px] font-bold text-[#425B28]">
          ×
        </div>
        <div className="h-4 rounded-[4px] bg-[#EBA58E] flex items-center justify-center text-[9px] font-bold text-[#7D4030]">
          ×
        </div>
        <div className="h-4 rounded-[4px] bg-[#EBA58E] flex items-center justify-center text-[9px] font-bold text-[#7D4030]">
          ●
        </div>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-1 w-10 mx-2 shrink-0">
      <div className="h-4 rounded-[4px] bg-[#F2C3BD] border border-[#D97469] flex items-center justify-center text-[9px] font-bold text-[#A34239]">
        ●
      </div>
      <div className="h-4 rounded-[4px] bg-[#E8DFD5] flex items-center justify-center text-[9px] font-bold text-[#9C8B7D]">
        ×
      </div>
      <div className="h-4 rounded-[4px] bg-[#E8DFD5] flex items-center justify-center text-[9px] font-bold text-[#9C8B7D]">
        ×
      </div>
      <div className="h-4 rounded-[4px] bg-[#F2C3BD] border border-[#D97469] flex items-center justify-center text-[9px] font-bold text-[#A34239]">
        ●
      </div>
    </div>
  );
}

const INITIAL_SNAPSHOT: GameSnapshot = {
  levelId: 1,
  size: 6,
  difficulty: 'Cozy',
  remainingCats: 2,
  totalCats: 6,
  lives: 3,
  maxLives: 3,
  streak: 0,
  conflicts: 0,
  canUndo: false,
  solved: false,
  lost: false,
  lostReason: null,
  mode: 'cat',
  timerMode: 'relaxed',
  isDaily: false,
  dailyCompletedToday: false,
  dailyDateLabel: '',
  elapsedSeconds: 0,
  timeLimitSeconds: 45,
  remainingSeconds: 45,
  bestTimeSeconds: null,
  bestStars: {},
  earnedStars: 0,
  isNewBestTime: false,
  autoX: true,
  soundEnabled: true,
  completedLevels: [],
  hintMessage: null,
  statusMessage: null,
  statusTone: 'info',
  tutorialStep: 0,
  tutorialText: null,
  cameraView: 'cozy3d',
  lastErrorKey: 0,
};

const QUICK_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CatdokuScene | null>(null);
  const fingerRef = useRef<HTMLDivElement | null>(null);
  const [snap, setSnap] = useState<GameSnapshot>(INITIAL_SNAPSHOT);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [showLevels, setShowLevels] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showIOSInstall, setShowIOSInstall] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new CatdokuScene(el, (nextSnap) => {
      setSnap(nextSnap);
    });
    engine.setTutorialAnchorHandler((x, y, visible) => {
      const node = fingerRef.current;
      if (!node) return;
      if (visible) {
        node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        node.style.opacity = '1';
      } else {
        node.style.opacity = '0';
      }
    });
    sceneRef.current = engine;
    return () => {
      engine.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Pause active timer while reading Cara Main or choosing levels/modes
  useEffect(() => {
    sceneRef.current?.setPaused(showHelp || showLevels);
  }, [showHelp, showLevels]);

  // Keyboard shortcuts for desktop testing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = sceneRef.current;
      if (!engine) return;
      if (e.key === 'h' || e.key === 'H') {
        setHudCollapsed((v) => !v);
      } else if (e.key === 'z' || e.key === 'Z') {
        engine.undo();
      } else if (e.key === 'x' || e.key === 'X') {
        engine.setMode(snap.mode === 'x' ? 'cat' : 'x');
      } else if (e.key === 'r' || e.key === 'R') {
        engine.resetLevel();
      } else if (e.key === '?') {
        setShowHelp((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [snap.mode]);

  const statusColor =
    snap.statusTone === 'warn'
      ? 'text-[#C44D40]'
      : snap.statusTone === 'good'
        ? 'text-[#5C873E]'
        : 'text-[#B57B2E]';

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#EADFCE]">
      {/* Dedicated full-bleed 3D WebGL viewport */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top Safe-Area HUD Pill: Cats · Hearts · Timer · Streak (single line even on 320px phones) */}
      <div className="safe-top pointer-events-none fixed top-0 inset-x-0 z-10 flex flex-col items-center gap-1.5 px-2">
        <div className="ceramic-surface pointer-events-auto flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full max-w-[96vw] whitespace-nowrap shrink-0">
          {/* Cats remaining */}
          <div className="flex items-center gap-1 text-[#594A3E]" title="Sisa kucing">
            <CatOutlineIcon className="w-5 h-5 sm:w-6 sm:h-6" />
            <span className="font-display text-lg sm:text-xl font-semibold leading-none tabular-nums">
              {snap.remainingCats}
            </span>
          </div>

          <span className="w-px h-4 bg-[#CBBBA9]/70" aria-hidden="true" />

          {/* 3 Heart Lives */}
          <div className="flex items-center gap-0.5 sm:gap-1" title={`Nyawa: ${snap.lives}/${snap.maxLives}`}>
            {Array.from({ length: snap.maxLives }, (_, i) => {
              const filled = i < snap.lives;
              return (
                <Heart
                  key={i}
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-all duration-200 ${
                    filled
                      ? 'fill-[#E67A73] text-[#D15C55]'
                      : 'fill-transparent text-[#CBBBA9]'
                  }`}
                />
              );
            })}
          </div>

          <span className="w-px h-4 bg-[#CBBBA9]/70" aria-hidden="true" />

          {/* Stopwatch / Countdown button (opens mode & level picker) */}
          <button
            type="button"
            onClick={() => {
              setShowLevels((v) => !v);
              setShowHelp(false);
            }}
            className={`flex items-center gap-1 font-display text-sm sm:text-base font-semibold leading-none tabular-nums cursor-pointer ${
              snap.timerMode === 'timed' && snap.remainingSeconds <= 15 && !snap.solved
                ? 'text-[#D15C55]'
                : snap.timerMode === 'timed'
                  ? 'text-[#C97B2E]'
                  : 'text-[#594A3E]'
            }`}
            title={
              snap.timerMode === 'timed'
                ? 'Mode Cepat — ketuk untuk ganti mode'
                : 'Stopwatch — ketuk untuk ganti mode'
            }
            aria-label={
              snap.timerMode === 'timed'
                ? `Sisa waktu ${formatClock(snap.remainingSeconds)}`
                : `Waktu ${formatClock(snap.elapsedSeconds)}`
            }
          >
            {snap.timerMode === 'timed' ? (
              <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            ) : (
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#8E7D6F]" />
            )}
            <span>
              {snap.timerMode === 'timed'
                ? formatClock(snap.remainingSeconds)
                : formatClock(snap.elapsedSeconds)}
            </span>
          </button>

          <span className="w-px h-4 bg-[#CBBBA9]/70" aria-hidden="true" />

          {/* Win Streak */}
          <div className="flex items-center gap-0.5 sm:gap-1 text-[#594A3E]" title="Rekor beruntun">
            <FlameIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="font-display text-sm sm:text-base font-semibold leading-none tabular-nums text-[#C97B2E]">
              {snap.streak}
            </span>
          </div>
        </div>

        {/* Sleek countdown progress bar for Mode Cepat */}
        {snap.timerMode === 'timed' && !snap.solved && (
          <div className="w-[min(248px,70vw)] h-1.5 rounded-full bg-[#D9CBB9]/70 overflow-hidden shadow-inner">
            <div
              className={`h-full w-full origin-left rounded-full transition-transform duration-300 ${
                snap.remainingSeconds <= 15 ? 'bg-[#D95F57]' : 'bg-[#E9A64C]'
              }`}
              style={{
                transform: `scaleX(${Math.max(
                  0,
                  Math.min(1, snap.remainingSeconds / Math.max(1, snap.timeLimitSeconds)),
                )})`,
              }}
            />
          </div>
        )}

        {/* Clean 1-line metadata / live feedback / Level 1 tutorial instruction */}
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-[#6B5B4D] text-center max-w-[340px] sm:max-w-lg">
          {snap.statusMessage && snap.statusTone === 'warn' ? (
            <span className={`font-semibold ${statusColor}`}>{snap.statusMessage}</span>
          ) : snap.tutorialText && !showHelp && !showLevels ? (
            <span className="ceramic-surface px-3 py-1 rounded-full text-[11px] font-semibold text-[#594A3E] border-[#DFB274]/60">
              {snap.tutorialText}
            </span>
          ) : snap.statusMessage ? (
            <span className={`font-semibold ${statusColor}`}>{snap.statusMessage}</span>
          ) : snap.hintMessage ? (
            <span className="font-semibold text-[#B57B2E]">{snap.hintMessage}</span>
          ) : (
            <>
              <span>{snap.isDaily ? `Harian ${snap.dailyDateLabel}` : `Lv ${snap.levelId}`}</span>
              <span aria-hidden="true">·</span>
              <span>
                {snap.size}×{snap.size}
              </span>
              {snap.bestTimeSeconds !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Terbaik {formatClock(snap.bestTimeSeconds)}</span>
                </>
              )}
              {!isOnline && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#9E7538]">Offline</span>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Interactive Level 1 Pointing Finger Tutorial Overlay (60fps ref-driven, zero React re-renders) */}
      <div
        ref={fingerRef}
        className={`pointer-events-none fixed top-0 left-0 z-10 transition-opacity duration-200 will-change-transform ${
          snap.tutorialStep === 0 || snap.solved || snap.lost || showHelp || showLevels || hudCollapsed
            ? 'invisible'
            : 'visible'
        }`}
        style={{ opacity: 0, transform: 'translate3d(-999px, -999px, 0)' }}
        aria-hidden="true"
      >
        {/* Expanding golden tap ripples centered right on the 3D tile */}
        <div className="tutorial-ripple absolute left-0 top-0 w-12 h-12 rounded-full border-[3px] border-[#F0A842] bg-[#FFE69A]/25" />
        <div className="tutorial-ripple-2 absolute left-0 top-0 w-12 h-12 rounded-full border-2 border-[#FFF8E2]" />
        {/* Tiny tap label positioned cleanly above the fingertip */}
        <div className="absolute -left-9 -top-9 whitespace-nowrap rounded-full bg-[#6B5748] px-2.5 py-0.5 text-[10px] font-display font-semibold text-[#FFFBF4] shadow-md">
          Ketuk sini!
        </div>
        {/* Animated cute pointing hand whose fingertip points directly into (0, 0) */}
        <div className="tutorial-finger-bob relative -left-[10px] -top-[4px]">
          <PointingHandIcon className="w-12 h-12 sm:w-14 sm:h-14" />
        </div>
      </div>

      {/* Visual How-To-Play & Mobile Install Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#594A3E]/25 px-4">
          <div className="ceramic-surface rounded-3xl p-5 w-[min(344px,92vw)] flex flex-col gap-3.5 max-h-[86dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#594A3E]">
                Cara Main
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowHelp(false);
                  setShowIOSInstall(false);
                }}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#8E7D6F] hover:text-[#594A3E] cursor-pointer"
                aria-label="Tutup panduan"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col gap-2.5 text-xs text-[#594A3E]">
              <div className="flex items-center gap-3">
                <MiniRuleGrid type="row" />
                <span>Maksimal <strong>1 kucing</strong> di setiap baris.</span>
              </div>
              <div className="flex items-center gap-3">
                <MiniRuleGrid type="col" />
                <span>Maksimal <strong>1 kucing</strong> di setiap kolom.</span>
              </div>
              <div className="flex items-center gap-3">
                <MiniRuleGrid type="color" />
                <span>Maksimal <strong>1 kucing</strong> di setiap warna.</span>
              </div>
              <div className="flex items-center gap-3">
                <MiniRuleGrid type="touch" />
                <span><strong>Jangan bersentuhan</strong> (termasuk diagonal).</span>
              </div>
            </div>

            <div className="border-t border-[#D8CBBC] pt-3 flex flex-col gap-1.5 text-xs text-[#6B5B4D]">
              <div>
                <strong className="text-[#5C873E]">Menang:</strong> Isi semua{' '}
                {snap.totalCats} kucing dengan benar.
              </div>
              <div>
                <strong className="text-[#C44D40]">Kalah:</strong> Salah taruh 3 kali
                (nyawa <Heart className="inline w-3 h-3 fill-[#E67A73] text-[#D15C55] -mt-0.5" /> habis).
              </div>
              <div className="text-[11px] text-[#8E7D6F] pt-0.5">
                <strong>Catatan:</strong> Setiap papan punya 1 solusi unik. Jika kotak tampak kosong tapi memicu kebuntuan di langkah berikutnya, nyawa berkurang agar kamu tidak terjebak.
              </div>
              <div className="text-[11px] text-[#8E7D6F]">
                Tip HP: <strong>Tahan kotak</strong> sebentar untuk memberi tanda <strong>×</strong> cepat dengan satu jari.
              </div>
            </div>

            {/* In-App Install Flow for Android & iPhone */}
            {!isInstalled && (isInstallable || isIOS) && (
              <div className="border-t border-[#D8CBBC] pt-3">
                {isInstallable ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await install();
                    }}
                    className="ceramic-btn w-full py-2.5 px-4 rounded-2xl text-xs font-semibold text-[#594A3E] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Pasang di Layar Utama</span>
                  </button>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowIOSInstall((v) => !v)}
                      className="ceramic-btn w-full py-2.5 px-4 rounded-2xl text-xs font-semibold text-[#594A3E] flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Pasang di iPhone / iPad</span>
                    </button>
                    {showIOSInstall && (
                      <p className="text-[11px] text-[#6B5B4D] text-center px-2 pt-1">
                        Tekan tombol <strong>Bagikan</strong> di Safari, lalu pilih{' '}
                        <strong>Tambahkan ke Layar Utama</strong>.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setShowHelp(false);
                setShowIOSInstall(false);
              }}
              className="ceramic-btn ceramic-btn-active w-full min-h-[44px] py-2.5 rounded-2xl text-sm font-semibold cursor-pointer"
            >
              Mengerti, Main!
            </button>
          </div>
        </div>
      )}

      {/* Victory Celebration Card (Menang! + Stars + Best Time) */}
      {snap.solved && (
        <div className="pointer-events-none fixed inset-x-0 top-28 z-20 flex justify-center px-4">
          <div className="ceramic-surface pointer-events-auto flex flex-col items-center gap-2 px-6 py-4 rounded-3xl max-w-[304px] w-full text-center">
            <div className="flex items-center gap-1.5">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`w-7 h-7 transition-transform duration-300 ${
                    idx <= snap.earnedStars
                      ? 'fill-[#F2B544] text-[#D18B28] scale-105'
                      : 'fill-transparent text-[#CBBBA9] scale-95'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1.5 text-[#C97B2E]">
              <Sparkles className="w-4 h-4" />
              <span className="font-display text-lg font-semibold text-[#594A3E]">
                {snap.isDaily ? 'Harian Selesai!' : 'Menang! Purr-fect!'}
              </span>
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-[#7D6C5D]">
              <span className="font-semibold text-[#594A3E] tabular-nums">
                {formatClock(Math.max(1, snap.elapsedSeconds))}
              </span>
              {snap.isNewBestTime ? (
                <span className="rounded-full bg-[#FCE9C4] px-2 py-0.5 text-[10px] font-bold text-[#B57B2E]">
                  Rekor baru!
                </span>
              ) : snap.bestTimeSeconds !== null ? (
                <span className="tabular-nums">Terbaik {formatClock(snap.bestTimeSeconds)}</span>
              ) : null}
              <span aria-hidden="true">·</span>
              <span>Beruntun {snap.streak}</span>
            </div>
            <div className="flex items-center gap-2 w-full pt-1.5">
              <button
                type="button"
                onClick={() => sceneRef.current?.resetLevel()}
                className="ceramic-btn flex-1 min-h-[44px] py-2 px-3 rounded-2xl text-xs font-semibold text-[#6B5748] whitespace-nowrap cursor-pointer"
              >
                Ulangi
              </button>
              <button
                type="button"
                onClick={() => sceneRef.current?.nextLevel()}
                className="ceramic-btn ceramic-btn-active flex-1 min-h-[44px] py-2 px-3 rounded-2xl text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                {snap.isDaily ? 'Main Level' : 'Level Berikutnya'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Card (Nyawa Habis atau Waktu Habis) */}
      {snap.lost && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#594A3E]/25 px-4">
          <div className="ceramic-surface flex flex-col items-center gap-3 px-6 py-5 rounded-3xl max-w-[300px] w-full text-center">
            {snap.lostReason === 'time' ? (
              <>
                <div className="w-11 h-11 rounded-full bg-[#FCE9E6] flex items-center justify-center text-[#D15C55]">
                  <Clock className="w-6 h-6" />
                </div>
                <h2 className="font-display text-xl font-semibold text-[#594A3E]">
                  Waktu Habis!
                </h2>
                <p className="text-xs text-[#8E7D6F]">
                  Hampir selesai! Coba lagi lebih cepat atau pindah ke Mode Santai tanpa batas waktu.
                </p>
                <div className="flex items-center gap-2 w-full pt-1">
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.setTimerMode('relaxed')}
                    className="ceramic-btn flex-1 min-h-[44px] py-2.5 px-3 rounded-2xl text-xs font-semibold text-[#6B5748] whitespace-nowrap cursor-pointer"
                  >
                    Mode Santai
                  </button>
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.resetLevel()}
                    className="ceramic-btn ceramic-btn-active flex-1 min-h-[44px] py-2.5 px-3 rounded-2xl text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Coba Lagi
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-1">
                  {[0, 1, 2].map((i) => (
                    <Heart key={i} className="w-5 h-5 text-[#CBBBA9]" />
                  ))}
                </div>
                <h2 className="font-display text-xl font-semibold text-[#594A3E]">
                  Nyawa Habis
                </h2>
                <p className="text-xs text-[#8E7D6F]">
                  Jangan menumpuk kucing di baris, kolom, warna yang sama, atau bersentuhan.
                </p>
                <div className="flex items-center gap-2 w-full pt-1">
                  <button
                    type="button"
                    onClick={() => setShowHelp(true)}
                    className="ceramic-btn flex-1 min-h-[44px] py-2.5 px-3 rounded-2xl text-xs font-semibold text-[#6B5748] whitespace-nowrap cursor-pointer"
                  >
                    Cara Main
                  </button>
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.resetLevel()}
                    className="ceramic-btn ceramic-btn-active flex-1 min-h-[44px] py-2.5 px-3 rounded-2xl text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Coba Lagi
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Unified Sleek Ceramic Menu Sheet (Levels, Modes, Settings & Guide) */}
      {showLevels && !hudCollapsed && (
        <div className="fixed inset-0 z-20 flex items-end sm:items-center justify-center bg-[#594A3E]/20 px-3 pb-24 sm:pb-0">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label="Tutup menu"
            onClick={() => setShowLevels(false)}
          />
          <div className="relative ceramic-surface rounded-3xl p-4 w-[min(336px,94vw)] max-h-[72dvh] overflow-y-auto flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <span className="font-display text-base font-semibold text-[#594A3E]">
                Menu
              </span>
              <button
                type="button"
                onClick={() => setShowLevels(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#8E7D6F] hover:text-[#594A3E] cursor-pointer"
                aria-label="Tutup menu"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Controls Row (Auto X · Kamera · Suara · Ulangi) */}
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => sceneRef.current?.toggleAutoX()}
                className={`ceramic-btn min-h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer ${
                  snap.autoX ? 'ceramic-btn-active' : 'text-[#7D6C5D]'
                }`}
              >
                <XIcon className="w-4 h-4 stroke-[2.6]" />
                <span>Auto ×</span>
              </button>

              <button
                type="button"
                onClick={() => sceneRef.current?.toggleCameraView()}
                className="ceramic-btn min-h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-[#594A3E] cursor-pointer"
              >
                {snap.cameraView === 'topdown' ? (
                  <>
                    <Box className="w-4 h-4" />
                    <span>3D</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-4 h-4" />
                    <span>Atas</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => sceneRef.current?.toggleSound()}
                className={`ceramic-btn min-h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer ${
                  snap.soundEnabled ? 'text-[#594A3E]' : 'text-[#A89889]'
                }`}
              >
                {snap.soundEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
                <span>{snap.soundEnabled ? 'Suara' : 'Bisu'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sceneRef.current?.resetLevel();
                  setShowLevels(false);
                }}
                className="ceramic-btn min-h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-[#594A3E] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Ulangi</span>
              </button>
            </div>

            {/* Mode Santai (Stopwatch) vs Mode Cepat (Countdown) */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#EFE6DA]">
              <button
                type="button"
                onClick={() => sceneRef.current?.setTimerMode('relaxed')}
                className={`min-h-[38px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  snap.timerMode === 'relaxed'
                    ? 'bg-[#6B5748] text-[#FFFBF4] shadow-sm'
                    : 'text-[#6B5748]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Santai</span>
              </button>
              <button
                type="button"
                onClick={() => sceneRef.current?.setTimerMode('timed')}
                className={`min-h-[38px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  snap.timerMode === 'timed'
                    ? 'bg-[#D98A32] text-[#FFFBF4] shadow-sm'
                    : 'text-[#6B5748]'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Mode Cepat</span>
              </button>
            </div>

            {/* Daily Challenge Banner */}
            <button
              type="button"
              onClick={() => {
                sceneRef.current?.startDailyChallenge();
                setShowLevels(false);
              }}
              className={`ceramic-btn w-full py-2.5 px-3 rounded-2xl flex items-center justify-between text-xs font-semibold cursor-pointer ${
                snap.isDaily ? 'ceramic-btn-active' : 'text-[#594A3E]'
              }`}
            >
              <span className="flex items-center gap-2">
                <Calendar className="w-4 h-4 shrink-0" />
                <span>Harian · {snap.dailyDateLabel}</span>
              </span>
              {snap.dailyCompletedToday ? (
                <span className="flex items-center gap-1 text-[10px] font-bold text-[#6E944D]">
                  <Check className="w-3.5 h-3.5" />
                  <span>Selesai</span>
                </span>
              ) : (
                <span className={`text-[10px] ${snap.isDaily ? 'text-[#FCE9C4]' : 'text-[#C97B2E]'}`}>
                  Main →
                </span>
              )}
            </button>

            {/* 12 Level Grid with Earned Gold Stars */}
            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_LEVELS.map((id) => {
                const isCurrent = !snap.isDaily && id === snap.levelId;
                const isDone = snap.completedLevels.includes(id);
                const stars = snap.bestStars[id] ?? 0;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      sceneRef.current?.goToLevel(id);
                      setShowLevels(false);
                    }}
                    className={`ceramic-btn relative h-11 rounded-xl font-display text-sm font-semibold tabular-nums flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                      isCurrent ? 'ceramic-btn-active' : 'text-[#594A3E]'
                    }`}
                  >
                    <span className="leading-none">{id}</span>
                    {stars > 0 ? (
                      <span className="flex items-center gap-0.5" aria-label={`${stars} bintang`}>
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-2.5 h-2.5 ${
                              s <= stars
                                ? isCurrent
                                  ? 'fill-[#FCE38A] text-[#FCE38A]'
                                  : 'fill-[#F2B544] text-[#D18B28]'
                                : isCurrent
                                  ? 'text-[#FFFBF4]/35'
                                  : 'text-[#D3C6B8]'
                            }`}
                          />
                        ))}
                      </span>
                    ) : isDone && !isCurrent ? (
                      <Check className="w-2.5 h-2.5 text-[#6E944D]" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Cara Main & Pasang di HP */}
            <button
              type="button"
              onClick={() => {
                setShowLevels(false);
                setShowHelp(true);
              }}
              className="ceramic-btn w-full min-h-[40px] py-2 px-3 rounded-2xl flex items-center justify-center gap-2 text-xs font-semibold text-[#594A3E] cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Cara Main & Pasang Aplikasi</span>
            </button>
          </div>
        </div>
      )}

      {/* Minimalist Single-Row Mobile Thumb Dock — fits 320px–4K with zero wrapping & zero clipping */}
      <div className="safe-bottom pointer-events-none fixed bottom-0 inset-x-0 z-10 flex justify-center px-3">
        <div
          className={`hud-transition pointer-events-auto flex flex-nowrap items-center justify-center gap-2.5 transition-all duration-200 ${
            hudCollapsed ? 'translate-y-24 opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
          }`}
        >
          {/* Cat vs X tactile mode toggle */}
          <div className="ceramic-surface flex items-center p-1 rounded-2xl gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => sceneRef.current?.setMode('cat')}
              className={`h-11 w-11 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                snap.mode === 'cat'
                  ? 'bg-[#6B5748] text-[#FFFBF4]'
                  : 'text-[#7D6C5D] hover:bg-[#EDE4D8]'
              }`}
              title="Mode taruh Kucing"
              aria-label="Mode taruh Kucing"
            >
              <PawIcon className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => sceneRef.current?.setMode('x')}
              className={`h-11 w-11 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                snap.mode === 'x'
                  ? 'bg-[#6B5748] text-[#FFFBF4]'
                  : 'text-[#7D6C5D] hover:bg-[#EDE4D8]'
              }`}
              title="Mode tanda X (atau tahan kotak)"
              aria-label="Mode tanda X"
            >
              <XIcon className="w-5 h-5 stroke-[2.5]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => sceneRef.current?.undo()}
            disabled={!snap.canUndo}
            className="ceramic-btn h-[52px] w-[52px] rounded-2xl flex items-center justify-center text-[#594A3E] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed shrink-0"
            title="Urungkan"
            aria-label="Urungkan"
          >
            <Undo2 className="w-5 h-5 stroke-[2.3]" />
          </button>

          <button
            type="button"
            onClick={() => sceneRef.current?.requestHint()}
            disabled={snap.solved || snap.lost}
            className={`ceramic-btn h-[52px] w-[52px] rounded-2xl flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0 ${
              snap.hintMessage ? 'text-[#D48A28]' : 'text-[#594A3E]'
            }`}
            title="Petunjuk"
            aria-label="Petunjuk"
          >
            <Lightbulb className="w-5 h-5 stroke-[2.3]" />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowLevels((v) => !v);
              setShowHelp(false);
            }}
            className={`ceramic-btn h-[52px] w-[52px] rounded-2xl flex items-center justify-center cursor-pointer shrink-0 ${
              showLevels ? 'ceramic-btn-active' : 'text-[#594A3E]'
            }`}
            title="Menu, Level & Pengaturan"
            aria-label="Menu"
          >
            <Menu className="w-5 h-5 stroke-[2.3]" />
          </button>
        </div>
      </div>
    </div>
  );
}

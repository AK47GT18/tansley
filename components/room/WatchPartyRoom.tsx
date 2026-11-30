'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiPlay,
  FiPause,
  FiVolume2,
  FiVolumeX,
  FiMaximize,
  FiMinimize,
  FiMic,
  FiMicOff,
  FiVideo,
  FiVideoOff,
  FiShare,
  FiSend,
  FiCopy,
  FiCheck,
  FiUsers,
  FiMessageSquare,
  FiFilm,
  FiRadio,
  FiRotateCcw,
  FiRotateCw,
  FiZoomIn,
  FiZoomOut,
  FiSidebar,
  FiUploadCloud,
  FiStopCircle,
  FiX,
} from 'react-icons/fi';

interface WatchPartyRoomProps {
  roomId: string;
  initialRoomName?: string;
  userRole?: 'host' | 'viewer';
}

interface FloatingReaction {
  id: number;
  emoji: string;
  left: number;
}

interface B2AssetItem {
  id: string;
  title: string;
  playbackUrl: string;
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  mute: () => void;
  unMute: () => void;
  setVolume: (volume: number) => void;
  setPlaybackRate: (rate: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  loadVideoById: (videoId: string) => void;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          videoId: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: (event: { target: YTPlayerInstance }) => void;
            onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
          };
        },
      ) => YTPlayerInstance;
      PlayerState?: {
        PLAYING: number;
        PAUSED: number;
        ENDED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const REACTION_EMOJIS = ['🍿', '🔥', '😂', '❤️', '😱'];
const PLAYBACK_RATES = [0.5, 1, 1.25, 1.5, 2];
const SAMPLE_B2_VIDEO = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';

export default function WatchPartyRoom({
  roomId,
  initialRoomName = 'Friday Night Popcorn Party',
  userRole = 'host',
}: WatchPartyRoomProps) {
  // Playback & Mode States
  const [playbackMode, setPlaybackMode] = useState<'modeA' | 'modeB' | 'modeC'>('modeA');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(120);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  // YouTube (Mode A)
  const [youtubeUrl, setYoutubeUrl] = useState('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  const [youtubeVideoId, setYoutubeVideoId] = useState('dQw4w9WgXcQ');
  const ytContainerRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);

  // Hosted B2 (Mode B)
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [b2VideoUrl, setB2VideoUrl] = useState(SAMPLE_B2_VIDEO);
  const [b2VideoTitle, setB2VideoTitle] = useState('Big Buck Bunny (Sample)');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [savedAssets, setSavedAssets] = useState<B2AssetItem[]>([]);

  // Live Screen (Mode C)
  const screenVideoRef = useRef<HTMLVideoElement>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const [screenSharing, setScreenSharing] = useState(false);
  const [screenError, setScreenError] = useState<string | null>(null);

  // Layout / Panels / Fullscreen
  const stageWrapperRef = useRef<HTMLDivElement>(null);
  const [theaterMode, setTheaterMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Voice / Cam / Tabs / Chat / Reactions
  const [driftMs, setDriftMs] = useState(12);
  const [activeTab, setActiveTab] = useState<'chat' | 'participants' | 'media'>('chat');
  const [micEnabled, setMicEnabled] = useState(false);
  const [camEnabled, setCamEnabled] = useState(false);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [messages, setMessages] = useState<Array<{ id: string; sender: string; text: string; time: string; isHost?: boolean }>>([
    { id: '1', sender: 'Tansley Bot', text: 'Synced up with Neon DB. Bring the snacks!', time: 'Now' },
    { id: '2', sender: 'Host User', text: 'Alright couch crew, who is ready?!', time: 'Just now', isHost: true },
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Load saved B2 assets if logged in
  useEffect(() => {
    fetch('/api/media/upload')
      .then((r) => (r.ok ? r.json() : { assets: [] }))
      .then((data) => {
        if (Array.isArray(data?.assets)) {
          setSavedAssets(data.assets.filter((a: B2AssetItem) => Boolean(a.playbackUrl)));
        }
      })
      .catch(() => {});
  }, []);

  // Initialize YouTube IFrame Player API for Mode A
  useEffect(() => {
    if (playbackMode !== 'modeA') {
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch {}
        ytPlayerRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const createPlayer = () => {
      if (cancelled || !ytContainerRef.current || !window.YT?.Player) return;
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch {}
      }
      ytPlayerRef.current = new window.YT.Player(ytContainerRef.current, {
        videoId: youtubeVideoId,
        playerVars: {
          autoplay: 0,
          controls: 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: (e) => {
            if (cancelled) return;
            const d = e.target.getDuration();
            if (d > 0) setDuration(d);
            e.target.setPlaybackRate(playbackRate);
            if (isMuted) e.target.mute();
          },
          onStateChange: (e) => {
            if (cancelled) return;
            const YTState = window.YT?.PlayerState;
            if (YTState && e.data === YTState.PLAYING) {
              setIsPlaying(true);
              const d = e.target.getDuration();
              if (d > 0) setDuration(d);
            } else if (YTState && (e.data === YTState.PAUSED || e.data === YTState.ENDED)) {
              setIsPlaying(false);
            }
          },
        },
      });
    };

    if (window.YT?.Player) {
      createPlayer();
    } else {
      const existingScript = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
      if (!existingScript) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (prevReady) prevReady();
        createPlayer();
      };
    }

    return () => {
      cancelled = true;
    };
  }, [playbackMode, youtubeVideoId]);

  // Sync timer for Mode A & Drift simulation
  useEffect(() => {
    const interval = setInterval(() => {
      if (playbackMode === 'modeA' && ytPlayerRef.current && isPlaying) {
        try {
          const t = ytPlayerRef.current.getCurrentTime();
          const d = ytPlayerRef.current.getDuration();
          if (!Number.isNaN(t)) setCurrentTime(t);
          if (d > 0) setDuration(d);
        } catch {}
      }
      if (isPlaying) {
        setDriftMs(Math.floor(Math.random() * 18) + 6);
      }
    }, 300);
    return () => clearInterval(interval);
  }, [playbackMode, isPlaying]);

  // Unified Playback Actions (YouTube + B2 Video)
  const togglePlay = useCallback(() => {
    if (playbackMode === 'modeA' && ytPlayerRef.current) {
      if (isPlaying) {
        ytPlayerRef.current.pauseVideo();
        setIsPlaying(false);
      } else {
        ytPlayerRef.current.playVideo();
        setIsPlaying(true);
      }
      return;
    }

    if (playbackMode === 'modeB' && videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play().catch(() => {});
        setIsPlaying(true);
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    }
  }, [playbackMode, isPlaying]);

  const seekTo = useCallback((targetSecs: number) => {
    const clamped = Math.max(0, Math.min(duration || 120, targetSecs));
    setCurrentTime(clamped);
    if (playbackMode === 'modeA' && ytPlayerRef.current) {
      ytPlayerRef.current.seekTo(clamped, true);
    }
    if (playbackMode === 'modeB' && videoRef.current) {
      videoRef.current.currentTime = clamped;
    }
  }, [playbackMode, duration]);

  const toggleMute = useCallback(() => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (playbackMode === 'modeA' && ytPlayerRef.current) {
      if (nextMuted) ytPlayerRef.current.mute();
      else ytPlayerRef.current.unMute();
    }
    if (playbackMode === 'modeB' && videoRef.current) {
      videoRef.current.muted = nextMuted;
    }
  }, [isMuted, playbackMode]);

  const cyclePlaybackRate = useCallback(() => {
    const idx = PLAYBACK_RATES.indexOf(playbackRate);
    const nextRate = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
    setPlaybackRate(nextRate);
    if (playbackMode === 'modeA' && ytPlayerRef.current) {
      try { ytPlayerRef.current.setPlaybackRate(nextRate); } catch {}
    }
    if (playbackMode === 'modeB' && videoRef.current) {
      videoRef.current.playbackRate = nextRate;
    }
  }, [playbackRate, playbackMode]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && stageWrapperRef.current) {
        await stageWrapperRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {}
  }, []);

  // Keyboard shortcuts: Esc restores panels, Space play/pause, Arrows seek -10/+10, M mute, F fullscreen
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') (e.target as HTMLElement).blur();
        return;
      }

      if (e.key === 'Escape') {
        setTheaterMode(false);
      } else if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekTo(currentTime - 10);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekTo(currentTime + 10);
      } else if (e.key.toLowerCase() === 'm') {
        toggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      } else if (e.key.toLowerCase() === 't') {
        setTheaterMode((v) => !v);
      }
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [togglePlay, seekTo, currentTime, toggleMute, toggleFullscreen]);

  // Real Animated Emoji Burst via canvas-confetti + Framer Motion bubbles
  const triggerReaction = (emoji: string, event?: React.MouseEvent<HTMLButtonElement>) => {
    const id = Date.now() + Math.random();
    const left = 15 + Math.floor(Math.random() * 70);
    setReactions((prev) => [...prev, { id, emoji, left }]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 1500);

    try {
      const scalar = 2.4;
      const emojiShape = confetti.shapeFromText({ text: emoji, scalar });
      let originX = 0.5;
      let originY = 0.85;
      if (event) {
        const rect = event.currentTarget.getBoundingClientRect();
        originX = (rect.left + rect.width / 2) / window.innerWidth;
        originY = rect.top / window.innerHeight;
      }
      confetti({
        shapes: [emojiShape],
        scalar,
        particleCount: 12,
        spread: 60,
        startVelocity: 32,
        origin: { x: originX, y: originY },
        disableForReducedMotion: true,
      });
    } catch {}
  };

  // Mode C: Real Browser Screen Capture
  const stopScreenShare = useCallback(() => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = null;
    }
    setScreenSharing(false);
  }, []);

  const startScreenShare = useCallback(async () => {
    setScreenError(null);
    setPlaybackMode('modeC');
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
      });
      screenStreamRef.current = stream;
      setScreenSharing(true);

      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopScreenShare();
      });

      setTimeout(() => {
        if (screenVideoRef.current) {
          screenVideoRef.current.srcObject = stream;
          screenVideoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Screen share cancelled or blocked.');
      setScreenSharing(false);
    }
  }, [stopScreenShare]);

  useEffect(() => {
    if (screenSharing && screenStreamRef.current && screenVideoRef.current) {
      screenVideoRef.current.srcObject = screenStreamRef.current;
    }
  }, [screenSharing, playbackMode]);

  useEffect(() => {
    return () => {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Mode B: Custom B2 Upload Handler
  const handleFileUpload = async (file: File) => {
    setUploadStatus(null);
    setUploadProgress(5);

    const contentType = file.type || 'video/mp4';
    try {
      const res = await fetch('/api/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          contentType,
          sizeBytes: file.size,
          title: file.name.replace(/\.[^/.]+$/, ''),
        }),
      });

      if (!res.ok) {
        // Fallback to instant local preview if user isn't signed in yet
        const localUrl = URL.createObjectURL(file);
        setB2VideoUrl(localUrl);
        setB2VideoTitle(`${file.name} (Local Preview)`);
        setPlaybackMode('modeB');
        setUploadProgress(null);
        setUploadStatus(res.status === 401 ? 'Loaded local preview (sign in to save to B2).' : 'Loaded local preview.');
        return;
      }

      const { assetId, uploadUrl, playbackUrl } = await res.json();

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', uploadUrl);
        xhr.setRequestHeader('Content-Type', contentType);
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
          }
        };
        xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`B2 status ${xhr.status}`)));
        xhr.onerror = () => reject(new Error('B2 CORS/network error'));
        xhr.send(file);
      });

      const title = file.name.replace(/\.[^/.]+$/, '');
      setB2VideoUrl(playbackUrl);
      setB2VideoTitle(title);
      setSavedAssets((prev) => [{ id: assetId, title, playbackUrl }, ...prev]);
      setPlaybackMode('modeB');
      setUploadProgress(null);
      setUploadStatus('Uploaded to Backblaze B2 & ready!');
    } catch {
      const localUrl = URL.createObjectURL(file);
      setB2VideoUrl(localUrl);
      setB2VideoTitle(`${file.name} (Local Stream)`);
      setPlaybackMode('modeB');
      setUploadProgress(null);
      setUploadStatus('Streaming locally (B2 CORS not enabled for direct browser PUT).');
    }
  };

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;
    setMessages((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        sender: 'You',
        text: inputMessage.trim(),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isHost: userRole === 'host',
      },
    ]);
    setInputMessage('');
  };

  const handleApplyYoutubeUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const match = youtubeUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    if (match && match[1]) {
      setYoutubeVideoId(match[1]);
      setPlaybackMode('modeA');
      setCurrentTime(0);
      if (ytPlayerRef.current) {
        ytPlayerRef.current.loadVideoById(match[1]);
      }
      setIsPlaying(true);
    }
  };

  const formatTime = (secs: number) => {
    const safe = Math.max(0, Math.floor(secs));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div
      ref={stageWrapperRef}
      className="w-screen h-screen overflow-hidden flex flex-col bg-[#0a0a0a] text-white selection:bg-[#e50914] selection:text-white"
    >
      {/* ── HEADER BAR (Hidden in Theater Mode, restored with Esc) ── */}
      <AnimatePresence>
        {!theaterMode && (
          <motion.header
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 56, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="px-4 sm:px-6 border-b-2 border-[#e50914] bg-[#0a0a0a] flex items-center justify-between shrink-0 overflow-hidden"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Link href="/" className="flex items-center gap-2 shrink-0">
                <div className="h-8 w-8 rounded-lg bg-[#e50914] flex items-center justify-center text-white font-display font-bold text-lg border-2 border-white">
                  T
                </div>
                <span className="font-display font-bold text-lg tracking-tight text-white hidden sm:inline">
                  Tansley
                </span>
              </Link>

              <div className="h-4 w-0.5 bg-white/20 hidden sm:block" />

              <div className="flex items-center gap-2 min-w-0">
                <h1 className="font-display font-bold text-sm sm:text-base text-white truncate max-w-[140px] sm:max-w-xs">
                  {initialRoomName}
                </h1>
                <span className="hidden md:inline-block px-2 py-0.5 rounded-full bg-white text-black text-[10px] font-extrabold uppercase shrink-0">
                  {roomId.slice(0, 10)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-[#161616] border border-white/20 text-white text-xs font-bold">
                <span className="h-2 w-2 rounded-full bg-[#e50914] animate-pulse" />
                <span>Sync: {driftMs}ms</span>
              </div>

              <button
                type="button"
                onClick={() => setTheaterMode(true)}
                className="px-3 py-1.5 rounded-xl border border-white/25 bg-[#161616] hover:bg-white hover:text-black text-xs font-bold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Hide panels (press Esc to restore)"
              >
                <FiSidebar size={13} />
                <span className="hidden sm:inline">Theater</span>
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3 py-1.5 rounded-xl border-2 border-white bg-[#0a0a0a] hover:bg-white hover:text-black text-xs font-bold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedLink ? <FiCheck className="text-[#e50914]" /> : <FiCopy />}
                <span className="hidden sm:inline">{copiedLink ? 'Copied!' : 'Invite'}</span>
              </button>

              <Link
                href="/"
                className="px-3.5 py-1.5 rounded-xl bg-[#e50914] hover:bg-red-700 text-white text-xs font-bold border-2 border-white transition-colors"
              >
                Leave
              </Link>
            </div>
          </motion.header>
        )}
      </AnimatePresence>

      {/* ── MAIN ROOM BODY (Responsive: stacked on mobile, side-by-side on desktop) ── */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">

        {/* ── LEFT: VIDEO STAGE ── */}
        <section className="h-[44vh] sm:h-[50vh] lg:h-full lg:flex-1 bg-cinema-stage flex flex-col overflow-hidden shrink-0">

          {/* Mode Switcher Bar */}
          <div className="px-3 sm:px-5 py-2 bg-[#0a0a0a] border-b border-white/15 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => setPlaybackMode('modeA')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                  playbackMode === 'modeA' ? 'bg-[#e50914] text-white' : 'bg-white text-black hover:bg-zinc-200'
                }`}
              >
                <FiPlay size={12} />
                <span>YouTube</span>
              </button>
              <button
                type="button"
                onClick={() => setPlaybackMode('modeB')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                  playbackMode === 'modeB' ? 'bg-[#e50914] text-white' : 'bg-white text-black hover:bg-zinc-200'
                }`}
              >
                <FiFilm size={12} />
                <span>Hosted B2</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaybackMode('modeC');
                  if (!screenSharing) startScreenShare();
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                  playbackMode === 'modeC' ? 'bg-[#e50914] text-white' : 'bg-white text-black hover:bg-zinc-200'
                }`}
              >
                <FiRadio size={12} />
                <span>Live Screen</span>
              </button>
            </div>

            {theaterMode ? (
              <button
                type="button"
                onClick={() => setTheaterMode(false)}
                className="px-3 py-1 rounded-lg bg-white text-black text-xs font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <FiX size={12} />
                <span>Show Panels (Esc)</span>
              </button>
            ) : (
              <span className="hidden sm:inline-block text-xs font-bold text-white/60 uppercase tracking-wider shrink-0">
                {userRole === 'host' ? 'Host Controls' : 'Viewer'}
              </span>
            )}
          </div>

          {/* Video Canvas */}
          <div className="flex-1 min-h-0 bg-[#0a0a0a] relative flex items-center justify-center overflow-hidden">
            {playbackMode === 'modeA' && (
              <div className={`w-full h-full transition-transform duration-300 ${zoomed ? 'scale-125' : 'scale-100'}`}>
                <div ref={ytContainerRef} className="w-full h-full" />
              </div>
            )}

            {playbackMode === 'modeB' && (
              <div className="w-full h-full relative flex items-center justify-center overflow-hidden">
                <video
                  ref={videoRef}
                  className={`w-full h-full transition-all duration-300 ${zoomed ? 'object-cover scale-110' : 'object-contain'}`}
                  src={b2VideoUrl}
                  muted={isMuted}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onTimeUpdate={() => videoRef.current && setCurrentTime(videoRef.current.currentTime)}
                  onLoadedMetadata={() => videoRef.current && setDuration(videoRef.current.duration)}
                />
                <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#e50914] text-white text-xs font-bold flex items-center gap-1.5">
                  <FiFilm size={12} />
                  <span className="truncate max-w-[200px]">{b2VideoTitle}</span>
                </div>
              </div>
            )}

            {playbackMode === 'modeC' && (
              <div className="w-full h-full flex flex-col items-center justify-center bg-cinema-stage relative">
                {screenSharing ? (
                  <>
                    <video
                      ref={screenVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`w-full h-full ${zoomed ? 'object-cover' : 'object-contain'}`}
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-[#e50914] text-white text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                        Live Screen
                      </span>
                      <button
                        type="button"
                        onClick={stopScreenShare}
                        className="px-3 py-1 rounded-full bg-black text-white border border-white text-xs font-bold flex items-center gap-1.5 hover:bg-white hover:text-black cursor-pointer"
                      >
                        <FiStopCircle size={12} />
                        <span>Stop</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="p-6 text-center flex flex-col items-center">
                    <img
                      src="/images/host-mascot.jpg"
                      alt="Host Live Broadcast Mascot"
                      className="h-28 w-28 sm:h-36 sm:w-36 rounded-3xl object-cover border-4 border-[#e50914] shadow-[5px_5px_0px_#ffffff] mb-4 hover-wiggle"
                    />
                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                      Ready to Share Your Screen?
                    </h3>
                    {screenError && (
                      <p className="text-xs font-bold text-[#e50914] mt-2">{screenError}</p>
                    )}
                    <button
                      type="button"
                      onClick={startScreenShare}
                      className="mt-4 px-5 py-2.5 rounded-xl bg-[#e50914] hover:bg-red-700 text-white font-display font-bold text-sm border-2 border-white shadow-[4px_4px_0px_#ffffff] flex items-center gap-2 cursor-pointer"
                    >
                      <FiRadio size={15} />
                      <span>Start Screen Broadcast</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Floating Reactions Overlay */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
              {reactions.map((r) => (
                <motion.span
                  key={r.id}
                  initial={{ y: 0, opacity: 1, scale: 0.8 }}
                  animate={{ y: -160, opacity: 0, scale: 1.4 }}
                  transition={{ duration: 1.3, ease: 'easeOut' }}
                  style={{ left: `${r.left}%` }}
                  className="absolute bottom-4 text-4xl select-none"
                >
                  {r.emoji}
                </motion.span>
              ))}
            </div>
          </div>

          {/* Integrated Playback Control Bar */}
          <div className="px-3 sm:px-5 py-2.5 bg-[#0a0a0a] border-t border-white/15 flex flex-col gap-2 shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-bold text-white/75 w-9 text-right">
                {formatTime(currentTime)}
              </span>
              <div
                className="flex-1 h-2 bg-white/20 rounded-full overflow-hidden cursor-pointer"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = (e.clientX - rect.left) / rect.width;
                  seekTo(ratio * duration);
                }}
              >
                <div
                  className="h-full bg-[#e50914] rounded-full transition-all"
                  style={{ width: `${duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0}%` }}
                />
              </div>
              <span className="text-[11px] font-bold text-white/75 w-9">
                {formatTime(duration)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => seekTo(currentTime - 10)}
                  className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-[#161616] hover:bg-white hover:text-black text-white border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
                  title="Rewind 10s (Left Arrow)"
                >
                  <FiRotateCcw size={14} />
                </button>

                <button
                  type="button"
                  onClick={togglePlay}
                  className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-[#e50914] hover:bg-red-700 text-white flex items-center justify-center font-bold transition-colors cursor-pointer"
                  title="Play / Pause (Space)"
                >
                  {isPlaying ? <FiPause size={16} /> : <FiPlay size={16} className="ml-0.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => seekTo(currentTime + 10)}
                  className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-[#161616] hover:bg-white hover:text-black text-white border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
                  title="Fast Forward 10s (Right Arrow)"
                >
                  <FiRotateCw size={14} />
                </button>

                <button
                  type="button"
                  onClick={toggleMute}
                  className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-white text-black hover:bg-zinc-200 flex items-center justify-center transition-colors cursor-pointer"
                  title="Mute / Unmute (M)"
                >
                  {isMuted ? <FiVolumeX size={15} /> : <FiVolume2 size={15} />}
                </button>

                <button
                  type="button"
                  onClick={cyclePlaybackRate}
                  className="h-8 sm:h-9 px-2.5 rounded-lg bg-[#161616] hover:bg-white hover:text-black text-white border border-white/20 text-xs font-extrabold cursor-pointer"
                  title="Playback Speed"
                >
                  {playbackRate}x
                </button>
              </div>

              {/* Real Animated Emoji Reactions + Zoom + Fullscreen */}
              <div className="flex items-center gap-1 sm:gap-1.5">
                <div className="hidden sm:flex items-center gap-1">
                  {REACTION_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={(e) => triggerReaction(emoji, e)}
                      className="h-8 w-8 rounded-lg bg-[#161616] hover:bg-[#e50914] border border-white/20 text-sm flex items-center justify-center transition-transform active:scale-125 cursor-pointer"
                      title={`Burst ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  className={`h-8 w-8 sm:h-9 sm:w-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                    zoomed
                      ? 'bg-[#e50914] text-white border-white'
                      : 'bg-[#161616] text-white border-white/20 hover:bg-white hover:text-black'
                  }`}
                  title={zoomed ? 'Reset Zoom' : 'Zoom / Fill Screen'}
                >
                  {zoomed ? <FiZoomOut size={15} /> : <FiZoomIn size={15} />}
                </button>

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-white text-black hover:bg-zinc-200 flex items-center justify-center transition-colors cursor-pointer"
                  title="Fullscreen (F)"
                >
                  {isFullscreen ? <FiMinimize size={15} /> : <FiMaximize size={15} />}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ── RIGHT SIDEBAR (Collapsible for Theater Mode + Responsive on Mobile) ── */}
        <AnimatePresence>
          {!theaterMode && (
            <motion.aside
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.2 }}
              className="flex-1 min-h-0 lg:flex-none lg:w-[375px] lg:h-full bg-halftone-cream text-black border-t-2 lg:border-t-0 lg:border-l-2 border-black flex flex-col shrink-0"
            >
              {/* Voice & Cam Bar */}
              <div className="px-4 py-2.5 border-b-2 border-black bg-[#0a0a0a] text-white flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#e50914] animate-pulse" />
                  <span className="font-display font-bold text-sm text-white">Voice &amp; Cam</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMicEnabled(!micEnabled)}
                    className={`p-2 rounded-lg border border-white/25 transition-colors cursor-pointer ${
                      micEnabled ? 'bg-[#e50914] text-white' : 'bg-[#161616] text-white hover:bg-white hover:text-black'
                    }`}
                    title={micEnabled ? 'Mute Mic' : 'Unmute Mic'}
                  >
                    {micEnabled ? <FiMic size={14} /> : <FiMicOff size={14} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCamEnabled(!camEnabled)}
                    className={`p-2 rounded-lg border border-white/25 transition-colors cursor-pointer ${
                      camEnabled ? 'bg-[#e50914] text-white' : 'bg-[#161616] text-white hover:bg-white hover:text-black'
                    }`}
                    title={camEnabled ? 'Disable Camera' : 'Enable Camera'}
                  >
                    {camEnabled ? <FiVideo size={14} /> : <FiVideoOff size={14} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => (screenSharing ? stopScreenShare() : startScreenShare())}
                    className={`p-2 rounded-lg border border-white/25 transition-colors cursor-pointer ${
                      screenSharing ? 'bg-[#e50914] text-white' : 'bg-[#161616] text-white hover:bg-white hover:text-black'
                    }`}
                    title="Screen Share"
                  >
                    <FiShare size={14} />
                  </button>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex border-b-2 border-black bg-[#f6f3ee] p-1.5 gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('chat')}
                  className={`flex-1 py-2 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeTab === 'chat' ? 'bg-black text-white' : 'text-black hover:bg-white'
                  }`}
                >
                  <FiMessageSquare size={13} />
                  <span>Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('participants')}
                  className={`flex-1 py-2 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeTab === 'participants' ? 'bg-black text-white' : 'text-black hover:bg-white'
                  }`}
                >
                  <FiUsers size={13} />
                  <span>Crew (3)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('media')}
                  className={`flex-1 py-2 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeTab === 'media' ? 'bg-[#e50914] text-white' : 'text-black hover:bg-white'
                  }`}
                >
                  <FiFilm size={13} />
                  <span>Source</span>
                </button>
              </div>

              {/* Tab 1: Chat + Mobile Reaction Strip */}
              {activeTab === 'chat' && (
                <div className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
                  <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                    {messages.map((m) => (
                      <div key={m.id} className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-black">{m.sender}</span>
                          {m.isHost && (
                            <span className="px-1.5 py-0.5 rounded bg-[#e50914] text-white text-[10px] font-bold">
                              HOST
                            </span>
                          )}
                          <span className="text-[11px] text-zinc-500 font-medium">{m.time}</span>
                        </div>
                        <p className="text-sm text-black bg-white p-2.5 rounded-xl border-2 border-black shadow-[2px_2px_0px_#0a0a0a] leading-snug font-medium">
                          {m.text}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Mobile emoji row */}
                  <div className="flex sm:hidden items-center justify-around py-1.5 px-3 border-t border-black/15 bg-white">
                    {REACTION_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={(e) => triggerReaction(emoji, e)}
                        className="text-lg active:scale-125 transition-transform"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleSendMessage} className="p-3 border-t-2 border-black bg-[#f6f3ee] flex gap-2 shrink-0">
                    <input
                      type="text"
                      value={inputMessage}
                      onChange={(e) => setInputMessage(e.target.value)}
                      placeholder="Say something goofy..."
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border-2 border-black text-sm font-medium text-black placeholder:text-zinc-400 focus:outline-none focus:border-[#e50914]"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2.5 rounded-xl bg-[#e50914] hover:bg-red-700 text-white border-2 border-black transition-colors cursor-pointer"
                    >
                      <FiSend size={15} />
                    </button>
                  </form>
                </div>
              )}

              {/* Tab 2: Participants */}
              {activeTab === 'participants' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  <div className="text-xs font-extrabold uppercase text-black tracking-wider">
                    On the Couch
                  </div>
                  {[
                    { initial: 'H', name: 'Host User (You)', sub: 'Playback Boss', badge: 'Host', isHost: true },
                    { initial: 'A', name: 'Alex Hunter', sub: '14ms drift', badge: 'Viewer', isHost: false },
                    { initial: 'M', name: 'Maria Rossi', sub: '8ms drift', badge: 'Viewer', isHost: false },
                  ].map((p) => (
                    <div key={p.name} className="p-3 rounded-xl border-2 border-black bg-white shadow-[3px_3px_0px_#0a0a0a] flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`h-9 w-9 rounded-full font-display font-bold flex items-center justify-center text-sm text-white ${p.isHost ? 'bg-[#e50914]' : 'bg-black'}`}>
                          {p.initial}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-black">{p.name}</div>
                          <div className="text-xs text-zinc-500 font-medium">{p.sub}</div>
                        </div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${p.isHost ? 'bg-[#e50914] text-white' : 'bg-black text-white'}`}>
                        {p.badge}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Tab 3: Media Source + Custom B2 Uploader */}
              {activeTab === 'media' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  <div>
                    <h3 className="font-display font-bold text-lg text-black">Switch Media</h3>
                    <p className="text-xs text-zinc-700 font-medium mt-0.5">
                      Controls sync for the entire watch party.
                    </p>
                  </div>

                  {/* Mode A: YouTube */}
                  <form onSubmit={handleApplyYoutubeUrl} className="space-y-2 pt-3 border-t-2 border-black/10">
                    <label className="text-xs font-extrabold text-black uppercase tracking-wider flex items-center gap-1.5">
                      <FiPlay className="text-[#e50914]" />
                      <span>YouTube URL</span>
                    </label>
                    <input
                      type="url"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full px-3 py-2.5 rounded-xl bg-white border-2 border-black text-xs font-semibold text-black focus:outline-none focus:border-[#e50914]"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-black hover:bg-zinc-900 text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      Load YouTube Video
                    </button>
                  </form>

                  {/* Mode B: Custom Backblaze B2 Upload & Stream UI */}
                  <div className="space-y-2.5 pt-3 border-t-2 border-black/10">
                    <label className="text-xs font-extrabold text-black uppercase tracking-wider flex items-center gap-1.5">
                      <FiFilm className="text-[#e50914]" />
                      <span>Backblaze B2 Vault</span>
                    </label>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/x-matroska"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFileUpload(file);
                      }}
                    />

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const file = e.dataTransfer.files?.[0];
                        if (file) handleFileUpload(file);
                      }}
                      className="w-full p-4 rounded-2xl border-2 border-dashed border-black bg-white hover:bg-[#e50914]/5 text-center flex flex-col items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <FiUploadCloud size={22} className="text-[#e50914]" />
                      <span className="text-xs font-extrabold text-black">
                        Drop MP4 / WebM / MKV or Click to Upload
                      </span>
                      <span className="text-[11px] text-zinc-500 font-medium">
                        Streams directly via Backblaze B2
                      </span>
                    </button>

                    {uploadProgress !== null && (
                      <div className="space-y-1">
                        <div className="w-full h-2 rounded-full bg-black/15 overflow-hidden">
                          <div
                            className="h-full bg-[#e50914] transition-all"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                        <p className="text-[11px] font-bold text-black">Uploading: {uploadProgress}%</p>
                      </div>
                    )}

                    {uploadStatus && (
                      <p className="text-[11px] font-bold text-[#e50914]">{uploadStatus}</p>
                    )}

                    {savedAssets.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-extrabold uppercase text-zinc-600">Your B2 Movies</span>
                        {savedAssets.slice(0, 3).map((asset) => (
                          <button
                            key={asset.id}
                            type="button"
                            onClick={() => {
                              setB2VideoUrl(asset.playbackUrl);
                              setB2VideoTitle(asset.title);
                              setPlaybackMode('modeB');
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-black bg-white hover:bg-black hover:text-white text-left text-xs font-bold truncate transition-colors cursor-pointer"
                          >
                            ▶ {asset.title}
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setB2VideoUrl(SAMPLE_B2_VIDEO);
                        setB2VideoTitle('Big Buck Bunny (Sample)');
                        setPlaybackMode('modeB');
                        setIsPlaying(true);
                      }}
                      className="w-full py-2.5 rounded-xl bg-[#e50914] hover:bg-red-700 text-white text-xs font-bold border-2 border-black transition-colors cursor-pointer"
                    >
                      Play Sample Movie
                    </button>
                  </div>

                  {/* Mode C: Live Screen */}
                  <div className="space-y-2 pt-3 border-t-2 border-black/10">
                    <label className="text-xs font-extrabold text-black uppercase tracking-wider flex items-center gap-1.5">
                      <FiRadio className="text-[#e50914]" />
                      <span>Live Screen Feed</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => (screenSharing ? stopScreenShare() : startScreenShare())}
                      className="w-full py-2.5 rounded-xl border-2 border-black bg-white hover:bg-black hover:text-white text-black text-xs font-bold transition-colors cursor-pointer"
                    >
                      {screenSharing ? 'Stop Screen Broadcast' : 'Broadcast Screen'}
                    </button>
                  </div>
                </div>
              )}
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

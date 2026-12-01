'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import { motion, AnimatePresence } from 'framer-motion';
import {
  IoPlay,
  IoPause,
  IoPlaySkipBack,
  IoPlaySkipForward,
  IoVolumeHigh,
  IoVolumeMedium,
  IoVolumeMute,
  IoMic,
  IoMicOff,
  IoVideocam,
  IoVideocamOff,
  IoShareOutline,
  IoSend,
  IoCopyOutline,
  IoCheckmark,
  IoPeople,
  IoChatbubbles,
  IoFilm,
  IoRadio,
  IoCloudUpload,
  IoStopCircle,
  IoClose,
  IoFolderOpen,
  IoAddCircle,
  IoList,
  IoTrash,
  IoSync,
  IoShareSocial,
  IoPhoneLandscapeOutline,
  IoPhonePortraitOutline,
  IoGlobeOutline,
} from 'react-icons/io5';
import {
  FaWhatsapp,
  FaInstagram,
  FaTelegramPlane,
  FaFacebookF,
} from 'react-icons/fa';
import { FaXTwitter } from 'react-icons/fa6';
import {
  RiFullscreenFill,
  RiFullscreenExitFill,
  RiFolderVideoFill,
} from 'react-icons/ri';
import {
  MdFitScreen,
  MdViewSidebar,
  MdReplay10,
  MdForward10,
  MdSubtitles,
  MdSubtitlesOff,
  MdHighQuality,
} from 'react-icons/md';
import {
  Room,
  RoomEvent,
  Track,
  type RemoteParticipant,
  type RemoteTrack,
  type LocalTrack,
} from 'livekit-client';
import {
  REACTION_LIST,
  AnimatedEmojiArt,
  convertSubtitleFileToVttUrl,
  type ReactionMeta,
} from './PlayerIcons';

interface WatchPartyRoomProps {
  roomId: string;
  initialRoomName?: string;
  userRole?: 'host' | 'viewer';
}

interface FloatingReaction {
  id: number;
  reaction: ReactionMeta;
  left: number;
}

interface B2AssetItem {
  id: string;
  title: string;
  playbackUrl: string;
}

interface EpisodeItem {
  id: string;
  index: number;
  title: string;
  fileName: string;
  url: string;
  sizeLabel: string;
  duration?: number;
  progressPct: number;
}

interface SubtitleTrack {
  id: string;
  label: string;
  srcUrl: string;
}

interface LiveCrewMember {
  identity: string;
  name: string;
  isLocal: boolean;
  micOn: boolean;
  camOn: boolean;
  videoTrack?: RemoteTrack | LocalTrack;
  syncPosition?: number;
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  mute: () => void;
  unMute: () => void;
  setVolume: (volume: number) => void;
  setPlaybackRate: (rate: number) => void;
  getPlaybackRate: () => number;
  getAvailablePlaybackRates: () => number[];
  setPlaybackQuality?: (quality: string) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  loadVideoById: (args: string | { videoId: string; startSeconds?: number }) => void;
  cueVideoById?: (args: string | { videoId: string; startSeconds?: number }) => void;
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
        UNSTARTED: number;
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const PLAYBACK_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const QUALITY_OPTIONS = [
  { id: 'auto', label: 'Auto' },
  { id: 'hd1080', label: '1080p HD' },
  { id: 'hd720', label: '720p' },
  { id: 'large', label: '480p' },
  { id: 'medium', label: '360p' },
] as const;
const SAMPLE_B2_VIDEO = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
const VIDEO_EXT_RE = /\.(mp4|webm|mkv|mov|m4v|avi|ogv)$/i;

const CHAT_PALETTES = [
  { pill: 'bg-[#e50914] text-white', border: 'border-[#e50914]', bg: 'bg-red-50', shadow: 'shadow-[2px_2px_0px_#e50914]' },
  { pill: 'bg-amber-400 text-black', border: 'border-amber-500', bg: 'bg-amber-50', shadow: 'shadow-[2px_2px_0px_#f59e0b]' },
  { pill: 'bg-emerald-600 text-white', border: 'border-emerald-600', bg: 'bg-emerald-50', shadow: 'shadow-[2px_2px_0px_#059669]' },
  { pill: 'bg-sky-600 text-white', border: 'border-sky-600', bg: 'bg-sky-50', shadow: 'shadow-[2px_2px_0px_#0284c7]' },
  { pill: 'bg-violet-600 text-white', border: 'border-violet-600', bg: 'bg-violet-50', shadow: 'shadow-[2px_2px_0px_#7c3aed]' },
  { pill: 'bg-pink-600 text-white', border: 'border-pink-600', bg: 'bg-pink-50', shadow: 'shadow-[2px_2px_0px_#db2777]' },
];

function getChatPalette(sender: string, isHost?: boolean) {
  if (isHost) return CHAT_PALETTES[0];
  let hash = 0;
  for (let i = 0; i < sender.length; i++) {
    hash = (hash * 31 + sender.charCodeAt(i)) >>> 0;
  }
  return CHAT_PALETTES[1 + (hash % (CHAT_PALETTES.length - 1))];
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  return `${Math.max(1, Math.round(bytes / (1024 * 1024)))} MB`;
}

function cleanEpisodeTitle(fileName: string): string {
  return fileName
    .replace(/\.[^/.]+$/, '')
    .replace(/[._]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function CrewVideoTile({ track }: { track: RemoteTrack | LocalTrack }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);
  return <video ref={ref} autoPlay playsInline muted className="w-full h-28 object-cover rounded-lg bg-black border border-black" />;
}

function RemoteScreenView({ track }: { track: RemoteTrack }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      className="absolute inset-0 w-full h-full object-cover"
    />
  );
}

function isDirectStreamUrl(url: string): boolean {
  return /\.(mp4|webm|mov|mkv|ogg|m4v)(\?.*)?$/i.test(url) || url.includes('/media/');
}

export default function WatchPartyRoom({
  roomId,
  initialRoomName = 'Friday Night Popcorn Party',
  userRole = 'host',
}: WatchPartyRoomProps) {
  // Playback & Mode States
  const [playbackMode, setPlaybackMode] = useState<'modeA' | 'modeB' | 'modeC' | 'modeD'>('modeA');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(120);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(100);
  const [zoomed, setZoomed] = useState(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPercent, setHoverPercent] = useState(0);

  // YouTube (Mode A) — only pre-load sample video in demo room party-alpha-01
  const isDemoRoom = roomId === 'party-alpha-01';
  const [youtubeUrl, setYoutubeUrl] = useState(
    isDemoRoom ? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' : '',
  );
  const [youtubeVideoId, setYoutubeVideoId] = useState(
    isDemoRoom ? 'dQw4w9WgXcQ' : '',
  );
  const ytContainerRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);

  // Hosted B2 / Episode Folder (Mode B)
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const multiFileInputRef = useRef<HTMLInputElement>(null);
  const [b2VideoUrl, setB2VideoUrl] = useState(SAMPLE_B2_VIDEO);
  const [b2VideoTitle, setB2VideoTitle] = useState('Big Buck Bunny (Sample)');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [savedAssets, setSavedAssets] = useState<B2AssetItem[]>([]);
  const [deletingAsset, setDeletingAsset] = useState<string | null>(null);
  const [videoTitleVisible, setVideoTitleVisible] = useState(true);
  const videoTitleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [theaterHintVisible, setTheaterHintVisible] = useState(false);
  const theaterHintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isHoveringControlsRef = useRef(false);
  const deletedMessageIdsRef = useRef<Set<string>>(new Set());
  const [episodes, setEpisodes] = useState<EpisodeItem[]>([]);
  const [seriesTitle, setSeriesTitle] = useState('Watch Queue');
  const [currentEpisodeId, setCurrentEpisodeId] = useState<string | null>(null);

  // Live Screen (Mode C)
  const screenVideoRef = useRef<HTMLVideoElement>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const [screenSharing, setScreenSharing] = useState(false);
  const [screenError, setScreenError] = useState<string | null>(null);
  const [remoteScreenTrack, setRemoteScreenTrack] = useState<RemoteTrack | null>(null);

  // External Web / URL Stream (Mode D)
  const [externalUrlInput, setExternalUrlInput] = useState('');
  const [externalStreamUrl, setExternalStreamUrl] = useState('');
  const [externalIsEmbed, setExternalIsEmbed] = useState(true);

  // Layout / Panels / Auto-Hide Controls / Fullscreen / Mobile Landscape
  const stageWrapperRef = useRef<HTMLDivElement>(null);
  const stageCanvasRef = useRef<HTMLDivElement>(null);
  const inactivityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [theaterMode, setTheaterMode] = useState(false);
  const [mobileLandscape, setMobileLandscape] = useState(false);
  const [isDeviceLandscape, setIsDeviceLandscape] = useState(false);
  const [landscapeDrawerOpen, setLandscapeDrawerOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [activeMenu, setActiveMenu] = useState<'speed' | 'quality' | 'subtitles' | null>(null);
  const [quality, setQuality] = useState<string>('auto');

  // Subtitles
  const subtitleInputRef = useRef<HTMLInputElement>(null);
  const [subtitleTracks, setSubtitleTracks] = useState<SubtitleTrack[]>([]);
  const [activeSubtitleId, setActiveSubtitleId] = useState<string | null>(null);
  const [subtitlesVisible, setSubtitlesVisible] = useState(true);

  // LiveKit Voice, Video & Real-time Sync
  const lkRoomRef = useRef<Room | null>(null);
  const remoteAudioContainerRef = useRef<HTMLDivElement>(null);
  const reactionSeqRef = useRef(0);
  const clientIdRef = useRef(`client-${Math.random().toString(36).slice(2, 9)}`);
  const lastLocalActionAtRef = useRef(0);
  const isApplyingRemoteRef = useRef(false);
  const isUserInitiatedActionRef = useRef(false);
  const [requiresUserGestureToPlay, setRequiresUserGestureToPlay] = useState(false);
  const pendingRemoteSyncRef = useRef<{ position: number; isPlaying: boolean; rate: number } | null>(null);
  // Drift correction engine refs
  const lastSeekAtRef = useRef(0);           // ms timestamp of last hard seek — cooldown guard
  const isCorrectionPendingRef = useRef(false); // blocks re-entry while a rate or seek correction is active
  const nominalRateRef = useRef(1);          // the host-intended playback rate before we applied a correction
  const hasRestoredInitialSyncRef = useRef(false); // allows host to restore saved session once on reload
  const triggerReactionRef = useRef<((reaction: ReactionMeta, event?: React.MouseEvent<HTMLButtonElement>, fromRemote?: boolean) => void) | null>(null);
  const youtubeVideoIdRef = useRef(youtubeVideoId);
  youtubeVideoIdRef.current = youtubeVideoId;

  // Auto-detect mobile device orientation
  useEffect(() => {
    const handleOrientation = () => {
      const isLandscape =
        typeof window !== 'undefined' &&
        window.innerWidth > window.innerHeight &&
        window.innerHeight < 600;
      setIsDeviceLandscape(isLandscape);
    };
    handleOrientation();
    window.addEventListener('resize', handleOrientation);
    window.addEventListener('orientationchange', handleOrientation);
    return () => {
      window.removeEventListener('resize', handleOrientation);
      window.removeEventListener('orientationchange', handleOrientation);
    };
  }, []);

  const isMobileLandscapeActive = isDeviceLandscape || mobileLandscape;
  const [lkConnected, setLkConnected] = useState(false);
  const [lkStatus, setLkStatus] = useState<'connecting' | 'connected' | 'offline'>('connecting');
  const [isOnline, setIsOnline] = useState(true);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [crewMembers, setCrewMembers] = useState<LiveCrewMember[]>([
    { identity: 'local', name: 'You (Host)', isLocal: true, micOn: false, camOn: false },
  ]);

  // Voice / Cam / Tabs / Chat / Reactions
  const [driftMs, setDriftMs] = useState(12);
  const [activeTab, setActiveTab] = useState<'chat' | 'episodes' | 'participants' | 'media'>('chat');
  const [micEnabled, setMicEnabled] = useState(false);
  const [camEnabled, setCamEnabled] = useState(false);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [messages, setMessages] = useState<Array<{ id: string; sender: string; text: string; time: string; isHost?: boolean }>>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState('');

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

  // Initialize YouTube IFrame Player API for Mode A (only when a videoId is set)
  useEffect(() => {
    if (playbackMode !== 'modeA' || !youtubeVideoId) {
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch {}
        ytPlayerRef.current = null;
      }
      return;
    }
    if (ytPlayerRef.current) return;

    let cancelled = false;

    const createPlayer = () => {
      if (cancelled || !ytContainerRef.current || !window.YT?.Player || !youtubeVideoIdRef.current) return;
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch {}
      }
      ytPlayerRef.current = new window.YT.Player(ytContainerRef.current, {
        videoId: youtubeVideoIdRef.current,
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
            const pending = pendingRemoteSyncRef.current;
            if (pending) {
              pendingRemoteSyncRef.current = null;
              isApplyingRemoteRef.current = true;
              e.target.setPlaybackRate(pending.rate);
              e.target.seekTo(pending.position, true);
              setCurrentTime(pending.position);
              if (pending.isPlaying) {
                try {
                  e.target.playVideo();
                  setIsPlaying(true);
                } catch {
                  setRequiresUserGestureToPlay(true);
                }
              }
              setTimeout(() => {
                isApplyingRemoteRef.current = false;
              }, 2500);
            }
          },
          onStateChange: (e) => {
            if (cancelled) return;
            const YTState = window.YT?.PlayerState;
            if (YTState && e.data === YTState.PLAYING) {
              setIsPlaying(true);
              setRequiresUserGestureToPlay(false);
              const d = e.target.getDuration();
              if (d > 0) setDuration(d);
              // CRITICAL: Only broadcast if this was an explicit user interaction (e.g. clicked play/scrubber)
              // and NOT a side-effect of applying remote sync or background buffering!
              if (isUserInitiatedActionRef.current && !isApplyingRemoteRef.current) {
                isUserInitiatedActionRef.current = false;
                lastLocalActionAtRef.current = Date.now();
                broadcastSyncRef.current({ isPlaying: true, position: e.target.getCurrentTime() || 0 });
              }
            } else if (YTState && (e.data === YTState.PAUSED || e.data === YTState.ENDED)) {
              if (!isApplyingRemoteRef.current) {
                setIsPlaying(false);
                if (isUserInitiatedActionRef.current && e.data === YTState.PAUSED) {
                  isUserInitiatedActionRef.current = false;
                  lastLocalActionAtRef.current = Date.now();
                  broadcastSyncRef.current({ isPlaying: false, position: e.target.getCurrentTime() || 0 });
                }
              }
            } else if (YTState && e.data === YTState.BUFFERING) {
              // During buffering, protect state from broadcasting back or evaluating false drift
              isApplyingRemoteRef.current = true;
              setTimeout(() => {
                isApplyingRemoteRef.current = false;
              }, 2000);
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
  }, [playbackMode, Boolean(youtubeVideoId)]);

  // Auto-hide bottom player controls when idle or cursor is not on controls
  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
    if (activeMenu === null && !isHoveringControlsRef.current) {
      inactivityTimerRef.current = setTimeout(() => {
        if (!isHoveringControlsRef.current) setControlsVisible(false);
      }, 2500);
    }
    // Also briefly reveal the theater hint when mouse moves in theater mode
    if (theaterMode) {
      setTheaterHintVisible(true);
      if (theaterHintTimerRef.current) clearTimeout(theaterHintTimerRef.current);
      theaterHintTimerRef.current = setTimeout(() => setTheaterHintVisible(false), 3000);
    }
  }, [activeMenu, theaterMode]);

  useEffect(() => {
    if (activeMenu !== null || isHoveringControlsRef.current) {
      setControlsVisible(true);
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      return;
    }
    inactivityTimerRef.current = setTimeout(() => {
      if (!isHoveringControlsRef.current) setControlsVisible(false);
    }, 2500);
    return () => {
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
    };
  }, [activeMenu]);

  // Dismiss all popups/menus when video starts playing or entering fullscreen
  useEffect(() => {
    if (isPlaying || isFullscreen) {
      setActiveMenu(null);
      setShareModalOpen(false);
      setSyncNotice(null);
      if (!isHoveringControlsRef.current) {
        if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
        inactivityTimerRef.current = setTimeout(() => {
          if (!isHoveringControlsRef.current) setControlsVisible(false);
        }, 1200);
      }
    }
  }, [isPlaying, isFullscreen]);

  // Show video title on modeB, fade out after 5s regardless of play state
  useEffect(() => {
    if (playbackMode !== 'modeB') return;
    setVideoTitleVisible(true);
    if (videoTitleTimerRef.current) clearTimeout(videoTitleTimerRef.current);
    videoTitleTimerRef.current = setTimeout(() => setVideoTitleVisible(false), 5000);
    return () => {
      if (videoTitleTimerRef.current) clearTimeout(videoTitleTimerRef.current);
    };
  }, [b2VideoUrl, b2VideoTitle, playbackMode]);

  // Show "Show Panels" hint when theater mode activates, auto-hide after 5s
  useEffect(() => {
    if (theaterHintTimerRef.current) clearTimeout(theaterHintTimerRef.current);
    if (theaterMode) {
      setTheaterHintVisible(true);
      theaterHintTimerRef.current = setTimeout(() => setTheaterHintVisible(false), 5000);
    } else {
      setTheaterHintVisible(false);
    }
    return () => {
      if (theaterHintTimerRef.current) clearTimeout(theaterHintTimerRef.current);
    };
  }, [theaterMode]);

  // Keep HTML5 <video> textTracks synced with subtitle selection & visibility
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !vid.textTracks) return;
    for (let i = 0; i < vid.textTracks.length; i++) {
      const track = vid.textTracks[i];
      const activeTrack = subtitleTracks.find((t) => t.id === activeSubtitleId);
      if (subtitlesVisible && activeTrack && track.label === activeTrack.label) {
        track.mode = 'showing';
      } else {
        track.mode = 'hidden';
      }
    }
  }, [subtitleTracks, activeSubtitleId, subtitlesVisible, b2VideoUrl]);

  const handleSubtitleUpload = useCallback(async (file: File) => {
    const rawText = await file.text();
    const vttUrl = convertSubtitleFileToVttUrl(file.name, rawText);
    const id = `sub-${++reactionSeqRef.current}`;
    const label = file.name.replace(/\.[^/.]+$/, '');
    setSubtitleTracks((prev) => [...prev, { id, label, srcUrl: vttUrl }]);
    setActiveSubtitleId(id);
    setSubtitlesVisible(true);
  }, []);

  const removeSubtitleTrack = useCallback((id: string) => {
    setSubtitleTracks((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target) URL.revokeObjectURL(target.srcUrl);
      const next = prev.filter((t) => t.id !== id);
      if (activeSubtitleId === id) {
        setActiveSubtitleId(next[0]?.id ?? null);
      }
      return next;
    });
  }, [activeSubtitleId]);

  // Broadcast playback state over LiveKit DataChannel + Neon/Server Sync API
  const broadcastSync = useCallback(
    (overrides?: {
      isPlaying?: boolean;
      position?: number;
      rate?: number;
      mode?: 'modeA' | 'modeB' | 'modeC' | 'modeD';
      ytId?: string;
      externalUrl?: string;
      externalEmbed?: boolean;
    }) => {
      const payload = {
        type: 'SYNC_STATE',
        senderId: clientIdRef.current,
        mode: overrides?.mode ?? playbackMode,
        youtubeVideoId: overrides?.ytId ?? youtubeVideoId,
        b2VideoUrl,
        b2VideoTitle,
        externalUrl: overrides?.externalUrl ?? externalStreamUrl,
        externalEmbed: overrides?.externalEmbed ?? externalIsEmbed,
        isPlaying: overrides?.isPlaying ?? isPlaying,
        position: overrides?.position ?? currentTime,
        rate: overrides?.rate ?? playbackRate,
        sentAt: Date.now(),
      };

      // 1. Instant LiveKit DataChannel broadcast
      if (lkRoomRef.current && lkRoomRef.current.state === 'connected') {
        try {
          const encoded = new TextEncoder().encode(JSON.stringify(payload));
          lkRoomRef.current.localParticipant.publishData(encoded, { reliable: true }).catch(() => {});
        } catch {}
      }

      // 2. Persist to server so offline/reconnecting users catch up to exact time
      fetch(`/api/rooms/${encodeURIComponent(roomId)}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: payload.mode,
          youtubeVideoId: payload.youtubeVideoId,
          b2VideoUrl: payload.b2VideoUrl,
          b2VideoTitle: payload.b2VideoTitle,
          externalUrl: payload.externalUrl,
          externalEmbed: payload.externalEmbed,
          isPlaying: payload.isPlaying,
          position: payload.position,
          rate: payload.rate,
          senderId: payload.senderId,
        }),
      }).catch(() => {});
    },
    [playbackMode, youtubeVideoId, b2VideoUrl, b2VideoTitle, externalStreamUrl, externalIsEmbed, isPlaying, currentTime, playbackRate, roomId],
  );

  // Apply remote/server sync state if local player drifted > 2.5s or play/pause/source differs
  const applyRemoteSync = useCallback(
    (
      sync: {
        mode: 'modeA' | 'modeB' | 'modeC' | 'modeD';
        youtubeVideoId?: string;
        b2VideoUrl?: string;
        externalUrl?: string;
        externalEmbed?: boolean;
        isPlaying: boolean;
        position: number;
        rate: number;
        updatedAt: number;
        senderId?: string;
      },
      serverNow?: number,
      allowHostRestore = false,
    ) => {
      if (sync.senderId && sync.senderId === clientIdRef.current) return;
      // Host is the playback authority: only allow restoring saved session on initial page load/reload
      if (userRole === 'host' && !allowHostRestore) return;
      // Do not overwrite recent local user actions (play/pause/seek/URL load) with stale poll snapshots
      if (!allowHostRestore && Date.now() - lastLocalActionAtRef.current < 4500) return;

      const nowRef = serverNow ?? Date.now();
      const elapsedSec = sync.isPlaying ? Math.max(0, (nowRef - sync.updatedAt) / 1000) * sync.rate : 0;
      const targetPos = Math.max(0, sync.position + elapsedSec);

      if (sync.mode !== playbackMode) setPlaybackMode(sync.mode);

      // Sync B2 video URL to guests — this is the key step that lets guests see the host's uploaded video
      if (sync.mode === 'modeB' && sync.b2VideoUrl && sync.b2VideoUrl !== b2VideoUrl) {
        setB2VideoUrl(sync.b2VideoUrl);
      }
      // Sync external Web / URL stream to guests
      if (sync.mode === 'modeD' && sync.externalUrl) {
        if (sync.externalUrl !== externalStreamUrl) {
          setExternalStreamUrl(sync.externalUrl);
          setExternalUrlInput(sync.externalUrl);
        }
        if (typeof sync.externalEmbed === 'boolean' && sync.externalEmbed !== externalIsEmbed) {
          setExternalIsEmbed(sync.externalEmbed);
        }
      }
      if (sync.youtubeVideoId && sync.youtubeVideoId !== youtubeVideoId) {
        setYoutubeVideoId(sync.youtubeVideoId);
        setYoutubeUrl(`https://www.youtube.com/watch?v=${sync.youtubeVideoId}`);
        if (ytPlayerRef.current) {
          isApplyingRemoteRef.current = true;
          if (sync.isPlaying) {
            ytPlayerRef.current.loadVideoById({ videoId: sync.youtubeVideoId, startSeconds: targetPos });
          } else {
            if (ytPlayerRef.current.cueVideoById) {
              ytPlayerRef.current.cueVideoById({ videoId: sync.youtubeVideoId, startSeconds: targetPos });
            } else {
              ytPlayerRef.current.loadVideoById({ videoId: sync.youtubeVideoId, startSeconds: targetPos });
              ytPlayerRef.current.pauseVideo();
            }
          }
          setTimeout(() => {
            isApplyingRemoteRef.current = false;
          }, 2500);
        } else {
          pendingRemoteSyncRef.current = {
            position: targetPos,
            isPlaying: sync.isPlaying,
            rate: sync.rate,
          };
        }
      }

      if (sync.mode === 'modeA' && !ytPlayerRef.current && sync.youtubeVideoId) {
        pendingRemoteSyncRef.current = {
          position: targetPos,
          isPlaying: sync.isPlaying,
          rate: sync.rate,
        };
      }

      const livePos =
        sync.mode === 'modeA' && ytPlayerRef.current
          ? ytPlayerRef.current.getCurrentTime()
          : sync.mode === 'modeB' && videoRef.current
            ? videoRef.current.currentTime
            : currentTime;

      const rawPos = Number.isNaN(livePos) ? currentTime : livePos;

      // --- 3-Level Drift Correction Engine ---
      // Level 0: never correct while BUFFERING — that would fight the buffer
      const ytState = ytPlayerRef.current?.getPlayerState?.();
      const YTStateNow = (window as Window & { YT?: { PlayerState: { BUFFERING: number; PLAYING: number } } }).YT?.PlayerState;
      if (YTStateNow && ytState === YTStateNow.BUFFERING) return;
      // Also skip if a correction is already in-flight
      if (isCorrectionPendingRef.current) return;

      const signedDrift = targetPos - rawPos; // positive = viewer is behind
      const absDrift = Math.abs(signedDrift);

      // Level 1: < 250 ms — imperceptible, ignore
      if (absDrift < 0.25) {
        // If we were rate-correcting, restore normal speed now that drift is gone
        if (sync.mode === 'modeA' && ytPlayerRef.current) {
          try {
            const curRate = ytPlayerRef.current.getPlaybackRate();
            if (curRate !== nominalRateRef.current) {
              ytPlayerRef.current.setPlaybackRate(nominalRateRef.current);
            }
          } catch {}
        }
        if (sync.mode === 'modeB' && videoRef.current) {
          if (videoRef.current.playbackRate !== nominalRateRef.current) {
            videoRef.current.playbackRate = nominalRateRef.current;
          }
        }
      } else if (absDrift < 1.5) {
        // Level 2: 250 ms – 1500 ms — gentle playback-rate nudge, no seek
        nominalRateRef.current = sync.rate;
        if (sync.mode === 'modeA' && ytPlayerRef.current) {
          const availRates = ytPlayerRef.current.getAvailablePlaybackRates?.() ?? [];
          // Pick nearest supported rate that gently corrects direction
          const wantFast = signedDrift > 0;
          // Prefer small corrections: 1.25 behind / 0.75 ahead; fall back if unsupported
          const candidates = wantFast ? [1.25, 1.5, 1.0] : [0.75, 0.5, 1.0];
          const chosenRate = candidates.find((r) => availRates.includes(r)) ?? sync.rate;
          const curRate = ytPlayerRef.current.getPlaybackRate?.() ?? 1;
          if (chosenRate !== curRate) {
            isCorrectionPendingRef.current = true;
            ytPlayerRef.current.setPlaybackRate(chosenRate);
            // After 2 s restore to nominal — by then drift should be corrected
            setTimeout(() => {
              try { ytPlayerRef.current?.setPlaybackRate(nominalRateRef.current); } catch {}
              isCorrectionPendingRef.current = false;
            }, 2000);
          }
        } else if (sync.mode === 'modeB' && videoRef.current) {
          const correctionRate = signedDrift > 0 ? 1.08 : 0.93;
          if (videoRef.current.playbackRate !== correctionRate) {
            isCorrectionPendingRef.current = true;
            videoRef.current.playbackRate = correctionRate;
            setTimeout(() => {
              if (videoRef.current) videoRef.current.playbackRate = nominalRateRef.current;
              isCorrectionPendingRef.current = false;
            }, 2000);
          }
        }
      } else {
        // Level 3: > 1500 ms — controlled seekTo with 8 s cooldown (never reload the player)
        const now = Date.now();
        if (now - lastSeekAtRef.current < 8000) return; // still in cooldown
        lastSeekAtRef.current = now;
        isCorrectionPendingRef.current = true;
        isApplyingRemoteRef.current = true;
        setCurrentTime(targetPos);
        if (sync.mode === 'modeA' && ytPlayerRef.current) {
          ytPlayerRef.current.seekTo(targetPos, true);
        }
        if (sync.mode === 'modeB' && videoRef.current) {
          videoRef.current.currentTime = targetPos;
        }
        setSyncNotice(`Synced to ${formatTime(targetPos)}`);
        setTimeout(() => setSyncNotice(null), 2500);
        setTimeout(() => {
          isApplyingRemoteRef.current = false;
          isCorrectionPendingRef.current = false;
        }, 3000);
      }

      if (sync.rate !== playbackRate) {
        nominalRateRef.current = sync.rate; // keep track so rate-correction can restore to this
        setPlaybackRate(sync.rate);
        // Only apply to player if we're not mid-correction (the correction timer will restore it)
        if (!isCorrectionPendingRef.current) {
          if (sync.mode === 'modeA' && ytPlayerRef.current) {
            try { ytPlayerRef.current.setPlaybackRate(sync.rate); } catch {}
          }
          if (sync.mode === 'modeB' && videoRef.current) {
            videoRef.current.playbackRate = sync.rate;
          }
        }
      }

      if (sync.isPlaying !== isPlaying) {
        isApplyingRemoteRef.current = true;
        setIsPlaying(sync.isPlaying);
        if (sync.mode === 'modeA' && ytPlayerRef.current) {
          if (sync.isPlaying) {
            try {
              ytPlayerRef.current.playVideo();
            } catch {
              setRequiresUserGestureToPlay(true);
            }
          } else {
            try {
              ytPlayerRef.current.pauseVideo();
            } catch {}
          }
        }
        if (sync.mode === 'modeB' && videoRef.current) {
          if (sync.isPlaying) {
            videoRef.current.play().catch(() => {
              setRequiresUserGestureToPlay(true);
            });
          } else {
            videoRef.current.pause();
          }
        }
        setTimeout(() => {
          isApplyingRemoteRef.current = false;
        }, 2000);
      }
    },
    [playbackMode, youtubeVideoId, b2VideoUrl, externalStreamUrl, externalIsEmbed, currentTime, playbackRate, isPlaying],
  );

  const applyRemoteSyncRef = useRef(applyRemoteSync);
  applyRemoteSyncRef.current = applyRemoteSync;
  const broadcastSyncRef = useRef(broadcastSync);
  broadcastSyncRef.current = broadcastSync;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  // Pull latest room sync state from server (used on mount, online reconnect, and 5s heartbeat)
  const pullAndCatchUpSync = useCallback(async () => {
    try {
      const t0 = performance.now();
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/sync`);
      const rtt = Math.round(performance.now() - t0);
      setDriftMs(Math.max(4, Math.min(rtt, 99)));
      if (!res.ok) return;
      const data = await res.json();
      if (data?.sync) {
        const allowHostRestore = !hasRestoredInitialSyncRef.current;
        hasRestoredInitialSyncRef.current = true;
        applyRemoteSyncRef.current(data.sync, data.serverNow, allowHostRestore);
      }
    } catch {}
  }, [roomId]);

  // Hybrid chat history + HTTP fallback polling (so messages work even if LiveKit DataChannel drops or user joins late)
  useEffect(() => {
    let active = true;
    const fetchMessages = async () => {
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/messages`, { cache: 'no-store' });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (Array.isArray(data?.messages)) {
          setMessages((prev) => {
            const serverMsgs = (data.messages as Array<{ id: string; sender: string; text: string; time: string; isHost?: boolean }>)
              .filter((m) => !deletedMessageIdsRef.current.has(m.id));
            const serverIds = new Set(serverMsgs.map((m) => m.id));
            // Keep any brand-new optimistic message not yet returned by server
            const now = Date.now();
            const optimistic = prev.filter((m) => {
              if (serverIds.has(m.id) || deletedMessageIdsRef.current.has(m.id)) return false;
              const ts = Number(m.id.split('-')[0]);
              return !Number.isNaN(ts) && now - ts < 5000;
            });
            const merged = [...serverMsgs, ...optimistic];
            if (
              merged.length === prev.length &&
              merged.every((m, i) => prev[i]?.id === m.id)
            ) {
              return prev;
            }
            return merged;
          });
        }
      } catch {}
    };
    fetchMessages();
    const timer = setInterval(fetchMessages, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [roomId]);

  // Online / Offline detection + automatic catch-up on reconnect + periodic sync check (stable deps!)
  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const onOnline = () => {
      setIsOnline(true);
      setSyncNotice('Back online — catching up...');
      pullAndCatchUpSync();
    };
    const onOffline = () => {
      setIsOnline(false);
      setLkStatus('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    // Initial catch-up on mount (viewers only, host maintains their own authority)
    if (userRole !== 'host') {
      pullAndCatchUpSync();
    }
    const hb = setInterval(() => {
      if (navigator.onLine) {
        if (userRole === 'host') {
          // Host continuously broadcasts current state (whether playing or paused) to keep room in sync
          broadcastSyncRef.current();
        } else {
          pullAndCatchUpSync();
        }
      }
    }, 5000);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      clearInterval(hb);
    };
  }, [pullAndCatchUpSync, userRole]);

  // Connect to LiveKit Cloud for real Voice, Video & DataChannel Sync
  useEffect(() => {
    let mounted = true;
    const room = new Room({ adaptiveStream: true, dynacast: true });
    lkRoomRef.current = room;

    const refreshCrew = () => {
      if (!mounted) return;
      const localP = room.localParticipant;
      const localCamPub = Array.from(localP.videoTrackPublications.values()).find(
        (pub) => pub.source === Track.Source.Camera,
      );
      const list: LiveCrewMember[] = [
        {
          identity: localP.identity || 'local',
          name: `${localP.name || 'You'} (You)`,
          isLocal: true,
          micOn: localP.isMicrophoneEnabled,
          camOn: localP.isCameraEnabled,
          videoTrack: localCamPub?.track,
        },
      ];
      let foundRemoteScreen: RemoteTrack | null = null;
      room.remoteParticipants.forEach((p: RemoteParticipant) => {
        const camPub = Array.from(p.videoTrackPublications.values()).find((pub) => pub.source === Track.Source.Camera);
        const screenPub = Array.from(p.videoTrackPublications.values()).find((pub) => pub.source === Track.Source.ScreenShare);
        if (screenPub?.track && !foundRemoteScreen) {
          foundRemoteScreen = screenPub.track;
        }
        list.push({
          identity: p.identity,
          name: p.name || p.identity,
          isLocal: false,
          micOn: p.isMicrophoneEnabled,
          camOn: p.isCameraEnabled,
          videoTrack: camPub?.track,
        });
      });
      setRemoteScreenTrack(foundRemoteScreen);
      setCrewMembers(list);
    };

    room
      .on(RoomEvent.Connected, () => {
        if (!mounted) return;
        setLkConnected(true);
        setLkStatus('connected');
        refreshCrew();
      })
      .on(RoomEvent.Reconnected, () => {
        if (!mounted) return;
        setLkConnected(true);
        setLkStatus('connected');
        pullAndCatchUpSync();
        refreshCrew();
      })
      .on(RoomEvent.Disconnected, () => {
        if (!mounted) return;
        setLkConnected(false);
        setLkStatus('offline');
      })
      .on(RoomEvent.ParticipantConnected, refreshCrew)
      .on(RoomEvent.ParticipantDisconnected, refreshCrew)
      .on(RoomEvent.TrackMuted, refreshCrew)
      .on(RoomEvent.TrackUnmuted, refreshCrew)
      .on(RoomEvent.LocalTrackPublished, refreshCrew)
      .on(RoomEvent.LocalTrackUnpublished, refreshCrew)
      .on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
        if (track.kind === Track.Kind.Audio && remoteAudioContainerRef.current) {
          // IMPORTANT: Only attach audio from remote participants (never route local mic back to local speakers)
          if (participant && !participant.isLocal) {
            const el = track.attach();
            el.autoplay = true;
            el.volume = 1.0;
            remoteAudioContainerRef.current.appendChild(el);
          }
        }
        refreshCrew();
      })
      .on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach((el) => el.remove());
        refreshCrew();
      })
      .on(RoomEvent.DataReceived, (payload) => {
        try {
          const msg = JSON.parse(new TextDecoder().decode(payload));
          if (msg?.type === 'SYNC_STATE') {
            applyRemoteSyncRef.current(
              {
                mode: msg.mode,
                youtubeVideoId: msg.youtubeVideoId,
                b2VideoUrl: msg.b2VideoUrl,
                externalUrl: msg.externalUrl,
                externalEmbed: msg.externalEmbed,
                isPlaying: msg.isPlaying,
                position: msg.position,
                rate: msg.rate,
                updatedAt: msg.sentAt ?? Date.now(),
                senderId: msg.senderId,
              },
              Date.now(),
            );
          } else if (msg?.type === 'CHAT_MESSAGE' && msg.id && msg.text) {
            if (deletedMessageIdsRef.current.has(msg.id)) return;
            setMessages((prev) => {
              if (prev.some((m) => m.id === msg.id)) return prev;
              return [
                ...prev,
                {
                  id: msg.id,
                  sender: msg.sender || 'Participant',
                  text: msg.text,
                  time: msg.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                  isHost: Boolean(msg.isHost),
                },
              ];
            });
          } else if (msg?.type === 'DELETE_MESSAGE' && msg.messageId) {
            deletedMessageIdsRef.current.add(msg.messageId);
            setMessages((prev) => prev.filter((m) => m.id !== msg.messageId));
          } else if (msg?.type === 'REACTION' && msg.reactionId) {
            const match = REACTION_LIST.find((r) => r.id === msg.reactionId);
            if (match) {
              triggerReactionRef.current?.(match, undefined, true);
            }
          } else if (msg?.type === 'HOST_MUTE_PARTICIPANT' && msg.targetIdentity) {
            if (lkRoomRef.current?.localParticipant.identity === msg.targetIdentity) {
              lkRoomRef.current?.localParticipant.setMicrophoneEnabled(false).catch(() => {});
              setMicEnabled(false);
            }
          }
        } catch {}
      });

    fetch(`/api/rooms/${encodeURIComponent(roomId)}/livekit-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then(async (data) => {
        if (!mounted || !data?.token || !data?.url) {
          setLkStatus('offline');
          return;
        }
        await room.connect(data.url, data.token);
      })
      .catch(() => {
        if (mounted) setLkStatus('offline');
      });

    return () => {
      mounted = false;
      room.disconnect();
      lkRoomRef.current = null;
    };
  }, [roomId]);

  // Real Mic & Camera toggles wired to LiveKit with WebRTC acoustic cancellation
  const toggleMic = useCallback(async () => {
    const next = !micEnabled;
    setMicEnabled(next);
    if (lkRoomRef.current?.state === 'connected') {
      try {
        await lkRoomRef.current.localParticipant.setMicrophoneEnabled(next, {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        });
      } catch {
        setMicEnabled(!next);
      }
    }
  }, [micEnabled]);

  const toggleCam = useCallback(async () => {
    const next = !camEnabled;
    setCamEnabled(next);
    if (lkRoomRef.current?.state === 'connected') {
      try {
        await lkRoomRef.current.localParticipant.setCameraEnabled(next);
        setTimeout(() => {
          if (lkRoomRef.current) {
            const localP = lkRoomRef.current.localParticipant;
            const camPub = Array.from(localP.videoTrackPublications.values()).find(
              (pub) => pub.source === Track.Source.Camera,
            );
            setCrewMembers((prev) =>
              prev.map((m) => (m.isLocal ? { ...m, camOn: next, videoTrack: next ? camPub?.track : undefined } : m)),
            );
          }
        }, 120);
      } catch {
        setCamEnabled(!next);
      }
    }
  }, [camEnabled]);

  // Sync timer for Mode A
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
    }, 300);
    return () => clearInterval(interval);
  }, [playbackMode, isPlaying]);

  // Unified Playback Actions (YouTube + B2 Video) + Sync Broadcast
  const togglePlay = useCallback(() => {
    isUserInitiatedActionRef.current = true;
    lastLocalActionAtRef.current = Date.now();
    setRequiresUserGestureToPlay(false);
    if (playbackMode === 'modeA' && ytPlayerRef.current) {
      const livePos = ytPlayerRef.current.getCurrentTime() || currentTime;
      if (isPlaying) {
        ytPlayerRef.current.pauseVideo();
        setIsPlaying(false);
        broadcastSync({ isPlaying: false, position: livePos });
      } else {
        ytPlayerRef.current.playVideo();
        setIsPlaying(true);
        broadcastSync({ isPlaying: true, position: livePos });
      }
      return;
    }

    if (playbackMode === 'modeB' && videoRef.current) {
      const livePos = videoRef.current.currentTime || currentTime;
      if (videoRef.current.paused) {
        videoRef.current.play().catch(() => {});
        setIsPlaying(true);
        broadcastSync({ isPlaying: true, position: livePos });
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
        broadcastSync({ isPlaying: false, position: livePos });
      }
    }
  }, [playbackMode, isPlaying, currentTime, broadcastSync]);

  const seekTo = useCallback((targetSecs: number) => {
    isUserInitiatedActionRef.current = true;
    lastLocalActionAtRef.current = Date.now();
    const clamped = Math.max(0, Math.min(duration || 120, targetSecs));
    setCurrentTime(clamped);
    if (playbackMode === 'modeA' && ytPlayerRef.current) {
      ytPlayerRef.current.seekTo(clamped, true);
    }
    if (playbackMode === 'modeB' && videoRef.current) {
      videoRef.current.currentTime = clamped;
    }
    broadcastSync({ position: clamped });
  }, [playbackMode, duration, broadcastSync]);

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

  const handleVolumeChange = useCallback((nextVol: number) => {
    const clamped = Math.max(0, Math.min(100, nextVol));
    setVolume(clamped);
    const shouldMute = clamped === 0;
    setIsMuted(shouldMute);
    if (playbackMode === 'modeA' && ytPlayerRef.current) {
      try {
        ytPlayerRef.current.setVolume(clamped);
        if (shouldMute) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      } catch {}
    }
    if (playbackMode === 'modeB' && videoRef.current) {
      videoRef.current.volume = clamped / 100;
      videoRef.current.muted = shouldMute;
    }
  }, [playbackMode]);

  const selectPlaybackRate = useCallback((nextRate: number) => {
    setPlaybackRate(nextRate);
    setActiveMenu(null);
    if (playbackMode === 'modeA' && ytPlayerRef.current) {
      try { ytPlayerRef.current.setPlaybackRate(nextRate); } catch {}
    }
    if (playbackMode === 'modeB' && videoRef.current) {
      videoRef.current.playbackRate = nextRate;
    }
    broadcastSync({ rate: nextRate });
  }, [playbackMode, broadcastSync]);

  const selectQuality = useCallback((nextQuality: string) => {
    setQuality(nextQuality);
    setActiveMenu(null);
    if (playbackMode === 'modeA' && ytPlayerRef.current?.setPlaybackQuality) {
      try { ytPlayerRef.current.setPlaybackQuality(nextQuality); } catch {}
    }
    if (playbackMode === 'modeC' && screenStreamRef.current) {
      const track = screenStreamRef.current.getVideoTracks()[0];
      const heightMap: Record<string, number> = { hd1080: 1080, hd720: 720, large: 480, medium: 360 };
      if (track && heightMap[nextQuality]) {
        track.applyConstraints({ height: { ideal: heightMap[nextQuality] } }).catch(() => {});
      }
    }
  }, [playbackMode]);

  const playEpisode = useCallback((ep: EpisodeItem) => {
    setCurrentEpisodeId(ep.id);
    setB2VideoUrl(ep.url);
    setB2VideoTitle(`${String(ep.index).padStart(2, '0')} · ${ep.title}`);
    setPlaybackMode('modeB');
    setCurrentTime(0);
    setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.playbackRate = playbackRate;
        videoRef.current.volume = volume / 100;
        videoRef.current.muted = isMuted;
        videoRef.current.play().catch(() => {});
        setIsPlaying(true);
      }
    }, 60);
  }, [playbackRate, volume, isMuted]);

  const currentEpisodeIndex = episodes.findIndex((e) => e.id === currentEpisodeId);

  const playPrevEpisode = useCallback(() => {
    if (episodes.length === 0) return;
    if (currentEpisodeIndex > 0) {
      playEpisode(episodes[currentEpisodeIndex - 1]);
    } else {
      seekTo(0);
    }
  }, [episodes, currentEpisodeIndex, playEpisode, seekTo]);

  const playNextEpisode = useCallback(() => {
    if (episodes.length === 0) return;
    if (currentEpisodeIndex >= 0 && currentEpisodeIndex < episodes.length - 1) {
      playEpisode(episodes[currentEpisodeIndex + 1]);
    }
  }, [episodes, currentEpisodeIndex, playEpisode]);

  const loadEpisodeFiles = useCallback((fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const videoFiles = Array.from(fileList).filter(
      (f) => f.type.startsWith('video/') || VIDEO_EXT_RE.test(f.name),
    );
    if (videoFiles.length === 0) return;

    videoFiles.sort((a, b) => {
      const aPath = (a as File & { webkitRelativePath?: string }).webkitRelativePath || a.name;
      const bPath = (b as File & { webkitRelativePath?: string }).webkitRelativePath || b.name;
      return aPath.localeCompare(bPath, undefined, { numeric: true, sensitivity: 'base' });
    });

    const firstRel = (videoFiles[0] as File & { webkitRelativePath?: string }).webkitRelativePath;
    if (firstRel && firstRel.includes('/')) {
      setSeriesTitle(firstRel.split('/')[0]);
    } else {
      setSeriesTitle(`Episode Queue (${videoFiles.length})`);
    }

    const mapped: EpisodeItem[] = videoFiles.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      index: idx + 1,
      title: cleanEpisodeTitle(file.name),
      fileName: file.name,
      url: URL.createObjectURL(file),
      sizeLabel: formatFileSize(file.size),
      progressPct: 0,
    }));

    setEpisodes(mapped);
    setActiveTab('episodes');
    playEpisode(mapped[0]);
  }, [playEpisode]);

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

  const toggleMobileLandscape = useCallback(async () => {
    const next = !mobileLandscape;
    setMobileLandscape(next);
    if (next) {
      setTheaterMode(true);
      try {
        if (!document.fullscreenElement && stageWrapperRef.current) {
          await stageWrapperRef.current.requestFullscreen();
          setIsFullscreen(true);
        }
      } catch {}
      try {
        const orientation = screen.orientation as { lock?: (o: string) => Promise<void>; unlock?: () => void };
        if (orientation?.lock) {
          await orientation.lock('landscape');
        }
      } catch {}
    } else {
      setTheaterMode(false);
      setLandscapeDrawerOpen(false);
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
          setIsFullscreen(false);
        }
      } catch {}
      try {
        const orientation = screen.orientation as { unlock?: () => void };
        if (orientation?.unlock) {
          orientation.unlock();
        }
      } catch {}
    }
  }, [mobileLandscape]);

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
        setMobileLandscape(false);
        setLandscapeDrawerOpen(false);
        setActiveMenu(null);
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

  // Real Animated Emoji Burst via canvas-confetti + Framer Motion Twemoji bubbles
  const triggerReaction = useCallback((reaction: ReactionMeta, event?: React.MouseEvent<HTMLButtonElement>, fromRemote = false) => {
    reactionSeqRef.current += 1;
    const id = reactionSeqRef.current;
    const left = 15 + ((id * 19) % 70);
    setReactions((prev) => [...prev, { id, reaction, left }]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 1500);

    try {
      const scalar = 2.4;
      const emojiShape = confetti.shapeFromText({ text: reaction.emoji, scalar });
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

    // Broadcast reaction to room participants via LiveKit (only if triggered locally — prevents infinite ping-pong!)
    if (!fromRemote && lkRoomRef.current && lkRoomRef.current.state === 'connected') {
      try {
        const payload = { type: 'REACTION', reactionId: reaction.id };
        const encoded = new TextEncoder().encode(JSON.stringify(payload));
        lkRoomRef.current.localParticipant.publishData(encoded, { reliable: false }).catch(() => {});
      } catch {}
    }
  }, []);

  triggerReactionRef.current = triggerReaction;

  // Mode C: Real Browser Screen Capture
  const stopScreenShare = useCallback(() => {
    if (screenStreamRef.current) {
      const tracks = screenStreamRef.current.getTracks();
      if (lkRoomRef.current?.state === 'connected') {
        tracks.forEach((t) => {
          try { lkRoomRef.current?.localParticipant.unpublishTrack(t); } catch {}
        });
      }
      tracks.forEach((t) => t.stop());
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

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setScreenError('Screen sharing requires a secure HTTPS connection (or localhost).');
      setScreenSharing(false);
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getDisplayMedia !== 'function'
    ) {
      setScreenError(
        'Screen sharing is not supported on this mobile/browser engine (browsers on iOS/Android do not expose screen capture to web pages). Use a desktop browser to pick any open window/tab, or use YouTube / Local Video mode.',
      );
      setScreenSharing(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
      });
      screenStreamRef.current = stream;
      setScreenSharing(true);

      // Publish selected screen/window/tab to LiveKit so room participants can see & hear it
      if (lkRoomRef.current?.state === 'connected') {
        const videoTrack = stream.getVideoTracks()[0];
        const audioTrack = stream.getAudioTracks()[0];
        if (videoTrack) {
          lkRoomRef.current.localParticipant
            .publishTrack(videoTrack, { source: Track.Source.ScreenShare })
            .catch(() => {});
        }
        if (audioTrack) {
          lkRoomRef.current.localParticipant
            .publishTrack(audioTrack, { source: Track.Source.ScreenShareAudio })
            .catch(() => {});
        }
      }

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

      const { assetId, uploadUrl, playbackUrl, storageKey } = await res.json();

      let uploadedViaB2 = false;
      try {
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
        uploadedViaB2 = true;
      } catch {
        // Fallback: server-side proxy upload when B2 CORS is not enabled on the bucket (for files <= 4.5 MB)
        if (storageKey && file.size <= 4.5 * 1024 * 1024) {
          const proxyRes = await fetch(
            `/api/media/upload?key=${encodeURIComponent(storageKey)}&type=${encodeURIComponent(contentType)}`,
            { method: 'PUT', body: file },
          );
          if (proxyRes.ok) {
            uploadedViaB2 = true;
          }
        }
      }

      if (!uploadedViaB2) {
        throw new Error('B2 direct PUT blocked by bucket CORS and file exceeds 4.5 MB server proxy limit');
      }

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

  const handleDeleteAsset = async (assetId: string) => {
    if (!confirm('Delete this video? It will be permanently removed from B2.')) return;
    setDeletingAsset(assetId);
    try {
      const res = await fetch(`/api/media/upload?id=${encodeURIComponent(assetId)}`, { method: 'DELETE' });
      if (res.ok) {
        setSavedAssets((prev) => prev.filter((a) => a.id !== assetId));
      }
    } catch {
      // silent — user can retry
    }
    setDeletingAsset(null);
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
    const msgId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const isHost = userRole === 'host';
    const text = inputMessage.trim();

    setMessages((prev) => [
      ...prev,
      {
        id: msgId,
        sender: isHost ? 'Host (You)' : 'You',
        text,
        time: timeStr,
        isHost,
      },
    ]);

    // 1. Instant LiveKit DataChannel broadcast to all participants
    const payload = {
      type: 'CHAT_MESSAGE',
      id: msgId,
      sender: isHost ? 'Host' : 'Viewer',
      text,
      time: timeStr,
      isHost,
    };

    if (lkRoomRef.current && lkRoomRef.current.state === 'connected') {
      try {
        const encoded = new TextEncoder().encode(JSON.stringify(payload));
        lkRoomRef.current.localParticipant.publishData(encoded, { reliable: true }).catch(() => {});
      } catch {}
    }

    // 2. Persist & fallback delivery via HTTP API so late joiners and offline/reconnecting peers still receive it
    fetch(`/api/rooms/${encodeURIComponent(roomId)}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: msgId,
        sender: payload.sender,
        text,
        time: timeStr,
        isHost,
      }),
    }).catch(() => {});

    setInputMessage('');
  };

  const handleDeleteMessage = useCallback(
    (messageId: string) => {
      if (userRole !== 'host') return;
      deletedMessageIdsRef.current.add(messageId);
      setMessages((prev) => prev.filter((m) => m.id !== messageId));

      if (lkRoomRef.current && lkRoomRef.current.state === 'connected') {
        try {
          const encoded = new TextEncoder().encode(
            JSON.stringify({ type: 'DELETE_MESSAGE', messageId }),
          );
          lkRoomRef.current.localParticipant.publishData(encoded, { reliable: true }).catch(() => {});
        } catch {}
      }

      fetch(`/api/rooms/${encodeURIComponent(roomId)}/messages?messageId=${encodeURIComponent(messageId)}`, {
        method: 'DELETE',
      }).catch(() => {});
    },
    [userRole, roomId],
  );

  const handleApplyYoutubeUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const match = youtubeUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    if (match && match[1]) {
      const nextId = match[1];
      isUserInitiatedActionRef.current = true;
      lastLocalActionAtRef.current = Date.now();
      setRequiresUserGestureToPlay(false);
      setYoutubeVideoId(nextId);
      setPlaybackMode('modeA');
      setCurrentTime(0);
      setIsPlaying(false);
      if (ytPlayerRef.current) {
        if (ytPlayerRef.current.cueVideoById) {
          ytPlayerRef.current.cueVideoById({ videoId: nextId, startSeconds: 0 });
        } else {
          ytPlayerRef.current.loadVideoById({ videoId: nextId, startSeconds: 0 });
          ytPlayerRef.current.pauseVideo();
        }
      }
      broadcastSync({ mode: 'modeA', ytId: nextId, position: 0, isPlaying: false });
    }
  };

  const handleApplyExternalUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = externalUrlInput.trim();
    if (!raw) return;
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`);
    } catch {
      return;
    }
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') return;
    const normalized = parsedUrl.toString();
    const embedMode = !isDirectStreamUrl(normalized);
    isUserInitiatedActionRef.current = true;
    lastLocalActionAtRef.current = Date.now();
    setExternalUrlInput(normalized);
    setExternalStreamUrl(normalized);
    setExternalIsEmbed(embedMode);
    setPlaybackMode('modeD');
    broadcastSync({
      mode: 'modeD',
      externalUrl: normalized,
      externalEmbed: embedMode,
      position: 0,
      isPlaying: !embedMode,
    });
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
      className="w-screen h-dvh overflow-hidden flex flex-col bg-[#0a0a0a] text-white selection:bg-[#e50914] selection:text-white"
    >
      {/* ── HEADER BAR (Hidden in Theater Mode or Mobile Landscape, restored with Esc) ── */}
      <AnimatePresence>
        {!theaterMode && !isMobileLandscapeActive && (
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
              {/* Hidden Remote Audio Container for LiveKit Voice */}
              <div ref={remoteAudioContainerRef} className="hidden" />

              {syncNotice && (
                <span className="hidden xl:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e50914] text-white text-[11px] font-extrabold animate-pulse">
                  {syncNotice}
                </span>
              )}

              <button
                type="button"
                onClick={pullAndCatchUpSync}
                className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-[#161616] hover:bg-white hover:text-black border border-white/20 text-white text-xs font-bold transition-colors cursor-pointer"
                title="Click to force sync with room"
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    !isOnline
                      ? 'bg-zinc-500'
                      : lkConnected
                        ? 'bg-[#e50914] animate-pulse'
                        : 'bg-white animate-pulse'
                  }`}
                />
                <span>
                  {!isOnline
                    ? 'Offline'
                    : lkStatus === 'connected'
                      ? `Sync: ${driftMs}ms`
                      : `Sync: ${driftMs}ms`}
                </span>
                <IoSync size={12} />
              </button>

              <button
                type="button"
                onClick={() => setTheaterMode(true)}
                className="px-3 py-1.5 rounded-xl border border-white/25 bg-[#161616] hover:bg-white hover:text-black text-xs font-bold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Hide panels (press Esc to restore)"
              >
                <MdViewSidebar size={15} />
                <span className="hidden sm:inline">Theater</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const url = typeof window !== 'undefined' ? window.location.href : '';
                  setShareUrl(url);
                  const isMobile = typeof window !== 'undefined' && (window.innerWidth < 768 || 'ontouchstart' in window);
                  if (isMobile && typeof navigator !== 'undefined' && navigator.share) {
                    try {
                      await navigator.share({
                        title: `Join ${initialRoomName} on Tansley`,
                        text: `Come watch together in room ${roomId}!`,
                        url,
                      });
                      return;
                    } catch {
                      // User cancelled or fallback to modal
                    }
                  }
                  setShareModalOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl border-2 border-white bg-[#0a0a0a] hover:bg-white hover:text-black text-xs font-bold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedLink ? <IoCheckmark className="text-[#e50914]" size={15} /> : <IoShareSocial size={15} />}
                <span className="hidden sm:inline">{copiedLink ? 'Copied!' : 'Share'}</span>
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
        <section
          onMouseMove={revealControls}
          onPointerMove={revealControls}
          onWheel={revealControls}
          onTouchStart={revealControls}
          onMouseLeave={() => {
            if (activeMenu === null && !isHoveringControlsRef.current) setControlsVisible(false);
          }}
          className={`bg-cinema-stage flex flex-col overflow-hidden shrink-0 relative ${
            isMobileLandscapeActive
              ? 'fixed inset-0 z-40 w-full h-full'
              : theaterMode
                ? 'w-full flex-1 h-full lg:flex-1'
                : 'w-full aspect-video max-h-[55dvh] sm:max-h-[62dvh] lg:aspect-auto lg:max-h-none lg:h-full lg:flex-1'
          } ${isPlaying && !controlsVisible ? 'cursor-none' : ''}`}
        >
          {/* Quick Floating Actions in Mobile Landscape */}
          {isMobileLandscapeActive && (
            <div className="absolute top-3 right-3 z-30 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLandscapeDrawerOpen((v) => !v)}
                className="px-3 py-1.5 rounded-full bg-black/85 hover:bg-black text-white border border-white/30 text-xs font-bold flex items-center gap-1.5 shadow-lg backdrop-blur-sm cursor-pointer"
              >
                <IoChatbubbles size={14} className="text-[#e50914]" />
                <span>{landscapeDrawerOpen ? 'Close Chat' : 'Chat & Crew'}</span>
              </button>
              <button
                type="button"
                onClick={toggleMobileLandscape}
                className="h-8 w-8 rounded-full bg-black/85 hover:bg-black text-white border border-white/30 flex items-center justify-center shadow-lg backdrop-blur-sm cursor-pointer"
                title="Exit Landscape"
              >
                <IoPhonePortraitOutline size={16} />
              </button>
            </div>
          )}

          {/* Auto-Hiding Mode Switcher Bar (Appears on cursor/trackpad activity; hides when playing/fullscreen) */}
          {!isMobileLandscapeActive && (
            <motion.div
              initial={false}
              animate={{
                opacity: controlsVisible ? 1 : 0,
                y: controlsVisible ? 0 : -48,
              }}
              transition={{ duration: 0.22, ease: 'easeInOut' }}
              onMouseEnter={() => {
                isHoveringControlsRef.current = true;
                setControlsVisible(true);
                if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
              }}
              onMouseLeave={() => {
                isHoveringControlsRef.current = false;
                revealControls();
              }}
              className={`absolute top-0 left-0 right-0 z-30 px-3 sm:px-5 py-2 bg-gradient-to-b from-black/90 via-black/70 to-transparent flex items-center justify-between gap-2 ${
                controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
            >
              {userRole === 'host' ? (
                <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setPlaybackMode('modeA')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                      playbackMode === 'modeA' ? 'bg-[#e50914] text-white' : 'bg-white text-black hover:bg-zinc-200'
                    }`}
                  >
                    <IoPlay size={13} />
                    <span>YouTube</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlaybackMode('modeB')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                      playbackMode === 'modeB' ? 'bg-[#e50914] text-white' : 'bg-white text-black hover:bg-zinc-200'
                    }`}
                  >
                    <IoFilm size={13} />
                    <span>Hosted B2</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlaybackMode('modeD')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                      playbackMode === 'modeD' ? 'bg-[#e50914] text-white' : 'bg-white text-black hover:bg-zinc-200'
                    }`}
                  >
                    <IoGlobeOutline size={13} />
                    <span>Web / URL</span>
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
                    <IoRadio size={13} />
                    <span>Live Screen</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs font-bold text-white/80 py-0.5">
                  <span className="h-2 w-2 rounded-full bg-[#e50914] animate-pulse" />
                  <span>
                    Broadcasting:{' '}
                    <span className="text-white">
                      {playbackMode === 'modeA'
                        ? 'YouTube'
                        : playbackMode === 'modeB'
                          ? 'Hosted B2'
                          : playbackMode === 'modeD'
                            ? 'Web / URL'
                            : 'Live Screen'}
                    </span>
                  </span>
                </div>
              )}

              {theaterMode ? (
                <motion.button
                  initial={false}
                  animate={{ opacity: theaterHintVisible ? 1 : 0 }}
                  transition={{ duration: 0.5 }}
                  type="button"
                  onClick={() => {
                    setTheaterMode(false);
                    setMobileLandscape(false);
                    setTheaterHintVisible(true);
                  }}
                  onMouseEnter={() => setTheaterHintVisible(true)}
                  className={`px-3 py-1 rounded-lg bg-white text-black text-xs font-extrabold flex items-center gap-1 cursor-pointer shrink-0 ${theaterHintVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}
                >
                  <IoClose size={14} />
                  <span>Show Panels (Esc)</span>
                </motion.button>
              ) : (
                <span className="text-xs font-bold text-white/60 uppercase tracking-wider shrink-0">
                  {userRole === 'host' ? 'Host Controls' : 'Viewer (Synced)'}
                </span>
              )}
            </motion.div>
          )}

          {/* Video Canvas */}
          <div
            ref={stageCanvasRef}
            className="flex-1 min-h-0 bg-[#0a0a0a] relative flex items-center justify-center overflow-hidden"
          >
            {/* Floating Draggable Live Webcams (Visible on Stage when any member turns on Cam) */}
            {crewMembers.some((p) => p.camOn && p.videoTrack) && (
              <motion.div
                drag
                dragConstraints={stageCanvasRef}
                dragMomentum={false}
                dragElastic={0.05}
                whileDrag={{ scale: 1.03 }}
                className="absolute top-12 left-3 z-40 flex items-center gap-2 overflow-x-auto max-w-[85vw] p-1.5 bg-black/80 backdrop-blur-md rounded-2xl border border-white/30 shadow-2xl cursor-grab active:cursor-grabbing"
                title="Drag to move video call cams"
              >
                {crewMembers
                  .filter((p) => p.camOn && p.videoTrack)
                  .map((p) => (
                    <div
                      key={p.identity}
                      className="relative w-28 h-20 sm:w-36 sm:h-24 rounded-xl overflow-hidden border-2 border-white/40 shrink-0 bg-black shadow-lg"
                    >
                      <CrewVideoTile track={p.videoTrack!} />
                      <div className="absolute bottom-1 left-1 right-1 flex items-center justify-between text-[10px] font-extrabold text-white px-1.5 py-0.5 rounded bg-black/75 backdrop-blur-sm truncate">
                        <span className="truncate max-w-[80px]">{p.name}</span>
                        <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${p.micOn ? 'bg-emerald-400' : 'bg-[#e50914]'}`} />
                      </div>
                    </div>
                  ))}
              </motion.div>
            )}
            {playbackMode === 'modeA' && (
              youtubeVideoId ? (
                <div className={`w-full h-full transition-transform duration-300 ${zoomed ? 'scale-125' : 'scale-100'}`}>
                  <div ref={ytContainerRef} className="w-full h-full" />
                </div>
              ) : (
                <div className="p-4 sm:p-6 text-center flex flex-col items-center justify-center max-w-md w-full">
                  <div className="h-12 w-12 rounded-2xl bg-[#e50914] text-white flex items-center justify-center mb-3 border-2 border-white">
                    <IoPlay size={22} className="ml-0.5" />
                  </div>
                  <h3 className="font-display text-lg sm:text-2xl font-bold text-white">
                    Paste a YouTube Video to Start
                  </h3>
                  <p className="text-xs text-white/65 mt-1 mb-3">
                    Or switch to Hosted B2 / Live Screen above.
                  </p>
                  <form onSubmit={handleApplyYoutubeUrl} className="w-full flex gap-2">
                    <input
                      type="url"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="flex-1 px-3 py-2 rounded-xl bg-[#161616] border border-white/25 text-base sm:text-xs font-semibold text-white placeholder:text-white/40 focus:outline-none focus:border-[#e50914]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#e50914] hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer shrink-0"
                    >
                      Load
                    </button>
                  </form>
                </div>
              )
            )}

            {playbackMode === 'modeB' && (
              <div className="w-full h-full relative flex items-center justify-center overflow-hidden">
                <video
                  ref={videoRef}
                  className={`w-full h-full transition-all duration-300 ${zoomed ? 'object-cover scale-110' : 'object-cover'}`}
                  src={b2VideoUrl}
                  muted={isMuted}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onTimeUpdate={() => {
                    if (!videoRef.current) return;
                    const t = videoRef.current.currentTime;
                    const d = videoRef.current.duration;
                    setCurrentTime(t);
                    if (currentEpisodeId && d > 0) {
                      const pct = Math.min(100, Math.round((t / d) * 100));
                      setEpisodes((prev) =>
                        prev.map((ep) => (ep.id === currentEpisodeId ? { ...ep, progressPct: pct, duration: d } : ep)),
                      );
                    }
                  }}
                  onLoadedMetadata={() => {
                    if (!videoRef.current) return;
                    const d = videoRef.current.duration;
                    setDuration(d);
                    if (currentEpisodeId && d > 0) {
                      setEpisodes((prev) =>
                        prev.map((ep) => (ep.id === currentEpisodeId ? { ...ep, duration: d } : ep)),
                      );
                    }
                  }}
                  onEnded={() => {
                    setIsPlaying(false);
                    if (currentEpisodeId && currentEpisodeIndex >= 0 && currentEpisodeIndex < episodes.length - 1) {
                      playNextEpisode();
                    }
                  }}
                >
                  {subtitleTracks.map((track) => (
                    <track
                      key={track.id}
                      kind="subtitles"
                      src={track.srcUrl}
                      label={track.label}
                      default={subtitlesVisible && track.id === activeSubtitleId}
                    />
                  ))}
                </video>
                <input
                  ref={subtitleInputRef}
                  type="file"
                  accept=".vtt,.srt,text/vtt,application/x-subrip"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleSubtitleUpload(file);
                    e.target.value = '';
                  }}
                />
                <motion.div
                  initial={false}
                  animate={{ opacity: videoTitleVisible ? 1 : 0 }}
                  transition={{ duration: 0.8 }}
                  className="absolute bottom-16 left-4 right-4 pointer-events-none"
                >
                  {/* Gradient scrim so text reads on any video */}
                  <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/70 to-transparent -z-10 rounded-b-xl" />
                  <p className="text-white/60 text-[11px] font-semibold uppercase tracking-widest mb-1 drop-shadow-[0_1px_3px_rgba(0,0,0,1)]">
                    Now Playing
                  </p>
                  <h2 className="text-white text-2xl sm:text-3xl font-display font-extrabold leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,1)] truncate max-w-[80vw]">
                    {b2VideoTitle}
                  </h2>
                </motion.div>
              </div>
            )}

            {playbackMode === 'modeC' && (
              <div className="w-full h-full flex flex-col items-center justify-center bg-cinema-stage relative overflow-hidden">
                {screenSharing ? (
                  <>
                    <video
                      ref={screenVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    {controlsVisible && (
                      <div className="absolute top-14 left-3 z-20 flex items-center gap-2">
                        <span className="px-3 py-1 rounded-full bg-[#e50914] text-white text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                          Live Screen
                        </span>
                        <button
                          type="button"
                          onClick={stopScreenShare}
                          className="px-3 py-1 rounded-full bg-black text-white border border-white text-xs font-bold flex items-center gap-1.5 hover:bg-white hover:text-black cursor-pointer"
                        >
                          <IoStopCircle size={14} />
                          <span>Stop</span>
                        </button>
                      </div>
                    )}
                  </>
                ) : remoteScreenTrack ? (
                  <>
                    <RemoteScreenView track={remoteScreenTrack} />
                    {controlsVisible && (
                      <div className="absolute top-14 left-3 z-20 flex items-center gap-2">
                        <span className="px-3 py-1 rounded-full bg-[#e50914] text-white text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                          Host Live Screen
                        </span>
                      </div>
                    )}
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
                      <IoRadio size={16} />
                      <span>Start Screen Broadcast</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {playbackMode === 'modeD' && (
              <div className="w-full h-full relative flex items-center justify-center bg-black overflow-hidden">
                {externalStreamUrl ? (
                  <>
                    {externalIsEmbed ? (
                      <iframe
                        src={externalStreamUrl}
                        title="External Series Stream"
                        className="w-full h-full border-0"
                        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                        allowFullScreen
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <video
                        ref={videoRef}
                        src={externalStreamUrl}
                        className="w-full h-full object-cover"
                        controls={false}
                        muted={isMuted}
                        playsInline
                        onPlay={() => setIsPlaying(true)}
                        onPause={() => setIsPlaying(false)}
                        onTimeUpdate={() => {
                          if (videoRef.current) setCurrentTime(videoRef.current.currentTime);
                        }}
                        onLoadedMetadata={() => {
                          if (videoRef.current) setDuration(videoRef.current.duration);
                        }}
                      />
                    )}
                    {userRole === 'host' && controlsVisible && (
                      <div className="absolute top-14 left-3 z-20 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const nextEmbed = !externalIsEmbed;
                            setExternalIsEmbed(nextEmbed);
                            broadcastSync({ mode: 'modeD', externalUrl: externalStreamUrl, externalEmbed: nextEmbed });
                          }}
                          className="px-3 py-1 rounded-full bg-black/85 text-white border border-white/30 text-[11px] font-bold hover:bg-white hover:text-black cursor-pointer"
                        >
                          {externalIsEmbed ? 'Mode: Web Embed (Switch to Video)' : 'Mode: Direct Video (Switch to Embed)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setExternalStreamUrl('');
                            broadcastSync({ mode: 'modeD', externalUrl: '' });
                          }}
                          className="px-3 py-1 rounded-full bg-[#e50914] text-white text-[11px] font-bold cursor-pointer"
                        >
                          Change URL
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="p-4 sm:p-6 text-center flex flex-col items-center justify-center max-w-md w-full">
                    <div className="h-12 w-12 rounded-2xl bg-[#e50914] text-white flex items-center justify-center mb-3 border-2 border-white">
                      <IoGlobeOutline size={22} />
                    </div>
                    <h3 className="font-display text-lg sm:text-2xl font-bold text-white">
                      Paste Series or Video URL
                    </h3>
                    <p className="text-xs text-white/65 mt-1 mb-3">
                      Paste a streaming page, embed URL, or direct .mp4/.webm link to watch together.
                    </p>
                    {userRole === 'host' ? (
                      <form onSubmit={handleApplyExternalUrl} className="w-full flex gap-2">
                        <input
                          type="url"
                          value={externalUrlInput}
                          onChange={(e) => setExternalUrlInput(e.target.value)}
                          placeholder="https://example.com/watch/episode-1"
                          className="flex-1 px-3 py-2 rounded-xl bg-[#161616] border border-white/25 text-base sm:text-xs font-semibold text-white placeholder:text-white/40 focus:outline-none focus:border-[#e50914]"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl bg-[#e50914] hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer shrink-0"
                        >
                          Load
                        </button>
                      </form>
                    ) : (
                      <p className="text-xs font-bold text-white/50">Waiting for host to load a stream URL...</p>
                    )}
                    <p className="text-[11px] text-white/40 mt-3">
                      Tip: If a site blocks embedding, use its player embed link or Live Screen share.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Floating Animated SVG Reactions Overlay */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
              {reactions.map((r) => (
                <motion.div
                  key={r.id}
                  initial={{ y: 0, opacity: 1, scale: 0.6 }}
                  animate={{ y: -190, opacity: 0, scale: 1.35 }}
                  transition={{ duration: 1.4, ease: 'easeOut' }}
                  style={{ left: `${r.left}%` }}
                  className="absolute bottom-4 select-none flex items-center justify-center"
                >
                  <AnimatedEmojiArt reaction={r.reaction} size={42} floating />
                </motion.div>
              ))}
            </div>

            {/* Browser Autoplay Gesture Prompt Overlay */}
            {requiresUserGestureToPlay && (
              <div className="absolute inset-0 z-30 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center">
                <div className="h-14 w-14 rounded-2xl bg-[#e50914] text-white flex items-center justify-center mb-3 shadow-[0_0_24px_rgba(229,9,20,0.6)] animate-pulse border-2 border-white">
                  <IoPlay size={28} className="ml-1" />
                </div>
                <h3 className="font-display text-xl font-bold text-white">
                  Room Is Playing
                </h3>
                <p className="text-xs text-white/70 mt-1 mb-4 max-w-xs">
                  Your browser requires a tap to start audio and sync up.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setRequiresUserGestureToPlay(false);
                    togglePlay();
                  }}
                  className="px-6 py-2.5 rounded-xl bg-[#e50914] hover:bg-red-700 text-white font-display font-bold text-xs uppercase tracking-wider border-2 border-white shadow-[3px_3px_0px_#ffffff] cursor-pointer"
                >
                  Tap to Join &amp; Sync Playback
                </button>
              </div>
            )}
          </div>

          {/* Auto-Hiding Modern Netflix / YouTube Inspired Playback Control Bar */}
          <motion.div
            initial={false}
            animate={{
              opacity: controlsVisible ? 1 : 0,
              y: controlsVisible ? 0 : 56,
            }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            onMouseEnter={() => {
              isHoveringControlsRef.current = true;
              setControlsVisible(true);
              if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
            }}
            onMouseLeave={() => {
              isHoveringControlsRef.current = false;
              if (activeMenu === null) {
                if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
                inactivityTimerRef.current = setTimeout(() => {
                  if (!isHoveringControlsRef.current) setControlsVisible(false);
                }, 1200);
              }
            }}
            className={`absolute bottom-0 left-0 right-0 px-3 sm:px-5 pt-3 pb-3 bg-gradient-to-t from-black/95 via-black/80 to-transparent flex flex-col gap-2 z-30 ${
              controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            {/* Scrubber with hover preview tooltip */}
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-bold tabular-nums text-white/80 w-10 text-right">
                {formatTime(currentTime)}
              </span>
              <div
                className={`group relative flex-1 h-5 flex items-center ${
                  userRole === 'host' ? 'cursor-pointer' : 'cursor-default'
                }`}
                onMouseMove={(e) => {
                  if (userRole !== 'host') return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  setHoverPercent(ratio * 100);
                  setHoverTime(ratio * (duration || 0));
                }}
                onMouseLeave={() => setHoverTime(null)}
                onClick={(e) => {
                  if (userRole !== 'host') return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  seekTo(ratio * duration);
                }}
              >
                {hoverTime !== null && userRole === 'host' && (
                  <div
                    className="absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded bg-black border border-white/30 text-[10px] font-extrabold text-white tabular-nums pointer-events-none"
                    style={{ left: `${hoverPercent}%` }}
                  >
                    {formatTime(hoverTime)}
                  </div>
                )}
                <div className="w-full h-1.5 group-hover:h-2.5 bg-white/20 rounded-full overflow-visible relative transition-all">
                  <div
                    className="h-full bg-[#e50914] rounded-full relative transition-all"
                    style={{ width: `${duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0}%` }}
                  >
                    {userRole === 'host' && (
                      <span className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 h-3.5 w-3.5 rounded-full bg-white border-2 border-[#e50914] opacity-0 group-hover:opacity-100 transition-opacity shadow" />
                    )}
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-bold tabular-nums text-white/60 w-10">
                {formatTime(duration)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-1 sm:gap-2">
              {/* Left Transport Controls */}
              <div className="flex items-center gap-0.5 sm:gap-1.5 min-w-0">
                {userRole === 'host' ? (
                  <>
                    {episodes.length > 0 && (
                      <button
                        type="button"
                        onClick={playPrevEpisode}
                        className="hidden sm:flex h-9 w-9 rounded-full hover:bg-white/15 text-white items-center justify-center transition-colors cursor-pointer"
                        title="Previous Episode"
                      >
                        <IoPlaySkipBack size={18} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => seekTo(currentTime - 10)}
                      className="h-8 w-8 sm:h-9 sm:w-9 rounded-full hover:bg-white/15 text-white flex items-center justify-center transition-transform active:scale-90 cursor-pointer shrink-0"
                      title="Rewind 10s (Left Arrow)"
                    >
                      <MdReplay10 size={21} />
                    </button>

                    <button
                      type="button"
                      onClick={togglePlay}
                      className="h-9 w-9 sm:h-11 sm:w-11 rounded-full bg-[#e50914] hover:bg-red-600 text-white flex items-center justify-center shadow-[0_0_0_2px_rgba(255,255,255,0.25)] transition-transform hover:scale-105 active:scale-95 cursor-pointer shrink-0"
                      title="Play / Pause (Space)"
                    >
                      {isPlaying ? <IoPause size={18} /> : <IoPlay size={18} className="ml-0.5" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => seekTo(currentTime + 10)}
                      className="h-8 w-8 sm:h-9 sm:w-9 rounded-full hover:bg-white/15 text-white flex items-center justify-center transition-transform active:scale-90 cursor-pointer shrink-0"
                      title="Fast Forward 10s (Right Arrow)"
                    >
                      <MdForward10 size={21} />
                    </button>

                    {episodes.length > 0 && (
                      <button
                        type="button"
                        onClick={playNextEpisode}
                        disabled={currentEpisodeIndex >= episodes.length - 1}
                        className="hidden sm:flex h-9 w-9 rounded-full hover:bg-white/15 disabled:opacity-35 text-white items-center justify-center transition-colors cursor-pointer"
                        title="Next Episode"
                      >
                        <IoPlaySkipForward size={18} />
                      </button>
                    )}
                  </>
                ) : (
                  <div
                    className="h-8 px-3 rounded-full bg-[#161616] border border-white/20 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-default select-none shrink-0"
                    title="Playback is controlled by the host"
                  >
                    <span className={`h-2 w-2 rounded-full ${isPlaying ? 'bg-[#e50914] animate-pulse' : 'bg-amber-400'}`} />
                    <span>{isPlaying ? 'Host Playing' : 'Host Paused'}</span>
                  </div>
                )}

                {/* Volume + Hover Slider */}
                <div className="group/vol flex items-center gap-1 ml-0.5 sm:ml-1">
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="h-8 w-8 sm:h-9 sm:w-9 rounded-full hover:bg-white/15 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    title="Mute / Unmute (M)"
                  >
                    {isMuted || volume === 0 ? (
                      <IoVolumeMute size={18} className="text-[#e50914]" />
                    ) : volume < 50 ? (
                      <IoVolumeMedium size={18} />
                    ) : (
                      <IoVolumeHigh size={18} />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                    aria-label="Volume"
                    className="hidden md:block w-0 group-hover/vol:w-20 focus:w-20 opacity-0 group-hover/vol:opacity-100 focus:opacity-100 transition-all duration-200 accent-[#e50914] cursor-pointer h-1.5"
                  />
                </div>

                {/* Selectable Speed Popover (Host only) */}
                {userRole === 'host' && (
                  <div className="relative ml-1">
                    <button
                      type="button"
                      onClick={() => setActiveMenu((m) => (m === 'speed' ? null : 'speed'))}
                      className={`h-8 px-2.5 rounded-full border text-xs font-extrabold tabular-nums transition-colors cursor-pointer ${
                        activeMenu === 'speed'
                          ? 'bg-[#e50914] text-white border-white'
                          : 'bg-[#161616] hover:bg-white hover:text-black text-white border-white/20'
                      }`}
                      title="Select Playback Speed"
                    >
                      {playbackRate}x
                    </button>
                    {activeMenu === 'speed' && (
                      <div className="absolute bottom-11 left-0 w-28 rounded-xl bg-[#0a0a0a] border-2 border-white shadow-[4px_4px_0px_#e50914] p-1 z-50">
                        <div className="px-2 py-1 text-[10px] font-extrabold uppercase text-white/50">
                          Speed
                        </div>
                        {PLAYBACK_RATES.map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => selectPlaybackRate(rate)}
                            className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-bold flex items-center justify-between cursor-pointer ${
                              playbackRate === rate
                                ? 'bg-[#e50914] text-white'
                                : 'text-white hover:bg-white/15'
                            }`}
                          >
                            <span>{rate}x</span>
                            {playbackRate === rate && <IoCheckmark size={13} />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Selectable Quality Popover (desktop/tablet) */}
                <div className="relative hidden sm:block">
                  <button
                    type="button"
                    onClick={() => setActiveMenu((m) => (m === 'quality' ? null : 'quality'))}
                    className={`h-8 px-2 rounded-full border flex items-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
                      activeMenu === 'quality'
                        ? 'bg-[#e50914] text-white border-white'
                        : 'bg-[#161616] hover:bg-white hover:text-black text-white border-white/20'
                    }`}
                    title="Select Stream Quality"
                  >
                    <MdHighQuality size={18} />
                    <span className="hidden md:inline text-[11px]">
                      {QUALITY_OPTIONS.find((q) => q.id === quality)?.label ?? 'Auto'}
                    </span>
                  </button>
                  {activeMenu === 'quality' && (
                    <div className="absolute bottom-11 left-0 w-32 rounded-xl bg-[#0a0a0a] border-2 border-white shadow-[4px_4px_0px_#e50914] p-1 z-50">
                      <div className="px-2 py-1 text-[10px] font-extrabold uppercase text-white/50">
                        Quality
                      </div>
                      {QUALITY_OPTIONS.map((q) => (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => selectQuality(q.id)}
                          className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-bold flex items-center justify-between cursor-pointer ${
                            quality === q.id
                              ? 'bg-[#e50914] text-white'
                              : 'text-white hover:bg-white/15'
                          }`}
                        >
                          <span>{q.label}</span>
                          {quality === q.id && <IoCheckmark size={13} />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Real Animated Reactions + Subtitles + Episodes + Zoom + Fullscreen */}
              <div className="flex items-center gap-1 sm:gap-1.5">
                <div className="hidden sm:flex items-center gap-1 bg-[#161616] px-1.5 py-1 rounded-full border border-white/15">
                  {REACTION_LIST.map((reaction) => (
                    <motion.button
                      key={reaction.id}
                      type="button"
                      whileHover={{ scale: 1.25, rotate: -6 }}
                      whileTap={{ scale: 0.85 }}
                      onClick={(e) => triggerReaction(reaction, e)}
                      className="h-7 w-7 rounded-full hover:bg-[#e50914]/25 flex items-center justify-center cursor-pointer"
                      title={reaction.label}
                    >
                      <AnimatedEmojiArt reaction={reaction} size={20} />
                    </motion.button>
                  ))}
                </div>

                {/* Subtitles Popover (Add, Change, Hide/Show, Remove) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setActiveMenu((m) => (m === 'subtitles' ? null : 'subtitles'))}
                    className={`h-9 w-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                      activeMenu === 'subtitles' || (subtitleTracks.length > 0 && subtitlesVisible)
                        ? 'bg-[#e50914] text-white'
                        : 'hover:bg-white/15 text-white'
                    }`}
                    title="Subtitles (.srt / .vtt)"
                  >
                    {subtitlesVisible && subtitleTracks.length > 0 ? (
                      <MdSubtitles size={20} />
                    ) : (
                      <MdSubtitlesOff size={20} />
                    )}
                  </button>
                  {activeMenu === 'subtitles' && (
                    <div className="absolute bottom-12 right-0 w-64 rounded-xl bg-[#0a0a0a] border-2 border-white shadow-[4px_4px_0px_#e50914] p-2.5 z-50 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase text-white/60">
                          Subtitles (.srt / .vtt)
                        </span>
                        {subtitleTracks.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSubtitlesVisible((v) => !v)}
                            className="px-2 py-0.5 rounded bg-white text-black text-[10px] font-extrabold cursor-pointer"
                          >
                            {subtitlesVisible ? 'Hide' : 'Show'}
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => subtitleInputRef.current?.click()}
                        className="w-full py-2 px-3 rounded-lg bg-[#e50914] hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <IoAddCircle size={15} />
                        <span>{subtitleTracks.length > 0 ? 'Add / Change Subtitle File' : 'Load Subtitle File'}</span>
                      </button>

                      {subtitleTracks.length > 0 && (
                        <div className="space-y-1 max-h-36 overflow-y-auto pt-1 border-t border-white/15">
                          {subtitleTracks.map((track) => (
                            <div
                              key={track.id}
                              className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg text-xs font-bold ${
                                activeSubtitleId === track.id && subtitlesVisible
                                  ? 'bg-white text-black'
                                  : 'bg-[#161616] text-white'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveSubtitleId(track.id);
                                  setSubtitlesVisible(true);
                                }}
                                className="flex-1 text-left truncate cursor-pointer"
                              >
                                {track.label}
                              </button>
                              <button
                                type="button"
                                onClick={() => removeSubtitleTrack(track.id)}
                                className="p-1 rounded hover:bg-[#e50914] hover:text-white cursor-pointer"
                                title="Remove subtitle"
                              >
                                <IoTrash size={13} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Episodes Toggle Button (Click again to deactivate & close) */}
                <button
                  type="button"
                  onClick={() => {
                    if (!theaterMode && activeTab === 'episodes') {
                      setTheaterMode(true);
                    } else {
                      setTheaterMode(false);
                      setActiveTab('episodes');
                    }
                  }}
                  className={`h-9 px-2.5 rounded-full flex items-center gap-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    activeTab === 'episodes' && !theaterMode
                      ? 'bg-[#e50914] text-white'
                      : 'hover:bg-white/15 text-white'
                  }`}
                  title="Toggle Episodes Panel"
                >
                  <IoList size={18} />
                  {episodes.length > 0 && (
                    <span className="hidden md:inline text-[11px] font-extrabold">{episodes.length}</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  className={`hidden sm:flex h-9 w-9 rounded-full items-center justify-center transition-colors cursor-pointer ${
                    zoomed ? 'bg-[#e50914] text-white' : 'hover:bg-white/15 text-white'
                  }`}
                  title={zoomed ? 'Fit to Frame' : 'Zoom / Fill Screen'}
                >
                  <MdFitScreen size={20} />
                </button>

                {/* Mobile Landscape Rotate Toggle */}
                <button
                  type="button"
                  onClick={toggleMobileLandscape}
                  className={`lg:hidden h-8 w-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isMobileLandscapeActive ? 'bg-[#e50914] text-white' : 'hover:bg-white/15 text-white'
                  }`}
                  title={isMobileLandscapeActive ? 'Exit Landscape' : 'Rotate to Landscape'}
                >
                  {isMobileLandscapeActive ? <IoPhonePortraitOutline size={18} /> : <IoPhoneLandscapeOutline size={18} />}
                </button>

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="h-8 w-8 sm:h-9 sm:w-9 rounded-full hover:bg-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
                  title="Fullscreen (F)"
                >
                  {isFullscreen ? <RiFullscreenExitFill size={18} /> : <RiFullscreenFill size={18} />}
                </button>
              </div>
            </div>
          </motion.div>
        </section>

        {/* ── RIGHT SIDEBAR (Collapsible for Theater Mode + Responsive on Mobile) ── */}
        <AnimatePresence>
          {(!theaterMode || (isMobileLandscapeActive && landscapeDrawerOpen)) && (
            <motion.aside
              initial={{ opacity: 0, x: isMobileLandscapeActive ? 320 : 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: isMobileLandscapeActive ? 320 : 24 }}
              transition={{ duration: 0.2 }}
              className={
                isMobileLandscapeActive
                  ? 'fixed top-0 right-0 bottom-0 z-50 w-80 max-w-[85vw] h-full bg-halftone-cream text-black border-l-2 border-black flex flex-col shadow-2xl'
                  : 'flex-1 min-h-0 lg:flex-none lg:w-[375px] lg:h-full bg-halftone-cream text-black border-t-2 lg:border-t-0 lg:border-l-2 border-black flex flex-col shrink-0'
              }
            >
              {/* Voice & Cam Bar */}
              <div className="px-4 py-2.5 border-b-2 border-black bg-[#0a0a0a] text-white flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      lkConnected ? 'bg-[#e50914] animate-pulse' : 'bg-zinc-500'
                    }`}
                  />
                  <span className="font-display font-bold text-sm text-white">
                    Voice &amp; Cam
                  </span>
                  <span className="text-[10px] font-bold uppercase text-white/50">
                    {lkConnected ? 'Live' : lkStatus === 'connecting' ? 'Connecting' : 'Standby'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {isMobileLandscapeActive && (
                    <button
                      type="button"
                      onClick={() => setLandscapeDrawerOpen(false)}
                      className="p-1.5 rounded-lg bg-white/20 hover:bg-white hover:text-black text-white text-xs font-bold mr-1 cursor-pointer"
                      title="Close drawer"
                    >
                      <IoClose size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={toggleMic}
                    className={`p-2 rounded-lg border border-white/25 transition-colors cursor-pointer ${
                      micEnabled ? 'bg-[#e50914] text-white' : 'bg-[#161616] text-white hover:bg-white hover:text-black'
                    }`}
                    title={micEnabled ? 'Mute Mic' : 'Unmute Mic'}
                  >
                    {micEnabled ? <IoMic size={15} /> : <IoMicOff size={15} />}
                  </button>
                  <button
                    type="button"
                    onClick={toggleCam}
                    className={`p-2 rounded-lg border border-white/25 transition-colors cursor-pointer ${
                      camEnabled ? 'bg-[#e50914] text-white' : 'bg-[#161616] text-white hover:bg-white hover:text-black'
                    }`}
                    title={camEnabled ? 'Disable Camera' : 'Enable Camera'}
                  >
                    {camEnabled ? <IoVideocam size={15} /> : <IoVideocamOff size={15} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => (screenSharing ? stopScreenShare() : startScreenShare())}
                    className={`p-2 rounded-lg border border-white/25 transition-colors cursor-pointer ${
                      screenSharing ? 'bg-[#e50914] text-white' : 'bg-[#161616] text-white hover:bg-white hover:text-black'
                    }`}
                    title="Screen Share"
                  >
                    <IoShareOutline size={15} />
                  </button>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex border-b-2 border-black bg-[#f6f3ee] p-1.5 gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('chat')}
                  className={`flex-1 py-2 text-[11px] font-bold rounded-xl transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                    activeTab === 'chat' ? 'bg-black text-white' : 'text-black hover:bg-white'
                  }`}
                >
                  <IoChatbubbles size={13} />
                  <span>Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('episodes')}
                  className={`flex-1 py-2 text-[11px] font-bold rounded-xl transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                    activeTab === 'episodes' ? 'bg-[#e50914] text-white' : 'text-black hover:bg-white'
                  }`}
                >
                  <IoList size={14} />
                  <span>Eps{episodes.length > 0 ? ` (${episodes.length})` : ''}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('participants')}
                  className={`flex-1 py-2 text-[11px] font-bold rounded-xl transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                    activeTab === 'participants' ? 'bg-black text-white' : 'text-black hover:bg-white'
                  }`}
                >
                  <IoPeople size={14} />
                  <span>Crew</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('media')}
                  className={`flex-1 py-2 text-[11px] font-bold rounded-xl transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                    activeTab === 'media' ? 'bg-[#e50914] text-white' : 'text-black hover:bg-white'
                  }`}
                >
                  <IoFilm size={13} />
                  <span>Source</span>
                </button>
              </div>

              {/* Hidden Folder & Multi-File Pickers (shared by Episodes & Source tabs) */}
              <input
                ref={folderInputRef}
                type="file"
                multiple
                {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
                className="hidden"
                onChange={(e) => loadEpisodeFiles(e.target.files)}
              />
              <input
                ref={multiFileInputRef}
                type="file"
                multiple
                accept="video/mp4,video/webm,video/quicktime,video/x-matroska,.mkv,.mp4,.webm,.mov,.m4v,.avi"
                className="hidden"
                onChange={(e) => loadEpisodeFiles(e.target.files)}
              />

              {/* Tab 1: Chat + Mobile Reaction Strip */}
              {activeTab === 'chat' && (
                <div className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
                  <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                    {messages.length === 0 ? (
                      <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-center p-6 text-zinc-500">
                        <div className="h-10 w-10 rounded-xl bg-white border border-black/15 flex items-center justify-center text-[#e50914] mb-2 shadow-[2px_2px_0px_#0a0a0a]">
                          <IoChatbubbles size={20} />
                        </div>
                        <p className="text-xs font-bold text-zinc-700">No messages yet</p>
                        <p className="text-[11px] text-zinc-500 mt-0.5 max-w-[200px]">
                          Say something to start chatting with everyone in the room!
                        </p>
                      </div>
                    ) : (
                      messages.map((m) => {
                        const palette = getChatPalette(m.sender, m.isHost);
                        const canDelete = userRole === 'host';
                        return (
                          <div
                            key={m.id}
                            onClick={() => canDelete && handleDeleteMessage(m.id)}
                            title={canDelete ? 'Click to delete message' : undefined}
                            className={`space-y-1 group ${canDelete ? 'cursor-pointer' : ''}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${palette.pill}`}>
                                  {m.sender}
                                </span>
                                {m.isHost && (
                                  <span className="px-1.5 py-0.5 rounded bg-black text-white text-[10px] font-bold">
                                    HOST
                                  </span>
                                )}
                                <span className="text-[11px] text-zinc-500 font-medium">{m.time}</span>
                              </div>
                              {canDelete && (
                                <span className="opacity-0 group-hover:opacity-100 text-[#e50914] text-[10px] font-extrabold flex items-center gap-1 transition-opacity">
                                  <IoTrash size={11} />
                                  Delete
                                </span>
                              )}
                            </div>
                            <p className={`text-sm text-black ${palette.bg} p-2.5 rounded-xl border-2 ${palette.border} ${palette.shadow} leading-snug font-medium ${canDelete ? 'group-hover:border-[#e50914] transition-colors' : ''}`}>
                              {m.text}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Mobile emoji row */}
                  <div className="flex sm:hidden items-center justify-around py-2 px-3 border-t border-black/15 bg-white">
                    {REACTION_LIST.map((reaction) => (
                      <motion.button
                        key={reaction.id}
                        type="button"
                        whileTap={{ scale: 1.3 }}
                        onClick={(e) => triggerReaction(reaction, e)}
                        className="p-1 rounded-lg active:bg-[#e50914]/15"
                        title={reaction.label}
                      >
                        <AnimatedEmojiArt reaction={reaction} size={22} />
                      </motion.button>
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
                      <IoSend size={15} />
                    </button>
                  </form>
                </div>
              )}

              {/* Tab 2: Netflix-Style Episodes & Folder Queue (White Background) */}
              {activeTab === 'episodes' && (
                <div className="flex-1 min-h-0 flex flex-col bg-white text-black overflow-hidden">
                  {/* Series / Season Header */}
                  <div className="p-3.5 border-b-2 border-black bg-white space-y-2.5 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-[#e50914] text-white text-[10px] font-black uppercase tracking-wider">
                            SERIES
                          </span>
                          <span className="text-[11px] font-bold text-zinc-600">
                            {episodes.length} {episodes.length === 1 ? 'Episode' : 'Episodes'}
                          </span>
                        </div>
                        <h3 className="font-display font-bold text-base text-black truncate mt-1">
                          {seriesTitle}
                        </h3>
                      </div>
                    </div>

                    {userRole === 'host' ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => folderInputRef.current?.click()}
                          className="flex-1 py-2 px-3 rounded-lg bg-[#e50914] hover:bg-red-700 text-white text-xs font-extrabold border-2 border-black shadow-[2px_2px_0px_#0a0a0a] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <RiFolderVideoFill size={15} />
                          <span>Choose Folder</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => multiFileInputRef.current?.click()}
                          className="py-2 px-3 rounded-lg bg-black hover:bg-zinc-800 text-white border-2 border-black text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <IoAddCircle size={15} />
                          <span>Files</span>
                        </button>
                      </div>
                    ) : (
                      <div className="py-1.5 px-3 rounded-lg bg-[#f6f3ee] border border-black/15 text-[11px] font-bold text-zinc-600 flex items-center justify-between">
                        <span>Host Queue</span>
                        <span className="text-[10px] text-zinc-500 uppercase">Viewer Mode</span>
                      </div>
                    )}
                  </div>

                  {/* Episode List */}
                  <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-white">
                    {episodes.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8">
                        <div className="h-14 w-14 rounded-2xl bg-[#f6f3ee] border-2 border-black shadow-[3px_3px_0px_#0a0a0a] flex items-center justify-center text-[#e50914] mb-3">
                          <IoFolderOpen size={28} />
                        </div>
                        <h4 className="font-display font-bold text-base text-black">
                          {userRole === 'host' ? 'Binge a Whole Folder' : 'No Episodes in Queue'}
                        </h4>
                        <p className="text-xs text-zinc-600 mt-1 max-w-[230px] leading-relaxed font-medium">
                          {userRole === 'host'
                            ? 'Pick a folder of episodes from your computer and click any episode to stream instantly.'
                            : 'Host has not loaded an episode folder yet.'}
                        </p>
                        {userRole === 'host' && (
                          <button
                            type="button"
                            onClick={() => folderInputRef.current?.click()}
                            className="mt-4 px-4 py-2.5 rounded-xl bg-[#e50914] hover:bg-red-700 text-white text-xs font-extrabold border-2 border-black shadow-[3px_3px_0px_#0a0a0a] flex items-center gap-2 cursor-pointer"
                          >
                            <RiFolderVideoFill size={15} />
                            <span>Pick Episode Folder</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      episodes.map((ep) => {
                        const isActive = ep.id === currentEpisodeId;
                        return (
                          <button
                            key={ep.id}
                            type="button"
                            onClick={() => {
                              if (userRole === 'host') playEpisode(ep);
                            }}
                            className={`group w-full text-left rounded-xl overflow-hidden border-2 transition-all ${
                              userRole === 'host' ? 'cursor-pointer' : 'cursor-default'
                            } ${
                              isActive
                                ? 'bg-red-50 border-[#e50914] shadow-[3px_3px_0px_#e50914]'
                                : 'bg-white border-black hover:bg-[#f6f3ee] shadow-[2px_2px_0px_#0a0a0a]'
                            }`}
                            title={userRole === 'host' ? `Play ${ep.title}` : 'Host controls episode playback'}
                          >
                            <div className="p-2.5 flex items-center gap-3">
                              <span
                                className={`w-6 text-center font-display font-bold text-base tabular-nums shrink-0 ${
                                  isActive ? 'text-[#e50914]' : 'text-zinc-500 group-hover:text-black'
                                }`}
                              >
                                {ep.index}
                              </span>

                              {/* 16:9 Netflix-style Episode Thumbnail Tile */}
                              <div className="relative w-20 h-12 rounded-lg bg-black border border-black flex items-center justify-center shrink-0 overflow-hidden">
                                <span className="font-display font-bold text-xs text-white/40">
                                  EP {String(ep.index).padStart(2, '0')}
                                </span>
                                <div
                                  className={`absolute inset-0 flex items-center justify-center transition-opacity ${
                                    isActive ? 'bg-black/55 opacity-100' : 'bg-black/60 opacity-0 group-hover:opacity-100'
                                  }`}
                                >
                                  {isActive && isPlaying ? (
                                    <div className="flex items-end gap-0.5 h-4">
                                      <span className="w-1 bg-[#e50914] animate-pulse h-3 rounded-full" />
                                      <span className="w-1 bg-[#e50914] animate-bounce h-4 rounded-full" />
                                      <span className="w-1 bg-[#e50914] animate-pulse h-2.5 rounded-full" />
                                    </div>
                                  ) : (
                                    <div className="h-7 w-7 rounded-full bg-[#e50914] text-white flex items-center justify-center">
                                      <IoPlay size={13} className="ml-0.5" />
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Episode Details */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="text-xs font-bold text-black truncate">
                                    {ep.title}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 mt-1 text-[10px] font-semibold text-zinc-600">
                                  <span>{ep.sizeLabel}</span>
                                  {ep.duration ? <span>• {formatTime(ep.duration)}</span> : null}
                                  {isActive && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#e50914] text-white text-[9px] font-black uppercase">
                                      Playing
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Netflix-style Watch Progress Bar */}
                            <div className="h-1 w-full bg-zinc-200">
                              <div
                                className="h-full bg-[#e50914] transition-all"
                                style={{ width: `${ep.progressPct}%` }}
                              />
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* Tab 3: Participants (LiveKit Crew + Camera Tiles + Sync Check) */}
              {activeTab === 'participants' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-extrabold uppercase text-black tracking-wider">
                      On the Couch ({crewMembers.length})
                    </div>
                    <button
                      type="button"
                      onClick={pullAndCatchUpSync}
                      className="px-2.5 py-1 rounded-lg bg-black hover:bg-[#e50914] text-white text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <IoSync size={12} />
                      <span>Sync All</span>
                    </button>
                  </div>
                  {crewMembers.map((p) => (
                    <div key={p.identity} className="p-3 rounded-xl border-2 border-black bg-white shadow-[3px_3px_0px_#0a0a0a] space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`h-9 w-9 rounded-full font-display font-bold flex items-center justify-center text-sm text-white shrink-0 ${p.isLocal ? 'bg-[#e50914]' : 'bg-black'}`}>
                            {p.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-black truncate">{p.name}</div>
                            <div className="text-xs text-zinc-500 font-medium flex items-center gap-1.5">
                              <span>{p.micOn ? 'Mic On' : 'Muted'}</span>
                              <span>•</span>
                              <span>{lkConnected ? `${driftMs}ms sync` : 'Connecting'}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {userRole === 'host' && !p.isLocal && (
                            <button
                              type="button"
                              onClick={() => {
                                if (lkRoomRef.current && lkRoomRef.current.state === 'connected') {
                                  try {
                                    const payload = { type: 'HOST_MUTE_PARTICIPANT', targetIdentity: p.identity };
                                    const encoded = new TextEncoder().encode(JSON.stringify(payload));
                                    lkRoomRef.current.localParticipant.publishData(encoded, { reliable: true }).catch(() => {});
                                  } catch {}
                                }
                              }}
                              className="px-2 py-0.5 rounded bg-black hover:bg-[#e50914] text-white text-[10px] font-bold transition-colors cursor-pointer"
                              title="Host mute this participant"
                            >
                              Mute Mic
                            </button>
                          )}
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${p.isLocal ? 'bg-[#e50914] text-white' : 'bg-black text-white'}`}>
                            {p.isLocal ? 'You' : 'Live'}
                          </span>
                        </div>
                      </div>
                      {p.camOn && p.videoTrack && <CrewVideoTile track={p.videoTrack} />}
                    </div>
                  ))}
                </div>
              )}

              {/* Tab 4: Media Source + Custom B2 Uploader */}
              {activeTab === 'media' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {userRole !== 'host' ? (
                    <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center p-6 text-zinc-500">
                      <div className="h-12 w-12 rounded-2xl bg-[#f6f3ee] border-2 border-black flex items-center justify-center text-[#e50914] mb-3 shadow-[3px_3px_0px_#0a0a0a]">
                        <IoFilm size={24} />
                      </div>
                      <h4 className="font-display font-bold text-base text-black">
                        Host Controls Media
                      </h4>
                      <p className="text-xs text-zinc-600 mt-1 max-w-[240px] font-medium leading-relaxed">
                        Only the room host can switch videos or load new streams. Your player is automatically synchronized.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div>
                        <h3 className="font-display font-bold text-lg text-black">Switch Media</h3>
                        <p className="text-xs text-zinc-700 font-medium mt-0.5">
                          Controls sync for the entire watch party.
                        </p>
                      </div>

                  {/* Mode A: YouTube */}
                  <form onSubmit={handleApplyYoutubeUrl} className="space-y-2 pt-3 border-t-2 border-black/10">
                    <label className="text-xs font-extrabold text-black uppercase tracking-wider flex items-center gap-1.5">
                      <IoPlay className="text-[#e50914]" />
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

                  {/* Mode D: External Web / Series URL */}
                  <form onSubmit={handleApplyExternalUrl} className="space-y-2 pt-3 border-t-2 border-black/10">
                    <label className="text-xs font-extrabold text-black uppercase tracking-wider flex items-center gap-1.5">
                      <IoGlobeOutline className="text-[#e50914]" />
                      <span>Web / Series Stream URL</span>
                    </label>
                    <input
                      type="url"
                      value={externalUrlInput}
                      onChange={(e) => setExternalUrlInput(e.target.value)}
                      placeholder="https://site.com/series/ep-1 or .mp4 link"
                      className="w-full px-3 py-2.5 rounded-xl bg-white border-2 border-black text-xs font-semibold text-black focus:outline-none focus:border-[#e50914]"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-[#e50914] hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      Load Web / Series URL
                    </button>
                  </form>

                  {/* Mode B: Custom Backblaze B2 Upload & Episode Folder */}
                  <div className="space-y-2.5 pt-3 border-t-2 border-black/10">
                    <label className="text-xs font-extrabold text-black uppercase tracking-wider flex items-center gap-1.5">
                      <IoFilm className="text-[#e50914]" />
                      <span>Backblaze B2 &amp; Episode Folder</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => folderInputRef.current?.click()}
                      className="w-full py-2.5 px-3 rounded-xl bg-black hover:bg-[#e50914] text-white text-xs font-bold flex items-center justify-center gap-2 border-2 border-black transition-colors cursor-pointer"
                    >
                      <RiFolderVideoFill size={15} />
                      <span>Choose Episode Folder (Netflix Queue)</span>
                    </button>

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
                      <IoCloudUpload size={22} className="text-[#e50914]" />
                      <span className="text-xs font-extrabold text-black">
                        Drop Single Video or Click to Upload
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
                        {savedAssets.slice(0, 6).map((asset) => (
                          <div key={asset.id} className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setB2VideoUrl(asset.playbackUrl);
                                setB2VideoTitle(asset.title);
                                setPlaybackMode('modeB');
                              }}
                              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-black bg-white hover:bg-black hover:text-white text-left text-xs font-bold truncate transition-colors cursor-pointer"
                            >
                              ▶ {asset.title}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAsset(asset.id)}
                              disabled={deletingAsset === asset.id}
                              className="p-2 rounded-xl border border-red-500/40 hover:bg-red-950 text-[#e50914] hover:text-white transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                              title="Delete video"
                            >
                              <IoTrash size={13} />
                            </button>
                          </div>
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
                      <IoRadio className="text-[#e50914]" />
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
                </>
              )}
            </div>
          )}
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* ── DESKTOP SOCIAL SHARE MODAL (WhatsApp, IG, Telegram, X, Facebook + Copy) ── */}
      {shareModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setShareModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white text-black border-4 border-black shadow-[8px_8px_0px_#e50914] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-8 w-8 rounded-lg bg-[#e50914] text-white flex items-center justify-center">
                  <IoShareSocial size={18} />
                </span>
                <h3 className="font-display font-bold text-xl text-black">
                  Invite the Couch Crew
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                className="h-8 w-8 rounded-lg border-2 border-black hover:bg-black hover:text-white flex items-center justify-center cursor-pointer"
                aria-label="Close share modal"
              >
                <IoClose size={18} />
              </button>
            </div>

            <div className="grid grid-cols-5 gap-2">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Join my Tansley watch party "${initialRoomName}": ${shareUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl border-2 border-black bg-[#25D366] text-white hover:scale-105 transition-transform"
              >
                <FaWhatsapp size={20} />
                <span className="text-[10px] font-extrabold">WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  handleCopyLink();
                  window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
                }}
                className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl border-2 border-black bg-[#E4405F] text-white hover:scale-105 transition-transform cursor-pointer"
                title="Copies room link & opens Instagram"
              >
                <FaInstagram size={20} />
                <span className="text-[10px] font-extrabold">Instagram</span>
              </button>

              <a
                href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(`Join "${initialRoomName}" on Tansley!`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl border-2 border-black bg-[#26A5E4] text-white hover:scale-105 transition-transform"
              >
                <FaTelegramPlane size={20} />
                <span className="text-[10px] font-extrabold">Telegram</span>
              </a>

              <a
                href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(`Watch party live on Tansley: ${initialRoomName}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl border-2 border-black bg-black text-white hover:scale-105 transition-transform"
              >
                <FaXTwitter size={20} />
                <span className="text-[10px] font-extrabold">X</span>
              </a>

              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl border-2 border-black bg-[#1877F2] text-white hover:scale-105 transition-transform"
              >
                <FaFacebookF size={20} />
                <span className="text-[10px] font-extrabold">Facebook</span>
              </a>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 px-3 py-2 rounded-xl bg-[#f6f3ee] border-2 border-black text-xs font-bold text-black truncate"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3.5 py-2 rounded-xl bg-[#e50914] hover:bg-red-700 text-white border-2 border-black text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedLink ? <IoCheckmark size={14} /> : <IoCopyOutline size={14} />}
                <span>{copiedLink ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useState, useEffect, useRef, useCallback } from 'react';
import type {
  ChatMessage,
  ChatThread as ChatThreadType,
  ResponseMode,
  SourceCitation,
  StreamEventPayload,
  ViewMode,
} from './types.ts';
import { SpiderWebCanvas } from './components/SpiderWebCanvas.tsx';
import { RedBlackSpider, type SpiderRepairTarget } from './components/RedBlackSpider.tsx';
import { SpiderJumpscare } from './components/SpiderJumpscare.tsx';
import { WebMark } from './components/WebMark.tsx';
import { ChatThread } from './components/ChatThread.tsx';
import { RadialWebMap } from './components/RadialWebMap.tsx';
import { Composer } from './components/Composer.tsx';
import { HistoryDrawer } from './components/HistoryDrawer.tsx';
import { CodesDrawer } from './components/CodesDrawer.tsx';
import { TranslatorPanel } from './components/TranslatorPanel.tsx';
import { WebGamesPanel } from './components/WebGamesPanel.tsx';
import { BeatMakerModal } from './components/BeatMakerModal.tsx';
import { SpiderIntroSplash } from './components/SpiderIntroSplash.tsx';
import { CalculatorPanel } from './components/CalculatorPanel.tsx';
import { QuizPanel } from './components/QuizPanel.tsx';
import { WebClock } from './components/WebClock.tsx';
import { NameGateScreen, type WebChatIdentity } from './components/NameGateScreen.tsx';
import { WebChatDrawer, type WebChatMessage } from './components/WebChatDrawer.tsx';
import { NameResetScreen } from './components/NameResetScreen.tsx';
import {
  ClockHubModal,
  loadAlarms,
  saveAlarms,
  loadReminders,
  saveReminders,
  type AlarmItem,
  type ReminderItem,
  type ClockTimerState,
} from './components/ClockHubModal.tsx';
import {
  playClockChime,
  playClockCrack,
  playSpiderFixChime,
  playSpiderWarning,
  stopSpiderWarning,
  unlockClockAudio,
} from './lib/clockAudio.ts';
import { WebStoreDrawer } from './components/WebStoreDrawer.tsx';
import { InstalledAppsPanel } from './components/InstalledAppsPanel.tsx';
import { ThreeDViewModal } from './components/ThreeDViewModal.tsx';
import {
  SilkNotesModal,
  SoundStudioModal,
  FocusTimerModal,
  PaletteLabModal,
} from './components/StoreUtilityModals.tsx';
import {
  SketchPadModal,
  TodoListModal,
  HabitTrackerModal,
  UnitConverterModal,
  PasswordGenModal,
  DiceCoinModal,
} from './components/ExtraStoreModals.tsx';
import {
  BreathingModal,
  FlashcardsModal,
  MarkdownLabModal,
  PianoSynthModal,
  SpinWheelModal,
  StopwatchModal,
} from './components/MoreStoreModals.tsx';
import {
  MorseCodeModal,
  PixelArtModal,
  ReactionTestModal,
  TextLabModal,
  TypingTestModal,
  WaterTrackerModal,
} from './components/MegaStoreModals.tsx';
import {
  loadInstalledStoreApps,
  saveInstalledStoreApps,
  type StoreAppId,
} from './lib/webStoreCatalog.ts';
import { googleSignOut } from './lib/googleAuth.ts';
import { BellRing } from 'lucide-react';

const STORAGE_KEY = 'web_ai_threads_v1';
const MODE_STORAGE_KEY = 'web_ai_mode_v1';
const WEBCHAT_IDENTITY_KEY = 'web_chat_identity_v1';
const WEBCHAT_SAVED_NAMES_KEY = 'web_chat_saved_names_v1';
const WEBCHAT_CLIENT_ID_KEY = 'web_chat_client_id_v1';
const WEBCHAT_UID_KEY = 'web_user_uid_v1';

function loadSavedUid(): string | null {
  try {
    const raw = localStorage.getItem(WEBCHAT_UID_KEY);
    if (typeof raw === 'string' && /^\d{6}$/.test(raw.trim())) return raw.trim();
  } catch {
    // Ignore storage errors
  }
  return null;
}

function saveUid(uid: string | undefined): void {
  if (!uid || !/^\d{6}$/.test(uid)) return;
  try {
    localStorage.setItem(WEBCHAT_UID_KEY, uid);
  } catch {
    // Ignore storage errors
  }
}

function getOrCreateChatClientId(): string {
  try {
    const existing = localStorage.getItem(WEBCHAT_CLIENT_ID_KEY);
    if (typeof existing === 'string' && existing.length >= 16) {
      return existing;
    }
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(WEBCHAT_CLIENT_ID_KEY, created);
    return created;
  } catch {
    return '';
  }
}

function loadSavedAccountNames(): string[] {
  try {
    const raw = localStorage.getItem(WEBCHAT_SAVED_NAMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length >= 2).slice(0, 12);
  } catch {
    return [];
  }
}

function rememberAccountName(name: string): string[] {
  const clean = name.trim();
  if (clean.length < 2) return loadSavedAccountNames();
  const prev = loadSavedAccountNames().filter((n) => n.toLowerCase() !== clean.toLowerCase());
  const next = [clean, ...prev].slice(0, 12);
  try {
    localStorage.setItem(WEBCHAT_SAVED_NAMES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

function loadChatIdentity(): WebChatIdentity | null {
  try {
    const raw = localStorage.getItem(WEBCHAT_IDENTITY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WebChatIdentity>;
    if (
      typeof parsed?.name === 'string' &&
      typeof parsed?.key === 'string' &&
      typeof parsed?.token === 'string' &&
      parsed.name.trim().length >= 2 &&
      parsed.token.length >= 16
    ) {
      const savedUid =
        typeof parsed.uid === 'string' && /^\d{6}$/.test(parsed.uid)
          ? parsed.uid
          : loadSavedUid() || (/^\d{6}$/.test(parsed.key) ? parsed.key : undefined);
      if (savedUid) saveUid(savedUid);
      return {
        name: parsed.name,
        key: parsed.key,
        token: parsed.token,
        ...(savedUid ? { uid: savedUid } : {}),
        ...(typeof parsed.email === 'string' && parsed.email ? { email: parsed.email } : {}),
        ...(typeof parsed.googleName === 'string' && parsed.googleName
          ? { googleName: parsed.googleName }
          : {}),
        ...(parsed.isGoogle === true ? { isGoogle: true } : {}),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function deriveTitle(firstQuestion: string): string {
  const clean = firstQuestion.replace(/\s+/g, ' ').trim();
  if (clean.length <= 54) return clean;
  return `${clean.slice(0, 53)}…`;
}

function loadThreads(): ChatThreadType[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (t): t is ChatThreadType =>
          t &&
          typeof t.id === 'string' &&
          typeof t.title === 'string' &&
          Array.isArray(t.messages)
      )
      .map((t) => ({
        ...t,
        messages: t.messages.map((m) => ({ ...m, isStreaming: false })),
      }));
  } catch {
    return [];
  }
}

function loadMode(): ResponseMode {
  try {
    const raw = localStorage.getItem(MODE_STORAGE_KEY);
    if (raw === 'fast' || raw === 'verified' || raw === 'deep') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'fast';
}

export default function App() {
  const [threads, setThreads] = useState<ChatThreadType[]>(() => loadThreads());
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('thread');
  const [selectedMapNodeId, setSelectedMapNodeId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [codesOpen, setCodesOpen] = useState(false);
  const [showIntro, setShowIntro] = useState(true);

  const [input, setInput] = useState('');
  const [mode, setMode] = useState<ResponseMode>(() => loadMode());
  const [isStreaming, setIsStreaming] = useState(false);
  const [pulseSignal, setPulseSignal] = useState(0);
  const [tokenPulse, setTokenPulse] = useState(0);
  const [translatorOpen, setTranslatorOpen] = useState(false);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [beatMakerOpen, setBeatMakerOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const [appsDismissed, setAppsDismissed] = useState(false);
  const [spiderHidden, setSpiderHidden] = useState(false);
  const [crackLevel, setCrackLevel] = useState<0 | 1 | 2>(0);
  const [repairFlash, setRepairFlash] = useState(false);
  const [repairTarget, setRepairTarget] = useState<SpiderRepairTarget | null>(null);
  const [spiderAngry, setSpiderAngry] = useState(false);
  const [jumpscareActive, setJumpscareActive] = useState(false);
  const [jumpscareOrigin, setJumpscareOrigin] = useState<{ x: number; y: number } | null>(null);

  const repairSeqRef = useRef(0);
  const crackTimerRef = useRef<number | null>(null);
  const warnTimerRef = useRef<number | null>(null);
  const scareTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const scareCooldownRef = useRef(0);
  const isHoveringClockRef = useRef(false);
  const jumpscareActiveRef = useRef(false);
  const spiderAngryRef = useRef(false);
  const crackLevelRef = useRef<0 | 1 | 2>(0);
  const lastClockCenterRef = useRef<{ x: number; y: number } | null>(null);
  jumpscareActiveRef.current = jumpscareActive;
  spiderAngryRef.current = spiderAngry;
  crackLevelRef.current = crackLevel;

  const [chatUser, setChatUser] = useState<WebChatIdentity | null>(() => loadChatIdentity());
  const [chatClientId] = useState<string>(() => getOrCreateChatClientId());
  const provisioningUidRef = useRef(false);
  const [savedAccountNames, setSavedAccountNames] = useState<string[]>(() => {
    const names = loadSavedAccountNames();
    const current = loadChatIdentity();
    if (current?.name && !names.some((n) => n.toLowerCase() === current.name.toLowerCase())) {
      return rememberAccountName(current.name);
    }
    return names;
  });
  const [directoryVersion, setDirectoryVersion] = useState(0);
  const [webChatOpen, setWebChatOpen] = useState(false);
  const [webStoreOpen, setWebStoreOpen] = useState(false);
  const [installedApps, setInstalledApps] = useState<StoreAppId[]>(() => loadInstalledStoreApps());
  const [threeDViewOpen, setThreeDViewOpen] = useState(false);
  const [silkNotesOpen, setSilkNotesOpen] = useState(false);
  const [soundStudioOpen, setSoundStudioOpen] = useState(false);
  const [focusTimerOpen, setFocusTimerOpen] = useState(false);
  const [paletteLabOpen, setPaletteLabOpen] = useState(false);
  const [sketchPadOpen, setSketchPadOpen] = useState(false);
  const [todoListOpen, setTodoListOpen] = useState(false);
  const [habitTrackerOpen, setHabitTrackerOpen] = useState(false);
  const [unitConverterOpen, setUnitConverterOpen] = useState(false);
  const [passwordGenOpen, setPasswordGenOpen] = useState(false);
  const [diceCoinOpen, setDiceCoinOpen] = useState(false);
  const [flashcardsOpen, setFlashcardsOpen] = useState(false);
  const [pianoSynthOpen, setPianoSynthOpen] = useState(false);
  const [stopwatchOpen, setStopwatchOpen] = useState(false);
  const [markdownLabOpen, setMarkdownLabOpen] = useState(false);
  const [breathingOpen, setBreathingOpen] = useState(false);
  const [spinWheelOpen, setSpinWheelOpen] = useState(false);
  const [pixelArtOpen, setPixelArtOpen] = useState(false);
  const [reactionTestOpen, setReactionTestOpen] = useState(false);
  const [waterTrackerOpen, setWaterTrackerOpen] = useState(false);
  const [textLabOpen, setTextLabOpen] = useState(false);
  const [typingTestOpen, setTypingTestOpen] = useState(false);
  const [morseCodeOpen, setMorseCodeOpen] = useState(false);
  const [nameGateOpen, setNameGateOpen] = useState(false);
  const [nameResetOpen, setNameResetOpen] = useState(false);
  const [clockHubOpen, setClockHubOpen] = useState(false);
  const [alarms, setAlarms] = useState<AlarmItem[]>(() => loadAlarms());
  const [reminders, setReminders] = useState<ReminderItem[]>(() => loadReminders());
  const [timerState, setTimerState] = useState<ClockTimerState>({
    durationSec: 300,
    remainingMs: 0,
    running: false,
    endAt: null,
    label: 'Timer',
  });
  const [clockAlert, setClockAlert] = useState<{
    id: string;
    kind: 'alarm' | 'timer' | 'reminder';
    title: string;
    subtitle: string;
    sourceId?: string;
  } | null>(null);
  const [chatConnected, setChatConnected] = useState(false);
  const [onlineKeys, setOnlineKeys] = useState<Set<string>>(() => new Set());
  const [unreadByKey, setUnreadByKey] = useState<Record<string, number>>({});
  const [activePartnerKey, setActivePartnerKey] = useState<string | null>(null);
  const [incomingChatMsg, setIncomingChatMsg] = useState<WebChatMessage | null>(null);
  const [typingFromKey, setTypingFromKey] = useState<Record<string, boolean>>({});
  const chatWsRef = useRef<WebSocket | null>(null);
  const chatUserRef = useRef<WebChatIdentity | null>(chatUser);
  const webChatOpenRef = useRef(false);
  const activePartnerKeyRef = useRef<string | null>(null);
  const typingClearTimersRef = useRef<Record<string, number>>({});

  const abortRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const shouldStickToBottomRef = useRef(true);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const streamRafRef = useRef<number | null>(null);
  const lastTokenPulseMsRef = useRef(0);
  const activeStreamRef = useRef<{
    threadId: string;
    assistantId: string;
    target: string;
    shownLen: number;
    networkDone: boolean;
    finalMeta?: {
      elapsedMs: number;
      firstTokenMs?: number;
      sources: SourceCitation[];
      note?: string;
    };
  } | null>(null);

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? null;
  const messages = activeThread?.messages ?? [];
  const isLanding = messages.length === 0 && viewMode === 'thread';
  const showTranslator = translatorOpen;
  const showGames = gamesOpen;
  const showCalc = calcOpen;
  const showQuiz = quizOpen;
  const hasAppsKeyword = /(?:^|\s)\/apps?\b/i.test(input);
  const showApps = appsOpen || (hasAppsKeyword && !appsDismissed);
  const hasOverlayPanel =
    showTranslator || showGames || showCalc || showQuiz || showApps;

  useEffect(() => {
    if (!hasAppsKeyword && appsDismissed) {
      setAppsDismissed(false);
    }
  }, [hasAppsKeyword, appsDismissed]);

  useEffect(() => {
    if (/\bhat\s*ne\b/i.test(input)) {
      setSpiderHidden(true);
      setPulseSignal((n) => n + 1);
    } else if (/\bavi\s*ja\b/i.test(input)) {
      setSpiderHidden(false);
      setPulseSignal((n) => n + 1);
    }
  }, [input]);

  // Persist threads safely
  useEffect(() => {
    try {
      const cleaned = threads.map((t) => ({
        ...t,
        messages: t.messages.map((m) => ({ ...m, isStreaming: false })),
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned.slice(0, 60)));
    } catch {
      // Ignore quota failures
    }
  }, [threads]);

  useEffect(() => {
    saveAlarms(alarms);
  }, [alarms]);

  useEffect(() => {
    saveReminders(reminders);
  }, [reminders]);

  const timerRef = useRef(timerState);
  const alarmsRef = useRef(alarms);
  const remindersRef = useRef(reminders);
  useEffect(() => {
    timerRef.current = timerState;
  }, [timerState]);
  useEffect(() => {
    alarmsRef.current = alarms;
  }, [alarms]);
  useEffect(() => {
    remindersRef.current = reminders;
  }, [reminders]);

  // Background tick for countdown timer, alarms, and reminders (works even when Clock page is closed)
  useEffect(() => {
    const id = window.setInterval(() => {
      const nowMs = Date.now();
      const nowDate = new Date(nowMs);

      const curTimer = timerRef.current;
      if (curTimer.running && curTimer.endAt) {
        const rem = curTimer.endAt - nowMs;
        if (rem <= 0) {
          const nextTimer = { ...curTimer, remainingMs: 0, running: false, endAt: null };
          timerRef.current = nextTimer;
          setTimerState(nextTimer);
          playClockChime();
          setClockAlert({
            id: `timer-${nowMs}`,
            kind: 'timer',
            title: curTimer.label || 'Timer finished!',
            subtitle: 'Countdown reached 00:00',
          });
        } else {
          setTimerState((prev) => (prev.running ? { ...prev, remainingMs: rem } : prev));
        }
      }

      const p = (n: number) => String(n).padStart(2, '0');
      const hhmm = `${p(nowDate.getHours())}:${p(nowDate.getMinutes())}`;
      const dayKey = `${nowDate.getFullYear()}-${p(nowDate.getMonth() + 1)}-${p(nowDate.getDate())} ${hhmm}`;
      const weekday = nowDate.getDay();

      let alarmChanged = false;
      let firedAlarm: AlarmItem | null = null;
      const nextAlarms = alarmsRef.current.map((a) => {
        if (!a.enabled || a.time !== hhmm || a.lastTriggeredKey === dayKey) return a;
        if (a.days.length > 0 && !a.days.includes(weekday)) return a;
        alarmChanged = true;
        firedAlarm = a;
        return {
          ...a,
          lastTriggeredKey: dayKey,
          enabled: a.days.length === 0 ? false : a.enabled,
        };
      });
      if (alarmChanged && firedAlarm) {
        const triggered = firedAlarm as AlarmItem;
        alarmsRef.current = nextAlarms;
        setAlarms(nextAlarms);
        playClockChime();
        setClockAlert({
          id: `alarm-${triggered.id}-${nowMs}`,
          kind: 'alarm',
          title: triggered.label || 'Alarm',
          subtitle: `Alarm for ${hhmm}`,
          sourceId: triggered.id,
        });
      }

      let remChanged = false;
      let firedReminder: ReminderItem | null = null;
      const nextReminders = remindersRef.current.map((r) => {
        if (r.done || r.notified || r.dueAt > nowMs) return r;
        remChanged = true;
        firedReminder = r;
        return { ...r, notified: true };
      });
      if (remChanged && firedReminder) {
        const due = firedReminder as ReminderItem;
        remindersRef.current = nextReminders;
        setReminders(nextReminders);
        playClockChime();
        setClockAlert({
          id: `rem-${due.id}-${nowMs}`,
          kind: 'reminder',
          title: due.title,
          subtitle: 'Reminder due now',
          sourceId: due.id,
        });
      }
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage failures
    }
  }, [mode]);

  useEffect(() => {
    chatUserRef.current = chatUser;
  }, [chatUser]);

  useEffect(() => {
    webChatOpenRef.current = webChatOpen;
  }, [webChatOpen]);

  useEffect(() => {
    activePartnerKeyRef.current = activePartnerKey;
  }, [activePartnerKey]);

  // Automatically assign or verify this user's unique 6-digit UID (always preserving previous UID)
  const provisionUid = useCallback(
    async (existingToken?: string, preferredUid?: string) => {
      if (provisioningUidRef.current) return;
      provisioningUidRef.current = true;
      try {
        const persistedUid = preferredUid || chatUserRef.current?.uid || loadSavedUid() || undefined;
        const res = await fetch('/api/webchat/uid', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(existingToken ? { token: existingToken } : {}),
            ...(chatClientId ? { clientId: chatClientId } : {}),
            ...(persistedUid ? { preferredUid: persistedUid } : {}),
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          uid?: string;
          key?: string;
          name?: string;
          token?: string;
        };
        if (!data.uid || !data.key || !data.name) return;

        const nextToken = data.token || existingToken;
        if (!nextToken) return;

        const nextIdentity: WebChatIdentity = {
          uid: data.uid,
          key: data.key,
          name: data.name,
          token: nextToken,
        };
        saveUid(data.uid);
        setChatUser(nextIdentity);
        try {
          localStorage.setItem(WEBCHAT_IDENTITY_KEY, JSON.stringify(nextIdentity));
        } catch {
          // Ignore storage quota errors
        }
      } catch {
        // Ignore transient network errors
      } finally {
        provisioningUidRef.current = false;
      }
    },
    [chatClientId]
  );

  useEffect(() => {
    let cancelled = false;

    if (!chatUser?.token || !chatUser?.uid) {
      void provisionUid(chatUser?.token, chatUser?.uid || loadSavedUid() || undefined);
      return () => {
        cancelled = true;
      };
    }

    saveUid(chatUser.uid);

    fetch('/api/webchat/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: chatUser.token,
        ...(chatClientId ? { clientId: chatClientId } : {}),
      }),
    })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          void provisionUid(chatUser.token, chatUser.uid || loadSavedUid() || undefined);
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { uid?: string; name?: string; key?: string };
          if (
            data.uid &&
            data.name &&
            data.key &&
            (data.uid !== chatUser.uid || data.name !== chatUser.name || data.key !== chatUser.key)
          ) {
            const updated: WebChatIdentity = {
              ...chatUser,
              uid: data.uid,
              name: data.name,
              key: data.key,
            };
            saveUid(data.uid);
            setChatUser(updated);
            try {
              localStorage.setItem(WEBCHAT_IDENTITY_KEY, JSON.stringify(updated));
            } catch {
              // Ignore
            }
          }
        }
      })
      .catch(() => {
        // Ignore transient network errors
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatClientId]);

  // Persistent real-time WebSocket connection for WebChat messages & presence
  useEffect(() => {
    if (!chatUser) {
      setChatConnected(false);
      setOnlineKeys(new Set());
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const connect = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/webchat`);
      chatWsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        ws.send(JSON.stringify({ type: 'auth', token: chatUser.token }));
      };

      ws.onmessage = (event) => {
        if (cancelled) return;
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            key?: string;
            oldKey?: string;
            name?: string;
            onlineKeys?: string[];
            message?: WebChatMessage;
            fromKey?: string;
            isTyping?: boolean;
          };
          if (msg.type === 'auth_ok') {
            attempt = 0;
            setChatConnected(true);
            if (Array.isArray(msg.onlineKeys)) {
              setOnlineKeys(new Set(msg.onlineKeys));
            }
          } else if (msg.type === 'auth_error') {
            cancelled = true;
            setChatConnected(false);
            // Keep the saved UID and silently refresh the session token instead of wiping identity
            const previousUid = chatUserRef.current?.uid || loadSavedUid() || undefined;
            void provisionUid(undefined, previousUid);
          } else if (msg.type === 'presence' && Array.isArray(msg.onlineKeys)) {
            setOnlineKeys(new Set(msg.onlineKeys));
          } else if (msg.type === 'user_joined') {
            setDirectoryVersion((v) => v + 1);
          } else if (
            msg.type === 'user_renamed' &&
            typeof msg.oldKey === 'string' &&
            typeof msg.key === 'string'
          ) {
            const oldKey = msg.oldKey;
            const newKey = msg.key;
            setDirectoryVersion((v) => v + 1);
            if (oldKey !== newKey) {
              setUnreadByKey((prev) => {
                if (!prev[oldKey]) return prev;
                const next = { ...prev };
                next[newKey] = (next[newKey] ?? 0) + next[oldKey];
                delete next[oldKey];
                return next;
              });
              if (activePartnerKeyRef.current === oldKey) {
                setActivePartnerKey(newKey);
              }
            }
          } else if (msg.type === 'user_removed' && typeof msg.key === 'string') {
            const removedKey = msg.key;
            setDirectoryVersion((v) => v + 1);
            setUnreadByKey((prev) => {
              if (!prev[removedKey]) return prev;
              const next = { ...prev };
              delete next[removedKey];
              return next;
            });
            if (activePartnerKeyRef.current === removedKey) {
              setActivePartnerKey(null);
            }
          } else if (msg.type === 'typing' && typeof msg.fromKey === 'string') {
            const fk = msg.fromKey;
            setTypingFromKey((prev) => ({ ...prev, [fk]: Boolean(msg.isTyping) }));
            if (typingClearTimersRef.current[fk]) {
              window.clearTimeout(typingClearTimersRef.current[fk]);
            }
            if (msg.isTyping) {
              typingClearTimersRef.current[fk] = window.setTimeout(() => {
                setTypingFromKey((prev) => ({ ...prev, [fk]: false }));
              }, 3000);
            }
          } else if (msg.type === 'message' && msg.message) {
            const incoming = msg.message;
            setIncomingChatMsg(incoming);
            if (incoming.fromKey !== chatUser.key) {
              const viewingPartner =
                webChatOpenRef.current && activePartnerKeyRef.current === incoming.fromKey;
              if (!viewingPartner) {
                setUnreadByKey((prev) => ({
                  ...prev,
                  [incoming.fromKey]: (prev[incoming.fromKey] ?? 0) + 1,
                }));
              }
            }
          }
        } catch {
          // Ignore malformed event
        }
      };

      ws.onclose = () => {
        if (chatWsRef.current === ws) chatWsRef.current = null;
        if (!cancelled) {
          setChatConnected(false);
          const delay = Math.min(8000, 800 * Math.pow(1.6, attempt));
          attempt += 1;
          reconnectTimer = window.setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    };

    connect();
    return () => {
      cancelled = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      Object.values(typingClearTimersRef.current).forEach((t) => window.clearTimeout(t));
      typingClearTimersRef.current = {};
      if (chatWsRef.current) {
        chatWsRef.current.close();
        chatWsRef.current = null;
      }
    };
  }, [chatUser, provisionUid]);

  const handleCompleteNameGate = useCallback((identity: WebChatIdentity) => {
    try {
      localStorage.setItem(WEBCHAT_IDENTITY_KEY, JSON.stringify(identity));
    } catch {
      // Ignore storage errors
    }
    setSavedAccountNames(rememberAccountName(identity.name));
    setChatUser(identity);
    setActivePartnerKey(null);
    setUnreadByKey({});
    setNameGateOpen(false);
  }, []);

  const handleChangeChatName = useCallback(() => {
    // Keep existing signed-in account and server accounts intact until the user actually switches
    setWebChatOpen(false);
    setNameResetOpen(false);
    setCodesOpen(false);
    setHistoryOpen(false);
    setClockHubOpen(false);
    setNameGateOpen(true);
  }, []);

  const handleOpenResetName = useCallback(() => {
    setWebChatOpen(false);
    setCodesOpen(false);
    setHistoryOpen(false);
    setClockHubOpen(false);
    if (chatUserRef.current) {
      setNameGateOpen(false);
      setNameResetOpen(true);
    } else {
      setNameResetOpen(false);
      setNameGateOpen(true);
    }
  }, []);

  const handleNameUpdated = useCallback((updated: WebChatIdentity, oldName: string) => {
    try {
      localStorage.setItem(WEBCHAT_IDENTITY_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage errors
    }
    const nextSaved = [
      updated.name,
      ...loadSavedAccountNames().filter(
        (n) =>
          n.toLowerCase() !== oldName.toLowerCase() &&
          n.toLowerCase() !== updated.name.toLowerCase()
      ),
    ].slice(0, 12);
    try {
      localStorage.setItem(WEBCHAT_SAVED_NAMES_KEY, JSON.stringify(nextSaved));
    } catch {
      // Ignore storage errors
    }
    setSavedAccountNames(nextSaved);
    setChatUser(updated);
  }, []);

  useEffect(() => {
    const trimmed = input.trimEnd();
    if (/(?:^|\s)\/\s*res(?:et)?\s*name$/i.test(trimmed)) {
      setInput('');
      handleOpenResetName();
    }
  }, [input, handleOpenResetName]);

  const handleActivePartnerChange = useCallback((partnerKey: string | null) => {
    setActivePartnerKey(partnerKey);
    if (partnerKey) {
      setUnreadByKey((prev) => {
        if (!prev[partnerKey]) return prev;
        const next = { ...prev };
        delete next[partnerKey];
        return next;
      });
    }
  }, []);

  const handleSendWebChatMessage = useCallback(
    (toName: string, text: string, id: string): boolean => {
      const ws = chatWsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return false;
      ws.send(JSON.stringify({ type: 'send', id, toName, text }));
      return true;
    },
    []
  );

  const handleSendWebChatTyping = useCallback((toKey: string, isTyping: boolean) => {
    const ws = chatWsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'typing', toKey, isTyping }));
  }, []);



  // Smooth auto-scroll during streaming when user is near the bottom
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || viewMode !== 'thread') return;
    if (shouldStickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, viewMode]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldStickToBottomRef.current = distanceFromBottom < 120;
  };

  const cancelStreamRaf = useCallback(() => {
    if (streamRafRef.current !== null) {
      cancelAnimationFrame(streamRafRef.current);
      streamRafRef.current = null;
    }
    activeStreamRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cancelStreamRaf();
      abortRef.current?.abort();
    };
  }, [cancelStreamRaf]);

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    const active = activeStreamRef.current;
    cancelStreamRaf();
    setIsStreaming(false);
    setThreads((prev) =>
      prev.map((t) => ({
        ...t,
        messages: t.messages.map((m) => {
          if (!m.isStreaming) return m;
          if (active && t.id === active.threadId && m.id === active.assistantId) {
            return {
              ...m,
              content: active.target.slice(0, Math.max(active.shownLen, m.content.length)),
              isStreaming: false,
            };
          }
          return { ...m, isStreaming: false };
        }),
      }))
    );
  }, [cancelStreamRaf]);

  const updateAssistantMessage = useCallback(
    (
      threadId: string,
      assistantId: string,
      updater: (msg: ChatMessage) => ChatMessage
    ) => {
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id !== threadId) return t;
          return {
            ...t,
            updatedAt: Date.now(),
            messages: t.messages.map((m) => (m.id === assistantId ? updater(m) : m)),
          };
        })
      );
    },
    []
  );

  const startSmoothPump = useCallback(() => {
    if (streamRafRef.current !== null) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = () => {
      const state = activeStreamRef.current;
      if (!state) {
        streamRafRef.current = null;
        return;
      }

      const remaining = state.target.length - state.shownLen;
      if (remaining > 0) {
        let nextLen: number;
        if (prefersReducedMotion) {
          nextLen = state.target.length;
        } else {
          // Adaptive silk pacing: smooth on short bursts, crisp catch-up on large bursts
          const step = state.networkDone
            ? Math.max(5, Math.ceil(remaining * 0.28))
            : Math.max(3, Math.min(30, Math.ceil(remaining * 0.16)));
          nextLen = Math.min(state.target.length, state.shownLen + step);
        }

        // Avoid splitting a UTF-16 surrogate pair mid-character
        const code = state.target.charCodeAt(nextLen - 1);
        if (nextLen < state.target.length && code >= 0xd800 && code <= 0xdbff) {
          nextLen = Math.min(state.target.length, nextLen + 1);
        }

        state.shownLen = nextLen;
        const slice = state.target.slice(0, nextLen);

        const now = performance.now();
        if (now - lastTokenPulseMsRef.current > 280) {
          lastTokenPulseMsRef.current = now;
          setTokenPulse((n) => n + 1);
        }

        updateAssistantMessage(state.threadId, state.assistantId, (m) => ({
          ...m,
          content: slice,
          isStreaming: true,
        }));

        if (nextLen < state.target.length || !state.networkDone) {
          streamRafRef.current = requestAnimationFrame(tick);
          return;
        }
      }

      if (state.networkDone && state.shownLen >= state.target.length) {
        const meta = state.finalMeta;
        const finalText = state.target;
        const { threadId, assistantId } = state;
        streamRafRef.current = null;
        activeStreamRef.current = null;
        setIsStreaming(false);
        updateAssistantMessage(threadId, assistantId, (m) => ({
          ...m,
          content: finalText,
          sources: meta?.sources ?? m.sources,
          elapsedMs: meta?.elapsedMs ?? m.elapsedMs,
          firstTokenMs: meta?.firstTokenMs ?? m.firstTokenMs,
          note: meta?.note ?? m.note,
          isStreaming: false,
          error: m.error || (!finalText ? 'No answer was returned. Please retry.' : undefined),
        }));
        return;
      }

      // Waiting for additional network deltas
      streamRafRef.current = null;
    };

    streamRafRef.current = requestAnimationFrame(tick);
  }, [updateAssistantMessage]);

  const runChatRequest = useCallback(
    async (
      threadId: string,
      assistantId: string,
      prompt: string,
      history: Array<{ role: 'user' | 'assistant'; content: string }>,
      requestMode: ResponseMode
    ) => {
      abortRef.current?.abort();
      cancelStreamRaf();
      const controller = new AbortController();
      abortRef.current = controller;

      activeStreamRef.current = {
        threadId,
        assistantId,
        target: '',
        shownLen: 0,
        networkDone: false,
      };
      lastTokenPulseMsRef.current = 0;

      setIsStreaming(true);
      setPulseSignal((n) => n + 1);
      shouldStickToBottomRef.current = true;

      let errored = false;
      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: prompt,
            history,
            mode: requestMode,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          errored = true;
          let errMsg = `Request failed (${res.status}).`;
          try {
            const errBody = (await res.json()) as { error?: string };
            if (errBody?.error) errMsg = errBody.error;
          } catch {
            // Keep default message
          }
          cancelStreamRaf();
          updateAssistantMessage(threadId, assistantId, (m) => ({
            ...m,
            isStreaming: false,
            error: errMsg,
          }));
          return;
        }

        if (!res.body) {
          errored = true;
          cancelStreamRaf();
          updateAssistantMessage(threadId, assistantId, (m) => ({
            ...m,
            isStreaming: false,
            error: 'Streaming response was empty. Please try again.',
          }));
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let latestSources: SourceCitation[] = [];

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;

            let event: StreamEventPayload;
            try {
              event = JSON.parse(jsonStr) as StreamEventPayload;
            } catch {
              continue;
            }

            if (event.type === 'first_token') {
              updateAssistantMessage(threadId, assistantId, (m) => ({
                ...m,
                firstTokenMs: event.firstTokenMs,
              }));
            } else if (event.type === 'delta') {
              const state = activeStreamRef.current;
              if (state) {
                state.target += event.text;
                startSmoothPump();
              }
            } else if (event.type === 'sources') {
              latestSources = event.sources;
              updateAssistantMessage(threadId, assistantId, (m) => ({
                ...m,
                sources: latestSources,
              }));
            } else if (event.type === 'done') {
              latestSources = event.sources.length > 0 ? event.sources : latestSources;
              const state = activeStreamRef.current;
              if (state) {
                state.networkDone = true;
                state.finalMeta = {
                  elapsedMs: event.elapsedMs,
                  firstTokenMs: event.firstTokenMs,
                  sources: latestSources,
                  note: event.note,
                };
                startSmoothPump();
              }
            } else if (event.type === 'error') {
              errored = true;
              const partial = activeStreamRef.current?.target ?? '';
              cancelStreamRaf();
              updateAssistantMessage(threadId, assistantId, (m) => ({
                ...m,
                content: partial || m.content,
                isStreaming: false,
                error: event.message,
              }));
            }
          }
        }

        // Flush any remaining buffered characters if the SSE closed without a trailing done frame
        if (!errored && activeStreamRef.current) {
          activeStreamRef.current.networkDone = true;
          startSmoothPump();
        }
      } catch (err) {
        errored = true;
        const partial = activeStreamRef.current?.target ?? '';
        cancelStreamRaf();
        if ((err as { name?: string })?.name === 'AbortError') {
          updateAssistantMessage(threadId, assistantId, (m) => ({
            ...m,
            content: partial || m.content,
            isStreaming: false,
          }));
        } else {
          const message =
            err instanceof Error ? err.message : 'Network error. Please try again.';
          updateAssistantMessage(threadId, assistantId, (m) => ({
            ...m,
            isStreaming: false,
            error: message,
          }));
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        // Only clear streaming immediately on error or when the rAF pump has already drained
        if (errored || !activeStreamRef.current) {
          setIsStreaming(false);
        }
      }
    },
    [cancelStreamRaf, startSmoothPump, updateAssistantMessage]
  );

  const sendMessage = useCallback(
    (overrideText?: string) => {
      const prompt = (overrideText ?? input).trim();
      if (!prompt) return;

      if (/^\/?\s*res(?:et)?\s*name$/i.test(prompt)) {
        if (!overrideText) setInput('');
        handleOpenResetName();
        return;
      }

      if (isStreaming) return;

      if (/^\/apps?$/i.test(prompt)) {
        setAppsDismissed(false);
        setAppsOpen(true);
        if (!overrideText) setInput('');
        return;
      }

      if (/^hat\s*ne$/i.test(prompt)) {
        setSpiderHidden(true);
        setPulseSignal((n) => n + 1);
        if (!overrideText) setInput('');
        return;
      }

      if (/^avi\s*ja$/i.test(prompt)) {
        setSpiderHidden(false);
        setPulseSignal((n) => n + 1);
        if (!overrideText) setInput('');
        return;
      }

      const improveMatch = prompt.match(
        /^improve\s+quize?\s+\[?(.+?)\]?\s+and\s+\[?(\d+\s*\/\s*\d+|\d+)\]?$/i
      );
      let apiPrompt = prompt;
      if (improveMatch) {
        const subj = improveMatch[1].trim();
        const score = improveMatch[2].replace(/\s+/g, '');
        setQuizOpen(false);
        apiPrompt = `I scored ${score} on a ${subj} quiz. Please help me improve my score:
1. Briefly encourage me and explain the key ${subj} concepts where learners commonly lose marks at this score.
2. Give 4 crisp, easy-to-remember tips or memory tricks.
3. Give me 3 quick practice multiple-choice questions (A, B, C, D) on ${subj} with the answers and 1-line explanations at the bottom.
4. End with a short 5-minute action plan to hit a top score next time.`;
      }

      const now = Date.now();
      const userMsg: ChatMessage = {
        id: makeId(),
        role: 'user',
        content: prompt,
        createdAt: now,
      };
      const assistantMsg: ChatMessage = {
        id: makeId(),
        role: 'assistant',
        content: '',
        createdAt: now,
        mode,
        parentId: userMsg.id,
        isStreaming: true,
      };

      let targetThreadId = activeThreadId;
      let priorHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];

      if (!targetThreadId || !threads.some((t) => t.id === targetThreadId)) {
        const newThreadId = makeId();
        targetThreadId = newThreadId;
        const newThread: ChatThreadType = {
          id: newThreadId,
          title: deriveTitle(prompt),
          createdAt: now,
          updatedAt: now,
          messages: [userMsg, assistantMsg],
        };
        setThreads((prev) => [newThread, ...prev]);
        setActiveThreadId(newThreadId);
      } else {
        const existing = threads.find((t) => t.id === targetThreadId);
        priorHistory = (existing?.messages ?? [])
          .filter((m) => !m.error && m.content.trim().length > 0)
          .map((m) => ({ role: m.role, content: m.content }));

        setThreads((prev) =>
          prev.map((t) =>
            t.id === targetThreadId
              ? {
                  ...t,
                  updatedAt: now,
                  messages: [...t.messages, userMsg, assistantMsg],
                }
              : t
          )
        );
      }

      setInput('');
      setSelectedMapNodeId(assistantMsg.id);
      void runChatRequest(targetThreadId, assistantMsg.id, apiPrompt, priorHistory, mode);
    },
    [input, isStreaming, mode, activeThreadId, threads, runChatRequest, handleOpenResetName]
  );

  const handleRetry = useCallback(
    (assistantMsgId: string) => {
      if (!activeThread || isStreaming) return;
      const idx = activeThread.messages.findIndex((m) => m.id === assistantMsgId);
      if (idx <= 0) return;

      // Find the immediately preceding user prompt
      let userPrompt = '';
      let userIdx = -1;
      for (let i = idx - 1; i >= 0; i--) {
        if (activeThread.messages[i].role === 'user') {
          userPrompt = activeThread.messages[i].content;
          userIdx = i;
          break;
        }
      }
      if (!userPrompt) return;

      const priorHistory = activeThread.messages
        .slice(0, userIdx)
        .filter((m) => !m.error && m.content.trim().length > 0)
        .map((m) => ({ role: m.role, content: m.content }));

      updateAssistantMessage(activeThread.id, assistantMsgId, (m) => ({
        ...m,
        content: '',
        error: undefined,
        sources: undefined,
        elapsedMs: undefined,
        mode,
        isStreaming: true,
      }));

      void runChatRequest(activeThread.id, assistantMsgId, userPrompt, priorHistory, mode);
    },
    [activeThread, isStreaming, mode, updateAssistantMessage, runChatRequest]
  );

  const handleNewChat = useCallback(() => {
    if (isStreaming) stopStreaming();
    setActiveThreadId(null);
    setSelectedMapNodeId(null);
    setViewMode('thread');
    setInput('');
    setTimeout(() => composerInputRef.current?.focus(), 0);
  }, [isStreaming, stopStreaming]);

  const handleSelectThread = useCallback(
    (id: string) => {
      if (isStreaming) stopStreaming();
      setActiveThreadId(id);
      setSelectedMapNodeId(null);
      setViewMode('thread');
      shouldStickToBottomRef.current = true;
    },
    [isStreaming, stopStreaming]
  );

  const handleDeleteThread = useCallback(
    (id: string) => {
      setThreads((prev) => prev.filter((t) => t.id !== id));
      if (activeThreadId === id) {
        setActiveThreadId(null);
        setSelectedMapNodeId(null);
      }
    },
    [activeThreadId]
  );

  const handleInspectInMap = useCallback((msgId: string) => {
    setSelectedMapNodeId(msgId);
    setViewMode('map');
  }, []);

  const handleFocusComposer = useCallback(() => {
    composerInputRef.current?.focus();
  }, []);

  const handleCloseTranslator = useCallback(() => {
    setTranslatorOpen(false);
  }, []);

  const handleCloseGames = useCallback(() => {
    setGamesOpen(false);
  }, []);



  const handleCloseCalc = useCallback(() => {
    setCalcOpen(false);
  }, []);

  const handleCloseQuiz = useCallback(() => {
    setQuizOpen(false);
  }, []);

  const handleCloseApps = useCallback(() => {
    setAppsOpen(false);
    setAppsDismissed(/(?:^|\s)\/apps?\b/i.test(input));
  }, [input]);

  const handleImproveQuiz = useCallback(
    (subject: string, scoreLabel: string) => {
      setQuizOpen(false);
      sendMessage(`IMPROVE QUIZ ${subject} AND ${scoreLabel}`);
    },
    [sendMessage]
  );

  const handleTranslateActivity = useCallback(() => {
    setPulseSignal((n) => n + 1);
  }, []);

  const clearClockHoverTimers = useCallback(() => {
    if (crackTimerRef.current !== null) {
      window.clearTimeout(crackTimerRef.current);
      crackTimerRef.current = null;
    }
    if (warnTimerRef.current !== null) {
      window.clearTimeout(warnTimerRef.current);
      warnTimerRef.current = null;
    }
    if (scareTimerRef.current !== null) {
      window.clearTimeout(scareTimerRef.current);
      scareTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const handleUnlock = () => {
      unlockClockAudio();
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
      clearClockHoverTimers();
      stopSpiderWarning();
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = null;
      }
    };
  }, [clearClockHoverTimers]);

  const handleClockHoverStart = useCallback(
    (center: { x: number; y: number }) => {
      if (jumpscareActiveRef.current || Date.now() < scareCooldownRef.current) return;
      clearClockHoverTimers();
      isHoveringClockRef.current = true;
      lastClockCenterRef.current = center;
      setSpiderAngry(false);

      // Only crack after continuously hovering for 3.5 seconds
      crackTimerRef.current = window.setTimeout(() => {
        if (!isHoveringClockRef.current || jumpscareActiveRef.current) return;
        const anchor = lastClockCenterRef.current ?? center;
        setCrackLevel(1);
        playClockCrack();
        repairSeqRef.current += 1;
        setRepairTarget({ x: anchor.x, y: anchor.y, seq: repairSeqRef.current });
      }, 3500);

      warnTimerRef.current = window.setTimeout(() => {
        if (!isHoveringClockRef.current || jumpscareActiveRef.current) return;
        setCrackLevel(2);
        setSpiderAngry(true);
        playClockCrack(true);
        playSpiderWarning();
        const anchor = lastClockCenterRef.current ?? center;
        repairSeqRef.current += 1;
        setRepairTarget({ x: anchor.x, y: anchor.y, seq: repairSeqRef.current });
      }, 5800);

      scareTimerRef.current = window.setTimeout(() => {
        if (!isHoveringClockRef.current || jumpscareActiveRef.current) return;
        stopSpiderWarning();
        scareCooldownRef.current = Date.now() + 6500;
        isHoveringClockRef.current = false;
        setSpiderAngry(false);
        setRepairTarget(null);
        setJumpscareOrigin(lastClockCenterRef.current ?? center);
        setJumpscareActive(true);
      }, 7300);
    },
    [clearClockHoverTimers]
  );

  const handleClockHoverEnd = useCallback(() => {
    isHoveringClockRef.current = false;
    clearClockHoverTimers();
    stopSpiderWarning();
    const wasAngry = spiderAngryRef.current || crackLevelRef.current === 2;
    setSpiderAngry(false);
    if (wasAngry && lastClockCenterRef.current) {
      // Let the spider calm down and stitch up the deep cracks
      repairSeqRef.current += 1;
      setRepairTarget({
        x: lastClockCenterRef.current.x,
        y: lastClockCenterRef.current.y,
        seq: repairSeqRef.current,
      });
    }
  }, [clearClockHoverTimers]);

  const handleClockRepairComplete = useCallback(() => {
    playSpiderFixChime();
    setRepairFlash(true);
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setRepairFlash(false);
      flashTimerRef.current = null;
    }, 480);

    if (!spiderAngryRef.current) {
      setCrackLevel(0);
    }
    if (!isHoveringClockRef.current) {
      setRepairTarget(null);
    }
  }, []);

  const handleOpenClockHub = useCallback(() => {
    clearClockHoverTimers();
    stopSpiderWarning();
    isHoveringClockRef.current = false;
    setSpiderAngry(false);
    setCrackLevel(0);
    setRepairTarget(null);
    setClockHubOpen(true);
  }, [clearClockHoverTimers]);

  const handleJumpscareDone = useCallback(() => {
    clearClockHoverTimers();
    stopSpiderWarning();
    isHoveringClockRef.current = false;
    setJumpscareActive(false);
    setCrackLevel(0);
    setSpiderAngry(false);
    setRepairTarget(null);
  }, [clearClockHoverTimers]);

  const handleInstallStoreApp = useCallback((id: StoreAppId) => {
    setInstalledApps((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      saveInstalledStoreApps(next);
      return next;
    });
  }, []);

  const handleUninstallStoreApp = useCallback((id: StoreAppId) => {
    setInstalledApps((prev) => {
      const next = prev.filter((item) => item !== id);
      saveInstalledStoreApps(next);
      return next;
    });
    if (id === 'web-chat') setWebChatOpen(false);
    else if (id === '3d-view') setThreeDViewOpen(false);
    else if (id === 'silk-notes') setSilkNotesOpen(false);
    else if (id === 'sound-studio') setSoundStudioOpen(false);
    else if (id === 'focus-timer') setFocusTimerOpen(false);
    else if (id === 'palette-lab') setPaletteLabOpen(false);
    else if (id === 'sketch-pad') setSketchPadOpen(false);
    else if (id === 'todo-list') setTodoListOpen(false);
    else if (id === 'habit-tracker') setHabitTrackerOpen(false);
    else if (id === 'unit-converter') setUnitConverterOpen(false);
    else if (id === 'password-gen') setPasswordGenOpen(false);
    else if (id === 'dice-coin') setDiceCoinOpen(false);
    else if (id === 'flashcards') setFlashcardsOpen(false);
    else if (id === 'piano-synth') setPianoSynthOpen(false);
    else if (id === 'stopwatch') setStopwatchOpen(false);
    else if (id === 'markdown-lab') setMarkdownLabOpen(false);
    else if (id === 'breathing') setBreathingOpen(false);
    else if (id === 'spin-wheel') setSpinWheelOpen(false);
    else if (id === 'web-games') setGamesOpen(false);
    else if (id === 'beat-maker') setBeatMakerOpen(false);
    else if (id === 'pixel-art') setPixelArtOpen(false);
    else if (id === 'reaction-test') setReactionTestOpen(false);
    else if (id === 'water-tracker') setWaterTrackerOpen(false);
    else if (id === 'text-lab') setTextLabOpen(false);
    else if (id === 'typing-test') setTypingTestOpen(false);
    else if (id === 'morse-code') setMorseCodeOpen(false);
    else if (id === 'translator') setTranslatorOpen(false);
    else if (id === 'calculator') setCalcOpen(false);
    else if (id === 'quiz') setQuizOpen(false);
  }, []);

  const handleOpenStoreApp = useCallback((id: StoreAppId) => {
    setWebStoreOpen(false);
    setAppsOpen(false);
    setAppsDismissed(true);
    if (id === 'web-chat') setWebChatOpen(true);
    else if (id === '3d-view') setThreeDViewOpen(true);
    else if (id === 'silk-notes') setSilkNotesOpen(true);
    else if (id === 'sound-studio') setSoundStudioOpen(true);
    else if (id === 'focus-timer') setFocusTimerOpen(true);
    else if (id === 'palette-lab') setPaletteLabOpen(true);
    else if (id === 'sketch-pad') setSketchPadOpen(true);
    else if (id === 'todo-list') setTodoListOpen(true);
    else if (id === 'habit-tracker') setHabitTrackerOpen(true);
    else if (id === 'unit-converter') setUnitConverterOpen(true);
    else if (id === 'password-gen') setPasswordGenOpen(true);
    else if (id === 'dice-coin') setDiceCoinOpen(true);
    else if (id === 'flashcards') setFlashcardsOpen(true);
    else if (id === 'piano-synth') setPianoSynthOpen(true);
    else if (id === 'stopwatch') setStopwatchOpen(true);
    else if (id === 'markdown-lab') setMarkdownLabOpen(true);
    else if (id === 'breathing') setBreathingOpen(true);
    else if (id === 'spin-wheel') setSpinWheelOpen(true);
    else if (id === 'web-games') setGamesOpen(true);
    else if (id === 'beat-maker') setBeatMakerOpen(true);
    else if (id === 'pixel-art') setPixelArtOpen(true);
    else if (id === 'reaction-test') setReactionTestOpen(true);
    else if (id === 'water-tracker') setWaterTrackerOpen(true);
    else if (id === 'text-lab') setTextLabOpen(true);
    else if (id === 'typing-test') setTypingTestOpen(true);
    else if (id === 'morse-code') setMorseCodeOpen(true);
    else if (id === 'translator') setTranslatorOpen(true);
    else if (id === 'calculator') setCalcOpen(true);
    else if (id === 'quiz') setQuizOpen(true);
  }, []);

  // Keyboard shortcuts: Cmd/Ctrl + K starts a fresh chat; Escape dismisses alert/signed-out drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        handleNewChat();
      } else if (e.key === 'Escape') {
        if (clockAlert) {
          setClockAlert(null);
        } else if (webChatOpen && !chatUser) {
          setWebChatOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleNewChat, clockAlert, webChatOpen, chatUser]);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#090A0F] text-[#E8ECF2]">
      {/* Living interactive spider web background */}
      <SpiderWebCanvas
        pulseSignal={pulseSignal}
        tokenPulse={tokenPulse}
        isStreaming={isStreaming}
        dimCenter={messages.length > 0 && viewMode === 'thread'}
        isLanding={isLanding}
      />

      {/* Always-visible articulated red-and-black spider overlay (puffs into red smoke when hidden with "hat ne" / returns on "avi ja") */}
      <RedBlackSpider
        isActive={isStreaming}
        pulseSignal={pulseSignal}
        hidden={spiderHidden}
        repairTarget={repairTarget}
        onRepairComplete={handleClockRepairComplete}
        angryMode={spiderAngry}
      />

      {/* Top Navigation Bar — responsive 2-row on mobile, single-row 3-zone on sm+ */}
      <header className="relative z-20 flex shrink-0 flex-col border-b border-white/10 bg-[#090A0F]/80 backdrop-blur-md sm:h-14 sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:px-6">
        {/* Top row on mobile / Zone 1 on desktop */}
        <div className="flex h-12 w-full items-center justify-between px-3.5 sm:h-auto sm:w-auto sm:px-0">
          <button
            type="button"
            onClick={handleNewChat}
            className="flex cursor-pointer shrink-0 items-center gap-2 whitespace-nowrap text-[#F8FAFC] transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
          >
            <WebMark size={22} active={isStreaming} className="text-[#E8ECF2]" />
            <span className="font-display text-lg font-semibold tracking-tight">Web</span>
          </button>

          {/* Mobile New chat button */}
          <button
            type="button"
            onClick={handleNewChat}
            className="cursor-pointer shrink-0 whitespace-nowrap rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-[#F2F5F9] transition-colors hover:border-[#E8A33D]/55 hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D] sm:hidden"
          >
            New chat
          </button>
        </div>

        {/* Zone 2: Clean single-line navigation tabs */}
        <nav
          className="no-scrollbar flex w-full items-center justify-between gap-2 overflow-x-auto border-t border-white/8 px-3 py-2 text-xs sm:w-auto sm:justify-center sm:gap-7 sm:overflow-visible sm:border-t-0 sm:px-0 sm:py-0 sm:text-sm"
          aria-label="Workspace views"
        >
          <button
            type="button"
            onClick={() => setViewMode('thread')}
            className={`relative cursor-pointer shrink-0 whitespace-nowrap py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D] ${
              viewMode === 'thread'
                ? 'text-[#F8FAFC] after:absolute after:right-0 after:bottom-[-8px] after:left-0 after:h-[1.5px] after:bg-[#E8A33D] sm:after:bottom-[-13px]'
                : 'text-[#98A2B3] hover:text-[#E8ECF2]'
            }`}
          >
            Thread
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`relative cursor-pointer shrink-0 whitespace-nowrap py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D] ${
              viewMode === 'map'
                ? 'text-[#F8FAFC] after:absolute after:right-0 after:bottom-[-8px] after:left-0 after:h-[1.5px] after:bg-[#E8A33D] sm:after:bottom-[-13px]'
                : 'text-[#98A2B3] hover:text-[#E8ECF2]'
            }`}
          >
            Web Map
          </button>
          <button
            type="button"
            onClick={() => setWebStoreOpen(true)}
            className="cursor-pointer shrink-0 whitespace-nowrap py-1 font-medium text-[#98A2B3] transition-colors hover:text-[#F5BE6B] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
          >
            Web Store
          </button>
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="cursor-pointer shrink-0 whitespace-nowrap py-1 font-medium text-[#98A2B3] transition-colors hover:text-[#E8ECF2] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
          >
            History
          </button>
          <button
            type="button"
            onClick={() => setCodesOpen(true)}
            className="cursor-pointer shrink-0 whitespace-nowrap py-1 font-medium text-[#98A2B3] transition-colors hover:text-[#F5BE6B] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
          >
            Codes
          </button>
        </nav>

        {/* Zone 3: Desktop primary action */}
        <div className="hidden shrink-0 items-center sm:flex">
          <button
            type="button"
            onClick={handleNewChat}
            className="cursor-pointer shrink-0 whitespace-nowrap rounded-lg border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-[#F2F5F9] transition-colors hover:border-[#E8A33D]/55 hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
          >
            New chat
          </button>
        </div>
      </header>

      {/* Main Viewport */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col">
        {viewMode === 'map' ? (
          <>
            <div className="min-h-0 flex-1">
              <RadialWebMap
                messages={messages}
                selectedNodeId={selectedMapNodeId}
                onSelectNode={setSelectedMapNodeId}
                onAskPrompt={(prompt) => sendMessage(prompt)}
                onFocusComposer={handleFocusComposer}
              />
            </div>
            <div className="shrink-0 border-t border-white/10 bg-[#090A0F]/72 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-6">
              <div className="mx-auto max-w-3xl">
                {hasOverlayPanel && (
                  <div className="silk-scroll mb-1 max-h-[62vh] overflow-y-auto pr-1">
                    {showApps && (
                      <InstalledAppsPanel
                        installedIds={installedApps}
                        onOpenApp={handleOpenStoreApp}
                        onDeleteApp={handleUninstallStoreApp}
                        onOpenStore={() => {
                          setAppsOpen(false);
                          setAppsDismissed(true);
                          setWebStoreOpen(true);
                        }}
                        onClose={handleCloseApps}
                      />
                    )}
                    {showCalc && <CalculatorPanel onClose={handleCloseCalc} />}
                    {showQuiz && (
                      <QuizPanel
                        onClose={handleCloseQuiz}
                        onImproveScore={handleImproveQuiz}
                      />
                    )}
                    {showGames && <WebGamesPanel onClose={handleCloseGames} />}
                    {showTranslator && (
                      <TranslatorPanel
                        onClose={handleCloseTranslator}
                        onTranslateActivity={handleTranslateActivity}
                      />
                    )}
                  </div>
                )}
                <Composer
                  value={input}
                  onChange={setInput}
                  onSubmit={() => sendMessage()}
                  onStop={stopStreaming}
                  mode={mode}
                  onModeChange={setMode}
                  isStreaming={isStreaming}
                  inputRef={composerInputRef}
                />
              </div>
            </div>
          </>
        ) : isLanding ? (
          <div className="silk-scroll relative flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
            {!hasOverlayPanel && (
              <div className="pointer-events-none absolute top-4 right-4 z-20 flex flex-col items-end text-right sm:top-6 sm:right-6 md:top-8 md:right-10">
                <h1 className="font-display text-2xl font-semibold leading-none tracking-tight text-[#F8FAFC] sm:text-3xl">
                  Web
                </h1>
                {chatUser && (
                  <p className="mt-1 font-mono text-xs font-semibold tracking-wider text-[#F5BE6B] sm:text-sm">
                    UID {chatUser.uid || chatUser.key}
                  </p>
                )}
              </div>
            )}
            <div
              className={`my-auto flex w-full flex-col items-center text-center transition-all duration-300 ${
                hasOverlayPanel ? 'max-w-3xl' : 'max-w-2xl'
              }`}
            >
              {!hasOverlayPanel && (
                <div className="relative z-30 mb-6 flex w-full justify-center pt-4 sm:pt-0">
                  <WebClock
                    onOpenHub={handleOpenClockHub}
                    activeTimerMs={timerState.remainingMs > 0 ? timerState.remainingMs : null}
                    enabledAlarmsCount={alarms.filter((a) => a.enabled).length}
                    crackLevel={crackLevel}
                    repairFlash={repairFlash}
                    onHoverStart={handleClockHoverStart}
                    onHoverEnd={handleClockHoverEnd}
                  />
                </div>
              )}

              <div className={`${hasOverlayPanel ? 'mt-0' : 'mt-2'} w-full text-left`}>
                {showApps && (
                  <InstalledAppsPanel
                    installedIds={installedApps}
                    onOpenApp={handleOpenStoreApp}
                        onDeleteApp={handleUninstallStoreApp}
                    onOpenStore={() => {
                      setAppsOpen(false);
                      setAppsDismissed(true);
                      setWebStoreOpen(true);
                    }}
                    onClose={handleCloseApps}
                  />
                )}
                {showCalc && <CalculatorPanel onClose={handleCloseCalc} />}
                {showQuiz && (
                  <QuizPanel
                    onClose={handleCloseQuiz}
                    onImproveScore={handleImproveQuiz}
                  />
                )}
                {showGames && <WebGamesPanel onClose={handleCloseGames} />}
                {showTranslator && (
                  <TranslatorPanel
                    onClose={handleCloseTranslator}
                    onTranslateActivity={handleTranslateActivity}
                  />
                )}
                <Composer
                  value={input}
                  onChange={setInput}
                  onSubmit={() => sendMessage()}
                  onStop={stopStreaming}
                  mode={mode}
                  onModeChange={setMode}
                  isStreaming={isStreaming}
                  inputRef={composerInputRef}
                  autoFocus
                  variant="hero"
                />
              </div>
            </div>
          </div>
        ) : (
          <>
            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="silk-scroll min-h-0 flex-1 overflow-y-auto"
            >
              <ChatThread
                messages={messages}
                onRetry={handleRetry}
                onInspectInMap={handleInspectInMap}
              />
            </div>

            <div className="shrink-0 bg-gradient-to-t from-[#090A0F] via-[#090A0F]/92 to-transparent px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
              <div className="mx-auto max-w-3xl">
                {hasOverlayPanel && (
                  <div className="silk-scroll mb-1 max-h-[62vh] overflow-y-auto pr-1">
                    {showApps && (
                      <InstalledAppsPanel
                        installedIds={installedApps}
                        onOpenApp={handleOpenStoreApp}
                        onDeleteApp={handleUninstallStoreApp}
                        onOpenStore={() => {
                          setAppsOpen(false);
                          setAppsDismissed(true);
                          setWebStoreOpen(true);
                        }}
                        onClose={handleCloseApps}
                      />
                    )}
                    {showCalc && <CalculatorPanel onClose={handleCloseCalc} />}
                    {showQuiz && (
                      <QuizPanel
                        onClose={handleCloseQuiz}
                        onImproveScore={handleImproveQuiz}
                      />
                    )}
                    {showGames && <WebGamesPanel onClose={handleCloseGames} />}
                    {showTranslator && (
                      <TranslatorPanel
                        onClose={handleCloseTranslator}
                        onTranslateActivity={handleTranslateActivity}
                      />
                    )}
                  </div>
                )}
                <Composer
                  value={input}
                  onChange={setInput}
                  onSubmit={() => sendMessage()}
                  onStop={stopStreaming}
                  mode={mode}
                  onModeChange={setMode}
                  isStreaming={isStreaming}
                  inputRef={composerInputRef}
                />
              </div>
            </div>
          </>
        )}
      </main>

      <HistoryDrawer
        open={historyOpen}
        threads={threads}
        activeThreadId={activeThreadId}
        onClose={() => setHistoryOpen(false)}
        onSelectThread={handleSelectThread}
        onDeleteThread={handleDeleteThread}
        onNewChat={handleNewChat}
      />

      <CodesDrawer
        open={codesOpen}
        onClose={() => setCodesOpen(false)}
        onTryCode={(code) => sendMessage(code)}
      />

      {chatUser ? (
        <WebChatDrawer
          open={webChatOpen}
          onClose={() => setWebChatOpen(false)}
          identity={chatUser}
          connected={chatConnected}
          onlineKeys={onlineKeys}
          unreadByKey={unreadByKey}
          activePartnerKey={activePartnerKey}
          onActivePartnerChange={handleActivePartnerChange}
          incomingMessage={incomingChatMsg}
          typingFromKey={typingFromKey}
          onSendMessage={handleSendWebChatMessage}
          onSendTyping={handleSendWebChatTyping}
          onChangeName={handleChangeChatName}
          directoryVersion={directoryVersion}
        />
      ) : (
        webChatOpen && (
          <div
            className="fixed inset-0 z-50 flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-label="Web chat"
          >
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
              onClick={() => setWebChatOpen(false)}
              aria-hidden="true"
            />
            <aside className="silk-weave-in relative z-10 flex h-[100dvh] w-full max-w-full flex-col border-l border-[#FF3B5C]/35 bg-[#0D0F17]/98 p-6 shadow-[-20px_0_60px_-20px_rgba(0,0,0,0.92)] backdrop-blur-md sm:h-full sm:max-w-md">
              <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                <h2 className="font-display text-base font-semibold text-[#F8FAFC]">Web chat</h2>
                <button
                  type="button"
                  onClick={() => setWebChatOpen(false)}
                  className="cursor-pointer rounded-lg px-2 py-1 text-xs text-[#98A2B3] hover:bg-white/8 hover:text-white"
                >
                  Close
                </button>
              </div>
              <div className="my-auto flex flex-col items-center gap-3 text-center">
                <p className="text-sm text-[#CBD5E1]">Assigning your unique UID code…</p>
              </div>
            </aside>
          </div>
        )
      )}

      {showIntro && <SpiderIntroSplash onContinue={() => setShowIntro(false)} />}
      {!showIntro && chatUser && nameResetOpen && (
        <NameResetScreen
          identity={chatUser}
          onClose={() => setNameResetOpen(false)}
          onUpdated={handleNameUpdated}
        />
      )}

      <ClockHubModal
        open={clockHubOpen}
        onClose={() => setClockHubOpen(false)}
        alarms={alarms}
        onAlarmsChange={setAlarms}
        reminders={reminders}
        onRemindersChange={setReminders}
        timer={timerState}
        onTimerChange={setTimerState}
      />

      {clockAlert && (
        <div
          role="alert"
          className="silk-weave-in fixed top-4 left-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border-2 border-[#FF2D55] bg-[#140A10]/96 px-4 py-3 shadow-[0_0_40px_-8px_rgba(255,45,85,0.75)] backdrop-blur-md"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <BellRing className="h-5 w-5 shrink-0 motion-safe:animate-bounce text-[#FF5C7A]" />
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold text-[#FFF1F4]">
                {clockAlert.title}
              </p>
              <p className="truncate text-xs text-[#FCA5A5]">{clockAlert.subtitle}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {(clockAlert.kind === 'alarm' || clockAlert.kind === 'reminder') && (
              <button
                type="button"
                onClick={() => {
                  const snoozeDue = Date.now() + 5 * 60_000;
                  const title = clockAlert.title;
                  if (clockAlert.kind === 'reminder' && clockAlert.sourceId) {
                    setReminders((prev) =>
                      prev.map((r) =>
                        r.id === clockAlert.sourceId
                          ? { ...r, dueAt: snoozeDue, notified: false }
                          : r
                      )
                    );
                  } else {
                    setReminders((prev) => [
                      ...prev,
                      {
                        id: `snooze-${Date.now().toString(36)}`,
                        title: `${title} (Snoozed)`,
                        dueAt: snoozeDue,
                        done: false,
                        notified: false,
                      },
                    ]);
                  }
                  setClockAlert(null);
                }}
                className="cursor-pointer rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20"
              >
                +5m
              </button>
            )}
            <button
              type="button"
              onClick={() => setClockAlert(null)}
              className="cursor-pointer rounded-lg bg-[#FF2D55] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#FF3B5C]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
      <WebStoreDrawer
        open={webStoreOpen}
        installedIds={installedApps}
        onClose={() => setWebStoreOpen(false)}
        onInstall={handleInstallStoreApp}
        onUninstall={handleUninstallStoreApp}
        onOpenApp={handleOpenStoreApp}
      />

      <ThreeDViewModal open={threeDViewOpen} onClose={() => setThreeDViewOpen(false)} />
      <SilkNotesModal open={silkNotesOpen} onClose={() => setSilkNotesOpen(false)} />
      <SoundStudioModal open={soundStudioOpen} onClose={() => setSoundStudioOpen(false)} />
      <FocusTimerModal open={focusTimerOpen} onClose={() => setFocusTimerOpen(false)} />
      <PaletteLabModal open={paletteLabOpen} onClose={() => setPaletteLabOpen(false)} />
      <SketchPadModal open={sketchPadOpen} onClose={() => setSketchPadOpen(false)} />
      <TodoListModal open={todoListOpen} onClose={() => setTodoListOpen(false)} />
      <HabitTrackerModal open={habitTrackerOpen} onClose={() => setHabitTrackerOpen(false)} />
      <UnitConverterModal open={unitConverterOpen} onClose={() => setUnitConverterOpen(false)} />
      <PasswordGenModal open={passwordGenOpen} onClose={() => setPasswordGenOpen(false)} />
      <DiceCoinModal open={diceCoinOpen} onClose={() => setDiceCoinOpen(false)} />
      <FlashcardsModal open={flashcardsOpen} onClose={() => setFlashcardsOpen(false)} />
      <PianoSynthModal open={pianoSynthOpen} onClose={() => setPianoSynthOpen(false)} />
      <StopwatchModal open={stopwatchOpen} onClose={() => setStopwatchOpen(false)} />
      <MarkdownLabModal open={markdownLabOpen} onClose={() => setMarkdownLabOpen(false)} />
      <BreathingModal open={breathingOpen} onClose={() => setBreathingOpen(false)} />
      <SpinWheelModal open={spinWheelOpen} onClose={() => setSpinWheelOpen(false)} />
      <BeatMakerModal open={beatMakerOpen} onClose={() => setBeatMakerOpen(false)} />
      <PixelArtModal open={pixelArtOpen} onClose={() => setPixelArtOpen(false)} />
      <ReactionTestModal open={reactionTestOpen} onClose={() => setReactionTestOpen(false)} />
      <WaterTrackerModal open={waterTrackerOpen} onClose={() => setWaterTrackerOpen(false)} />
      <TextLabModal open={textLabOpen} onClose={() => setTextLabOpen(false)} />
      <TypingTestModal open={typingTestOpen} onClose={() => setTypingTestOpen(false)} />
      <MorseCodeModal open={morseCodeOpen} onClose={() => setMorseCodeOpen(false)} />

      <SpiderJumpscare
        active={jumpscareActive}
        origin={jumpscareOrigin}
        onDone={handleJumpscareDone}
      />
    </div>
  );
}

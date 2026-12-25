import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Sparkles,
  X,
  Send,
  Mic,
  MicOff,
  Trash2,
  Loader2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { cn } from '@/lib/utils';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
}

const QUICK_PROMPTS = [
  '現在天氣幾度？',
  '哪些燈目前開著？',
  '開啟除濕機並設定濕度50%',
  '幫我關閉除濕機',
  '請掃地機器人打掃客廳和廚房',
  '掃地機器人電量多少？',
  '洗衣機洗好了嗎？',
];

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function AssistDrawer() {
  const { mode, isOffline, refreshSnapshot } = useHome();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('assist-tts-enabled') !== 'false';
    } catch {
      return true;
    }
  });
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: '你好！我是 Google AI 智慧語音管家。你可以用語音或打字控制燈光、除濕機（含電源開關）、Dyson 掃地機器人（含 7 個房間分區清掃），也能查詢天氣、洗衣機與 NAS 狀態。',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);
  const speechSupported = typeof window !== 'undefined' && getSpeechRecognitionCtor() !== null;
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  useEffect(() => {
    try {
      localStorage.setItem('assist-tts-enabled', String(ttsEnabled));
    } catch {}
    if (!ttsEnabled && ttsSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  }, [ttsEnabled, ttsSupported]);

  const speakReply = (text: string) => {
    if (!ttsEnabled || !ttsSupported) return;
    try {
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/[*_`#]/g, '').trim();
      if (!cleaned) return;
      const utter = new SpeechSynthesisUtterance(cleaned);
      utter.lang = 'zh-TW';
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    } catch {}
  };

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    if (mode !== 'ha-live') {
      setMessages((prev) => [
        ...prev,
        { id: `${Date.now()}-u`, role: 'user', text },
        {
          id: `${Date.now()}-e`,
          role: 'error',
          text: '請先切換至「真實 HA」模式才能使用 Gemini 智慧管家。',
        },
      ]);
      setInput('');
      return;
    }

    if (isOffline) {
      setMessages((prev) => [
        ...prev,
        { id: `${Date.now()}-u`, role: 'user', text },
        {
          id: `${Date.now()}-e`,
          role: 'error',
          text: '目前處於離線狀態，暫時無法連線至 Gemini 管家。',
        },
      ]);
      setInput('');
      return;
    }

    const userMsg: ChatMessage = { id: `${Date.now()}-u`, role: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          conversationId,
          language: 'zh-Hant',
          agentId: 'conversation.google_ai_conversation',
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        reply?: string;
        conversationId?: string | null;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      if (json.conversationId) setConversationId(json.conversationId);
      const replyText = json.reply || '已完成操作。';
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-a`,
          role: 'assistant',
          text: replyText,
        },
      ]);
      speakReply(replyText);
      // Automatically sync latest HA device states after AI executes commands
      void refreshSnapshot();
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-e`,
          role: 'error',
          text: err instanceof Error ? err.message : 'AI 回覆失敗，請稍後再試。',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoice = () => {
    if (listening && recogRef.current) {
      recogRef.current.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      const isInsecureHttp =
        typeof window !== 'undefined' &&
        window.location.protocol === 'http:' &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1';
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-voice-err`,
          role: 'error',
          text: isInsecureHttp
            ? '目前使用區網 HTTP（非 HTTPS），瀏覽器基於安全限制會停用麥克風語音辨識。請改用 HTTPS / localhost，或直接打字與 AI 管家對話（Chrome 電腦版也可在 chrome://flags 允許此來源）。'
            : '此瀏覽器不支援 Web Speech 語音辨識，建議使用 Chrome / Edge，或直接打字輸入指令。',
        },
      ]);
      return;
    }
    const recog = new Ctor();
    recog.lang = 'zh-TW';
    recog.interimResults = false;
    recog.maxAlternatives = 1;
    recog.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setInput(transcript);
        void sendMessage(transcript);
      }
    };
    recog.onerror = () => {
      setListening(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-mic-err`,
          role: 'error',
          text: '語音辨識未能啟動或未授權麥克風，請確認瀏覽器麥克風權限後重試。',
        },
      ]);
    };
    recog.onend = () => setListening(false);
    recogRef.current = recog;
    setListening(true);
    try {
      recog.start();
    } catch {
      setListening(false);
    }
  };

  const openAndListen = () => {
    setOpen(true);
    window.setTimeout(() => {
      toggleVoice();
    }, 180);
  };

  const clearChat = () => {
    setConversationId(null);
    setMessages([
      {
        id: 'welcome-reset',
        role: 'assistant',
        text: '已清除對話紀錄，開始新的話題吧！',
      },
    ]);
  };

  return (
    <>
      {/* Floating Voice / AI Butler Capsule */}
      <div
        className={cn(
          'fixed right-4 bottom-24 md:right-6 md:bottom-6 z-40 flex items-center gap-1.5 rounded-full p-1.5 shadow-xl transition-all',
          'bg-gradient-to-br from-sky-500 to-violet-600 text-white border border-white/25',
          open && 'pointer-events-none opacity-0 scale-90'
        )}
      >
        <button
          type="button"
          onClick={openAndListen}
          aria-label="語音控制設備"
          title="點擊開始語音控制"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition-colors active:scale-95"
        >
          <Mic className="h-4.5 w-4.5" style={{ height: '1.1rem', width: '1.1rem' }} />
        </button>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="開啟 AI 語音管家"
          className="flex items-center gap-1.5 pr-3 pl-1 py-2 text-xs font-semibold hover:opacity-90 transition-opacity"
        >
          <Sparkles className="h-4 w-4" />
          <span className="hidden sm:inline">語音 / AI 管家</span>
          <span className="sm:hidden">AI</span>
        </button>
      </div>

      {/* Slide-up / Modal Chat Drawer */}
      <AnimatePresence>
        {open && (
          <div
            className="fixed inset-0 z-50 flex items-end md:items-end justify-end md:p-6"
            role="dialog"
            aria-modal="true"
            aria-label="AI 智慧管家"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/45 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            />

            <motion.div
              initial={{ opacity: 0, y: 32, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.96 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="relative z-10 flex w-full md:w-[400px] h-[82dvh] md:h-[600px] max-h-[88dvh] flex-col rounded-t-[2rem] md:rounded-[2rem] glass-surface-strong border border-border/15 shadow-2xl overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border/10">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-violet-600 text-white">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-ink truncate">Google AI 語音管家</h2>
                    <p className="text-[11px] text-ink-muted truncate">
                      {mode === 'ha-live' ? '50 個授權實體 · 支援語音控家電' : 'Mock 模式（需切回真實 HA）'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {ttsSupported && (
                    <button
                      type="button"
                      onClick={() => setTtsEnabled((v) => !v)}
                      title={ttsEnabled ? '關閉語音朗讀' : '開啟語音朗讀'}
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                        ttsEnabled
                          ? 'text-sky-500 bg-sky-500/10 hover:bg-sky-500/20'
                          : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
                      )}
                      aria-label={ttsEnabled ? '關閉語音朗讀' : '開啟語音朗讀'}
                    >
                      {ttsEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={clearChat}
                    title="清除對話紀錄（省 Token）"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-subtle hover:text-ink"
                    aria-label="清除對話"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-subtle hover:text-ink"
                    aria-label="關閉 AI 對話"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Message List */}
              <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={cn(
                      'flex',
                      m.role === 'user' ? 'justify-end' : 'justify-start'
                    )}
                  >
                    <div
                      className={cn(
                        'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap',
                        m.role === 'user'
                          ? 'bg-sky-500 text-white rounded-br-md'
                          : m.role === 'error'
                            ? 'bg-rose-500/15 border border-rose-500/25 text-rose-500 rounded-bl-md text-xs'
                            : 'bg-surface-subtle/90 text-ink border border-border/10 rounded-bl-md'
                      )}
                    >
                      {m.text}
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="flex justify-start">
                    <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md bg-surface-subtle/90 border border-border/10 px-3.5 py-2.5 text-xs text-ink-muted">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-500" />
                      思考中...
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Prompts */}
              <div className="px-4 pb-2 flex gap-1.5 overflow-x-auto">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={loading}
                    onClick={() => void sendMessage(q)}
                    className="shrink-0 rounded-full border border-border/10 bg-surface-subtle/75 px-3 py-1.5 text-[11px] font-medium text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors disabled:opacity-40"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(input);
                }}
                className="flex items-center gap-2 px-4 pt-2 pb-safe md:pb-4 border-t border-border/10"
              >
                <button
                  type="button"
                  onClick={toggleVoice}
                  disabled={loading}
                  aria-label={listening ? '停止語音輸入' : '語音輸入'}
                  title={speechSupported ? '點擊開始語音辨識' : '此環境需 HTTPS 或 localhost 才能使用語音辨識'}
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors',
                    listening
                      ? 'bg-rose-500 border-rose-400 text-white animate-pulse'
                      : speechSupported
                        ? 'bg-surface-subtle border-border/10 text-ink-muted hover:text-ink'
                        : 'bg-surface-subtle/60 border-border/10 text-ink-muted/60 hover:text-ink-muted'
                  )}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>

                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={listening ? '請說話...' : '輸入指令或詢問家中狀態...'}
                  disabled={loading}
                  className="flex-1 min-w-0 rounded-full border border-border/10 bg-surface-subtle/80 px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                />

                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label="傳送"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-500 text-white hover:bg-sky-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

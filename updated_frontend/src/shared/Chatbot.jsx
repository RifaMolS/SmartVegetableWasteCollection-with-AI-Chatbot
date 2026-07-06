import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Loader2, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { chatbotApi } from '../api/api';
import { apiErrorMessage } from './useApiResource';
import { Button, inputClass } from './ui';

const welcomeMessage = {
  role: 'assistant',
  content: 'Hello! I can only answer questions about VeggieLoop — vegetable waste collection, organic fertilizer, prices, orders, pickups, and how the system works. How can I help?',
};

// ── Topic guard ─────────────────────────────────────────────────────────────
// Keywords that must be present for a question to be considered on-topic.
const TOPIC_KEYWORDS = [
  'vegetable', 'veggie', 'waste', 'fertilizer', 'fertiliser', 'organic',
  'pickup', 'provider', 'buyer', 'order', 'delivery', 'driver', 'helper',
  'veggieloop', 'price', 'rate', 'kg', 'collection', 'compost', 'batch',
  'payment', 'wages', 'earnings', 'report', 'marketplace', 'register',
  'login', 'account', 'profile', 'admin', 'worker', 'approval', 'request',
  'recommendation', 'stock', 'rating', 'review', 'chatbot', 'system',
];

// Hard block list — topics clearly outside VeggieLoop's domain.
const OFF_TOPIC_PATTERNS = [
  /\b(president|prime minister|minister|politician|election|celebrity|actor|actress|cricketer|ipl|cricket|football|movie|film|music|song|singer|war|military|army|government|parliament|country|state|capital|currency|history|geography|physics|chemistry|biology|maths|mathematics|algebra|calculus|formula|theorem|planet|space|nasa|moon|sun|star|galaxy|animal|human body|medicine(?! waste)|hospital|doctor(?! waste)|disease|virus|covid|symptom)\b/i,
  /who is (the|a|an)?\s*(indian|us|uk|world|country|state)/i,
  /what is (the|a|an)?\s*(capital of|currency of|population of|area of)/i,
];

const isOffTopic = (text) => {
  const lower = text.toLowerCase();
  const hardBlocked = OFF_TOPIC_PATTERNS.some((pattern) => pattern.test(lower));
  if (hardBlocked) return true;
  const hasTopicKeyword = TOPIC_KEYWORDS.some((kw) => lower.includes(kw));
  return !hasTopicKeyword;
};

const OFF_TOPIC_REPLY = '⚠️ I can only answer questions related to the VeggieLoop vegetable waste management system — things like waste collection, fertilizer production, orders, deliveries, payments, and how to use the platform. Please ask me something about those topics!';


export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([welcomeMessage]);
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, open]);

  const send = async () => {
    const question = input.trim();
    if (!question || loading) return;

    // ── Frontend topic guard ──────────────────────────────────────────
    if (isOffTopic(question)) {
      const userMessage = { role: 'user', content: question };
      setMessages((current) => [
        ...current,
        userMessage,
        { role: 'assistant', content: OFF_TOPIC_REPLY },
      ]);
      setInput('');
      return;
    }
    // ────────────────────────────────────────────────────────────────

    const history = messages
      .filter((message) => message !== welcomeMessage)
      .map(({ role, content }) => ({ role, content }));
    const userMessage = { role: 'user', content: question };

    setMessages((current) => [...current, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await chatbotApi.send(question, history);
      const reply = typeof response.data === 'string'
        ? response.data
        : response.data?.reply || response.data?.response || response.data?.answer || response.data?.message || response.data?.content;
      if (!reply) throw new Error('The chatbot returned an empty response.');
      setMessages((current) => [...current, { role: 'assistant', content: reply }]);
    } catch (error) {
      const backendError = error.response?.data?.error || error.response?.data?.detail || error.response?.data?.message;
      setMessages((current) => [...current, {
        role: 'assistant',
        content: backendError || apiErrorMessage(error),
        error: true,
      }]);
    } finally {
      setLoading(false);
    }
  };

  const keyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-[60]">
      <AnimatePresence>
        {open && (
          <motion.section
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            className="mb-3 flex h-[min(570px,calc(100vh-110px))] w-[min(390px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-white/10 bg-white shadow-soft"
          >
            <header className="relative overflow-hidden bg-[#102f21] p-4 text-white">
              <div className="absolute -right-8 -top-12 h-28 w-28 rounded-full bg-mint/20 blur-2xl" />
              <div className="relative flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-mint text-forest"><Bot size={20} /></span>
                  <div><p className="font-display font-bold">VeggieLoop Assistant</p><p className="flex items-center gap-1 text-[11px] text-mint"><Sparkles size={11} />Online growth guide</p></div>
                </div>
                <button onClick={() => setOpen(false)} aria-label="Close chatbot" className="rounded-full bg-white/10 p-2 transition hover:bg-white/20"><X size={17} /></button>
              </div>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto bg-gradient-to-b from-cream to-white p-4">
              {messages.map((message, index) => (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={`${message.role}-${index}`}
                  className={`max-w-[88%] rounded-2xl px-3.5 py-3 text-sm leading-6 ${
                    message.role === 'user'
                      ? 'ml-auto rounded-br-md bg-forest text-white'
                      : message.error
                        ? 'rounded-bl-md bg-red-50 text-red-700'
                        : 'rounded-bl-md border border-ink/[0.06] bg-white text-ink shadow-sm'
                  }`}
                >
                  {message.content}
                </motion.div>
              ))}
              {loading && <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md bg-white px-3.5 py-3 text-xs font-bold text-slate-400 shadow-sm"><Loader2 size={14} className="animate-spin" />Assistant is thinking...</div>}
              <div ref={endRef} />
            </div>

            <div className="border-t border-ink/[0.07] bg-white p-3">
              <div className="flex items-end gap-2">
                <textarea
                  rows="1"
                  className={`${inputClass} max-h-28 min-h-11 resize-none`}
                  value={input}
                  disabled={loading}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={keyDown}
                  placeholder="Ask about fertilizer or VeggieLoop..."
                />
                <Button disabled={loading || !input.trim()} onClick={send} aria-label="Send chatbot message" className="h-11 min-w-11 px-3"><Send size={17} /></Button>
              </div>
              <p className="mt-2 text-center text-[10px] text-slate-400">Press Enter to send. Shift + Enter adds a new line.</p>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
      <motion.button
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => setOpen(!open)}
        className="ml-auto grid h-14 w-14 place-items-center rounded-2xl bg-forest text-white shadow-soft"
        aria-label={open ? 'Close chatbot' : 'Open chatbot'}
      >
        {open ? <X size={23} /> : <MessageCircle size={25} />}
      </motion.button>
    </div>
  );
}

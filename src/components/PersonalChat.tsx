import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowUpRight, Maximize2, MessageCircle, Minimize2, RotateCcw, Square, X } from 'lucide-react';
import { useDialog } from '../hooks/useDialog';
import { ChatMessage, ChatSource, conversationForRequest, sendChat } from '../services/chat';
import { ChatText } from './ChatText';

type Entry = ChatMessage & { sources?: ChatSource[]; contact?: boolean };
interface Props { isOpen: boolean; onOpen: () => void; onClose: () => void; onContact: () => void; hidden: boolean }
const suggestions = ['What is he working on now?', 'What has he built?', 'What are his strongest skills?', 'When is he available?'];

export function PersonalChat({ isOpen, onOpen, onClose, onContact, hidden }: Props) {
  const [messages, setMessages] = useState<Entry[]>([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [full, setFull] = useState(false);
  const request = useRef<AbortController | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const panel = useDialog(isOpen, onClose);

  useEffect(() => { if (!isOpen) request.current?.abort(); }, [isOpen]);
  useEffect(() => () => request.current?.abort(), []);

  // Ready to type straight away, without popping up the keyboard on touch screens.
  useEffect(() => { if (isOpen && window.matchMedia('(pointer: fine)').matches) input.current?.focus(); }, [isOpen]);

  // Keep the latest question at the top of the view, so a long answer is read from its start.
  useEffect(() => {
    const box = transcript.current;
    if (!isOpen || !box) return;
    const questions = box.querySelectorAll<HTMLElement>('.chat-message.user');
    const last = questions[questions.length - 1];
    box.scrollTop = last ? last.offsetTop - 16 : 0;
  }, [messages, pending, isOpen]);

  // The box grows with the question; its maximum height is set in CSS.
  useLayoutEffect(() => {
    const field = input.current;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = `${field.scrollHeight}px`;
  }, [draft, isOpen, full]);

  async function send(question = draft) {
    const text = question.trim();
    if (!text || text.length > 1500 || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setDraft(''); setPending(text); setError('');
    const restore = () => setDraft(current => current.trim() ? current : text);
    const timeout = window.setTimeout(() => controller.abort('timeout'), 85000);
    try {
      const reply = await sendChat(conversationForRequest(messages, text), controller.signal);
      if (controller.signal.aborted) { restore(); return; }
      setMessages(previous => [...previous, { role: 'user', content: text }, { role: 'assistant', content: reply.answer, sources: reply.sources, contact: reply.contact }]);
    } catch (failure) {
      restore();
      if (controller.signal.reason === 'timeout') setError('The reply took too long. Your question is saved below; please try again.');
      else if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Something went wrong. Please try again.');
    } finally {
      window.clearTimeout(timeout);
      request.current = null; setPending(null);
      if (window.matchMedia('(pointer: fine)').matches) input.current?.focus();
    }
  }

  const started = messages.length > 0 || pending !== null;

  return <>
    {!hidden && <button className="chat-launcher" aria-label="Ask about me" onClick={onOpen} aria-haspopup="dialog" aria-expanded={isOpen} aria-controls="personal-chat"><MessageCircle size={20} /><span>Ask about me</span></button>}
    {isOpen && <div className={`chat-backdrop${full ? ' is-full' : ''}`} onClick={onClose}>
      <div id="personal-chat" ref={panel} className={`personal-chat${full ? ' is-full' : ''}`} role="dialog" aria-modal="true" aria-labelledby="chat-title" tabIndex={-1} onClick={event => event.stopPropagation()}>
        <header className="chat-header">
          <div className="chat-heading"><h2 id="chat-title">Ask about Sreeved</h2><p>AI guide to his work</p></div>
          {started && <button className="chat-icon-button" disabled={!!pending} onClick={() => { setMessages([]); setDraft(''); setError(''); input.current?.focus(); }} aria-label="Start a new conversation" title="Start a new conversation"><RotateCcw size={17} /></button>}
          <button className="chat-icon-button chat-expand" onClick={() => setFull(value => !value)} aria-label={full ? 'Exit full screen' : 'Full screen'} title={full ? 'Exit full screen' : 'Full screen'}>{full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
          <button className="chat-icon-button" onClick={onClose} aria-label="Close chat" title="Close chat"><X size={20} /></button>
        </header>
        <div ref={transcript} className="chat-transcript" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions text">
          {!started && <div className="chat-welcome"><h3>What would you<br />like to know?</h3><p>Ask about his projects, experience, skills or writing.</p><div className="chat-suggestions">{suggestions.map(question => <button key={question} onClick={() => void send(question)}>{question}<ArrowUpRight size={15} /></button>)}</div></div>}
          {messages.map((message, index) => <article key={index} className={`chat-message ${message.role}`}>
            <span className="sr-only">{message.role === 'user' ? 'You asked:' : 'AI guide:'}</span>
            {message.role === 'user' ? <p>{message.content}</p> : <ChatText text={message.content} />}
            {message.contact && <button type="button" className="chat-contact" onClick={onContact}>Let’s talk<ArrowUpRight size={15} /></button>}
            {!!message.sources?.length && <details className="chat-sources"><summary>Sources ({message.sources.length})</summary><ul>{message.sources.map((source, i) => <li key={i}>{source.url ? <a href={source.url} target={source.url.startsWith('#') ? undefined : '_blank'} rel="noreferrer" onClick={() => { if (source.url?.startsWith('#')) onClose(); }}><span>{source.title}</span><ArrowUpRight size={13} /></a> : <span>{source.title}</span>}</li>)}</ul></details>}
          </article>)}
          {pending && <><article className="chat-message user"><span className="sr-only">You asked:</span><p>{pending}</p></article><p className="chat-thinking" role="status"><span className="chat-dots" aria-hidden="true"><i /><i /><i /></span>Reading his notes</p></>}
        </div>
        <form className="chat-composer" onSubmit={event => { event.preventDefault(); void send(); }}>
          {error && <p className="chat-error" role="alert">{error}</p>}
          <label className="sr-only" htmlFor="chat-question">Ask about Sreeved</label>
          <div className={`chat-input-row${pending ? ' is-waiting' : ''}`}>
            <textarea id="chat-question" ref={input} value={draft} onChange={event => setDraft(event.target.value)} maxLength={1500} rows={1} readOnly={!!pending} aria-disabled={!!pending} placeholder={pending ? 'Waiting for the answer…' : 'Type a question'} aria-describedby="chat-disclosure" onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} />
            {pending ? <button key="stop" type="button" className="chat-send" onClick={() => request.current?.abort()} aria-label="Stop reply" title="Stop reply"><Square size={14} fill="currentColor" /></button> : <button key="send" type="submit" className="chat-send" disabled={!draft.trim()} aria-label="Send question" title="Send question"><ArrowUp size={19} /></button>}
          </div>
          <p id="chat-disclosure" className="chat-disclosure">AI can make mistakes. Messages are sent to AI services.</p>
        </form>
      </div>
    </div>}
  </>;
}

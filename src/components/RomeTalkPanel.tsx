"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  getMusedToken,
  MusedApiError,
  musedLoginUrl,
  signInWithMused,
  talkToResident,
  type TalkMessage,
  type TalkPersona,
} from "@/worlds/cities/api/musedClient";

const STARTERS = [
  "What are you doing today?",
  "What is your work like?",
  "What do you eat?",
  "What is the news in the city?",
];

export default function RomeTalkPanel({
  cityId,
  persona,
  onClose,
}: {
  cityId: string;
  persona: TalkPersona;
  onClose: () => void;
}) {
  const [messages, setMessages] = useState<TalkMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<{ text: string; signIn?: boolean } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const given = persona.name.split(" ")[0].replace(/,$/, "");

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || sending) return;
    const next: TalkMessage[] = [...messages, { role: "user", text: question }];
    setMessages(next);
    setDraft("");
    setSending(true);
    setProblem(null);
    try {
      if (!getMusedToken()) {
        const signIn = await signInWithMused();
        if (signIn.state !== "signed-in") {
          throw new MusedApiError(401, signIn.state === "signed-out" ? "Sign in on Mused to talk with residents." : signIn.message);
        }
      }
      const result = await talkToResident(cityId, persona, next);
      setMessages((current) => [...current, { role: "assistant", text: result.reply }]);
    } catch (error) {
      const apiError = error instanceof MusedApiError ? error : new MusedApiError(0, String(error));
      setProblem({ text: apiError.message, signIn: apiError.status === 401 });
      setMessages((current) => current.slice(0, -1));
      setDraft(question);
    } finally {
      setSending(false);
    }
  };

  return (
    <aside className="glade-talk-panel" role="dialog" aria-label={`Talk to ${persona.name}`}>
      <div className="glade-popover-head">
        <div>
          <span className="glade-talk-kicker">Resident of Rome</span>
          <h2>{persona.name.split(",")[0]}</h2>
          <small>{[persona.age, persona.occupation].filter(Boolean).join(" · ")}</small>
        </div>
        <button type="button" className="glade-btn" onClick={onClose}>Close</button>
      </div>
      <div className="glade-talk-log" ref={listRef}>
        {!messages.length && (
          <div className="glade-talk-intro">
            Ask {given} about their life, work, and Rome in {persona.year} CE.
            <div className="glade-talk-starters">
              {STARTERS.map((starter) => (
                <button key={starter} type="button" className="glade-btn" disabled={sending} onClick={() => void send(starter)}>
                  {starter}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((message, index) => (
          <div key={`${message.role}-${index}`} className={`glade-talk-bubble ${message.role === "user" ? "is-user" : ""}`}>
            {message.text}
          </div>
        ))}
        {sending && <div className="glade-talk-bubble">…</div>}
      </div>
      {problem && (
        <div className="glade-talk-problem" role="alert">
          {problem.text} {problem.signIn && <a href={musedLoginUrl()}>Sign in on Mused</a>}
        </div>
      )}
      <form className="glade-talk-composer" onSubmit={(event) => { event.preventDefault(); void send(draft); }}>
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={1000}
          placeholder={`Ask ${given} something…`}
          aria-label={`Ask ${given} something`}
        />
        <button type="submit" className="glade-btn glade-btn-accent" disabled={sending || !draft.trim()}>Ask</button>
      </form>
      <small className="glade-talk-note">An imagined resident in a historically grounded city. Answers can be wrong.</small>
    </aside>
  );
}

"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  getMusedToken,
  getResidentProfile,
  MUSED_PLANS_URL,
  MusedApiError,
  musedLoginUrl,
  signInWithMused,
  talkToResident,
  type CivsCharacterProfile,
  type TalkMessage,
  type TalkPersona,
} from "@/worlds/cities/api/musedClient";
import { formatYear } from "@/worlds/cities/engine/time";

const RESIDENT_STARTERS = [
  "What are you doing today?",
  "What is your work like?",
  "Tell me about your family and household.",
  "What is the news in Rome right now?",
];

const GUIDE_STARTERS = [
  "Where do you live in Rome?",
  "What should I see next?",
  "How has this neighborhood changed over the generations?",
  "What is your work like?",
];

function parseMemories(reveries = ""): { title: string; text: string }[] {
  return reveries
    .split(/^###\s*/m)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [head, ...rest] = part.split("\n");
      return {
        title: head.replace(/^Memory \d+:\s*/, ""),
        text: rest.join(" ").trim(),
      };
    })
    .filter((m) => m.text);
}

export default function RomeTalkPanel({
  cityId,
  persona,
  onClose,
  onVisitorSpoke,
  who = "resident",
}: {
  cityId: string;
  persona: TalkPersona;
  onClose: () => void;
  onVisitorSpoke?: (topic: string) => void;
  who?: "resident" | "guide";
}) {
  const [messages, setMessages] = useState<TalkMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [meeting, setMeeting] = useState(true);
  const [character, setCharacter] = useState<CivsCharacterProfile | null>(null);
  const [earlierCount, setEarlierCount] = useState(0);
  const [showLife, setShowLife] = useState(false);
  const [problem, setProblem] = useState<{
    text: string;
    signIn?: boolean;
    plans?: boolean;
  } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const given =
    persona.called ?? persona.name.split(" ")[0].replace(/,$/, "");

  useEffect(() => {
    let live = true;
    const loadProfile = async () => {
      try {
        if (!getMusedToken()) {
          await signInWithMused();
        }
        const met = await getResidentProfile(cityId, persona);
        if (!live) return;
        setCharacter(met.character);
        setEarlierCount(met.messages.length);
        setMessages(
          met.messages.map((m) => ({
            role: m.role === "assistant" ? "assistant" : "user",
            text: m.content,
          }))
        );
      } catch (error) {
        if (!live) return;
        const apiError =
          error instanceof MusedApiError
            ? error
            : new MusedApiError(0, String(error));
        if (apiError.status === 401) {
          setProblem({
            text: "Sign in on Mused to talk with residents and keep your conversations on civs.mused.com.",
            signIn: true,
          });
        }
      } finally {
        if (live) setMeeting(false);
      }
    };

    void loadProfile();
    return () => {
      live = false;
    };
    // Component remounts via key when persona changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cityId]);

  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, sending]);

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || sending || meeting) return;
    const next: TalkMessage[] = [...messages, { role: "user", text: question }];
    setMessages(next);
    setDraft("");
    setSending(true);
    setProblem(null);
    try {
      if (!getMusedToken()) {
        const signIn = await signInWithMused();
        if (signIn.state === "error") {
          // Proceed in case server has direct CIVS_API_SECRET configured
        }
      }
      const result = await talkToResident(cityId, persona, next, "en");
      setMessages((current) => [
        ...current,
        { role: "assistant", text: result.reply },
      ]);
      onVisitorSpoke?.(question);
    } catch (error) {
      const apiError =
        error instanceof MusedApiError
          ? error
          : new MusedApiError(0, String(error));
      setProblem({
        text: apiError.message,
        signIn: apiError.status === 401,
        plans: apiError.code === "no_credits" || apiError.status === 402,
      });
      setMessages((current) => current.slice(0, -1));
      setDraft(question);
    } finally {
      setSending(false);
    }
  };

  const hasLifeDossier = Boolean(
    character?.life_story ||
      persona.localLifespan ||
      persona.localLineage?.length ||
      persona.localSchedule?.length ||
      persona.localInventory?.length ||
      persona.localSocialGraph?.length
  );
  const memories = parseMemories(character?.reveries);
  const starters = who === "guide" ? GUIDE_STARTERS : RESIDENT_STARTERS;

  return (
    <aside
      className="glade-talk-panel"
      role="dialog"
      aria-label={`Talk to ${persona.name}`}
    >
      <div className="glade-popover-head">
        <div>
          <span className="glade-talk-kicker">
            {who === "guide" ? "Guided Tour" : "Resident of Rome"} ·{" "}
            {formatYear(persona.year)}
            {persona.clock ? ` · ${persona.clock}` : ""}
          </span>
          <h2>{persona.name.split(",")[0]}</h2>
          <small>
            {[
              persona.age ? `Age ${persona.age}` : null,
              persona.occupation,
              persona.social_class,
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
          {hasLifeDossier && (
            <div style={{ marginTop: 6 }}>
              <button
                type="button"
                className="glade-btn"
                aria-expanded={showLife}
                onClick={() => setShowLife((v) => !v)}
              >
                {showLife
                  ? "Back to Conversation"
                  : `${given}’s Life & Lineage`}
              </button>
            </div>
          )}
        </div>
        <button type="button" className="glade-btn" onClick={onClose}>
          Close
        </button>
      </div>

      {showLife ? (
        <div className="glade-talk-log">
          {persona.localLifespan && (
            <div className="glade-talk-section">
              <strong>Lifespan &amp; Standing</strong>
              <p>{persona.localLifespan}</p>
              {(persona.localFaction || persona.localVicus || persona.localCalendar) && (
                <p>
                  {[persona.localFaction, persona.localVicus, persona.localCalendar]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>
          )}
          {persona.localLineage && persona.localLineage.length > 0 && (
            <div className="glade-talk-section">
              <strong>Family &amp; Genealogy</strong>
              <ul>
                {persona.localLineage.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          )}
          {(persona.localPurse || (persona.localInventory && persona.localInventory.length > 0)) && (
            <div className="glade-talk-section">
              <strong>Purse &amp; Personal Inventory</strong>
              {persona.localPurse && <p>{persona.localPurse}</p>}
              {persona.localInventory && persona.localInventory.length > 0 && (
                <ul>
                  {persona.localInventory.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {persona.localSocialGraph && persona.localSocialGraph.length > 0 && (
            <div className="glade-talk-section">
              <strong>Social Circle in Rome</strong>
              <ul>
                {persona.localSocialGraph.map((tie, i) => (
                  <li key={i}>{tie}</li>
                ))}
              </ul>
            </div>
          )}
          {character?.life_story && (
            <div className="glade-talk-section">
              <strong>Life Story (civs.mused.com)</strong>
              {character.life_story
                .split(/\n+/)
                .filter(Boolean)
                .map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
            </div>
          )}
          {memories.length > 0 && (
            <div className="glade-talk-section">
              <strong>What {given} Remembers</strong>
              {memories.map((mem, i) => (
                <div key={i} className="glade-talk-memory">
                  <strong>{mem.title}</strong>
                  <p>{mem.text}</p>
                </div>
              ))}
            </div>
          )}
          {character?.day_plan?.actions?.length ? (
            <div className="glade-talk-section">
              <strong>{given}’s Day (civs.mused.com)</strong>
              <ul>
                {character.day_plan.actions.map((act, i) => (
                  <li key={i}>
                    <span>{act.time ?? ""}</span> {act.emoji ?? ""} {act.action}
                    {act.location ? ` · ${act.location}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : persona.localSchedule?.length ? (
            <div className="glade-talk-section">
              <strong>{given}’s Room-by-Room Day Plan</strong>
              <ul>
                {persona.localSchedule.map((st, i) => (
                  <li key={i}>
                    <strong>{st.time}</strong> · {st.room} — {st.place}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="glade-talk-log" ref={listRef}>
          {meeting && (
            <div className="glade-talk-intro">
              Getting to know {given} via civs.mused.com…
            </div>
          )}
          {!meeting && earlierCount > 0 && (
            <div className="glade-talk-met">
              You&apos;ve talked with {given} before ({earlierCount} saved messages)
            </div>
          )}
          {!meeting && !messages.length && (
            <div className="glade-talk-intro">
              Ask {given} about their life, family, work, and Rome in{" "}
              {formatYear(persona.year)}.
              <div className="glade-talk-starters">
                {starters.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    className="glade-btn"
                    disabled={sending}
                    onClick={() => void send(starter)}
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((message, index) => (
            <div
              key={`${message.role}-${index}`}
              className={`glade-talk-bubble ${message.role === "user" ? "is-user" : ""}`}
            >
              {message.text}
            </div>
          ))}
          {sending && <div className="glade-talk-bubble">…</div>}
        </div>
      )}

      {problem && (
        <div className="glade-talk-problem" role="alert">
          {problem.text}{" "}
          {problem.signIn && (
            <a href={musedLoginUrl()} target="_blank" rel="noreferrer">
              Sign in on Mused
            </a>
          )}
          {problem.plans && (
            <a href={MUSED_PLANS_URL} target="_blank" rel="noreferrer">
              See Mused plans
            </a>
          )}
        </div>
      )}

      <form
        className="glade-talk-composer"
        onSubmit={(event) => {
          event.preventDefault();
          void send(draft);
        }}
      >
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={1000}
          placeholder={`Ask ${given} something…`}
          aria-label={`Ask ${given} something`}
        />
        <button
          type="submit"
          className="glade-btn glade-btn-accent"
          disabled={sending || meeting || !draft.trim()}
        >
          Ask
        </button>
      </form>
      <small className="glade-talk-note">
        {who === "guide"
          ? `${given} is an imagined Roman guide powered by civs.mused.com.`
          : `${given} is an imagined Roman resident grounded in historical scholarship, powered by civs.mused.com.`}
        {character
          ? ` ${given} remembers your earlier conversations.`
          : ""}
      </small>
    </aside>
  );
}

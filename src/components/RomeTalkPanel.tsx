"use client";

import React, { useEffect, useRef, useState } from "react";
import type { CompanionMode } from "@/components/rome-hud/companionController";
import { romeAnalytics } from "@/worlds/cities/api/analytics";
import {
  buildEnrichedTalkContext,
  getCharacterMemory,
  loadVisitorIdentity,
  recordConversationTurn,
  subscribeConversationMemory,
  syncMemoryFromCivsHistory,
  syncMusedUserIdentity,
  updateVisitorProfileManual,
  type CharacterMemoryRecord,
  type VisitorIdentity,
} from "@/worlds/cities/api/conversationMemory";
import {
  clearMusedToken,
  getMusedMe,
  getMusedToken,
  getResidentProfile,
  MUSED_PLANS_URL,
  MusedApiError,
  musedLoginUrl,
  signInWithMused,
  talkToResident,
  type CivsCharacterProfile,
  type TalkInteractionContext,
  type TalkMemoryContext,
  type TalkMessage,
  type TalkPersona,
  type TalkVisitorContext,
} from "@/worlds/cities/api/musedClient";
import { formatYear } from "@/worlds/cities/engine/time";

const RESIDENT_STARTERS = [
  "What are you doing today?",
  "Walk with me and show me what's nearby.",
  "Tell me about your family and household.",
  "What is the news in Rome right now?",
];

const GUIDE_STARTERS = [
  "Walk with me and tell me what we're looking at.",
  "Where do you live in Rome?",
  "How has this neighborhood changed over the generations?",
  "What should I see next?",
];

const RETURNING_STARTERS = [
  "Good to see you again! Remember what we were talking about?",
  "Walk with me a little way through Rome.",
  "What has happened since we last spoke?",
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

export interface LiveTalkPayload {
  persona: TalkPersona;
  visitor?: TalkVisitorContext;
  memory?: TalkMemoryContext;
  interaction?: TalkInteractionContext;
  currentPlace?: string;
}

export default function RomeTalkPanel({
  cityId,
  persona,
  onClose,
  onVisitorSpoke,
  who = "resident",
  viewMode = "aerial",
  companionMode = "walk_with_me",
  isNotable = false,
  onCompanionModeChange,
  onWalkWithCharacter,
  getLiveTalkPayload,
  onThinkingChange,
  onCharacterReplied,
  onHistoryLoaded,
  focusInputRef,
}: {
  cityId: string;
  persona: TalkPersona;
  onClose: () => void;
  onVisitorSpoke?: (topic: string) => void;
  who?: "resident" | "guide";
  viewMode?: "aerial" | "walk";
  companionMode?: CompanionMode;
  isNotable?: boolean;
  onCompanionModeChange?: (mode: CompanionMode) => void;
  onWalkWithCharacter?: () => void;
  getLiveTalkPayload?: (messages: TalkMessage[]) => LiveTalkPayload;
  onThinkingChange?: (thinking: boolean) => void;
  onCharacterReplied?: (reply: string, character: CivsCharacterProfile | null) => void;
  onHistoryLoaded?: (info: { metBefore: boolean; count: number }) => void;
  focusInputRef?: React.MutableRefObject<(() => void) | null>;
}) {
  const [messages, setMessages] = useState<TalkMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [meeting, setMeeting] = useState(true);
  const [character, setCharacter] = useState<CivsCharacterProfile | null>(null);
  const [earlierCount, setEarlierCount] = useState(0);
  const [showLife, setShowLife] = useState(false);
  const [showMemoryDetails, setShowMemoryDetails] = useState(false);
  const [editingIdentity, setEditingIdentity] = useState(false);
  const [visitor, setVisitor] = useState<VisitorIdentity>(() => loadVisitorIdentity());
  const [visitorNameInput, setVisitorNameInput] = useState(() => loadVisitorIdentity().name ?? "");
  const [visitorBioInput, setVisitorBioInput] = useState(() => loadVisitorIdentity().bio ?? "");
  const [memory, setMemory] = useState<CharacterMemoryRecord | null>(() =>
    getCharacterMemory(cityId, persona)
  );
  const [problem, setProblem] = useState<{
    text: string;
    signIn?: boolean;
    plans?: boolean;
  } | null>(null);

  const [sentThisSession, setSentThisSession] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const given =
    persona.called ?? persona.name.split(" ")[0].replace(/,$/, "");

  useEffect(() => {
    if (!focusInputRef) return;
    focusInputRef.current = () => {
      setShowLife(false);
      inputRef.current?.focus();
    };
    return () => {
      focusInputRef.current = null;
    };
  }, [focusInputRef]);

  useEffect(() => {
    return subscribeConversationMemory(() => {
      const nextVisitor = loadVisitorIdentity();
      setVisitor(nextVisitor);
      setMemory(getCharacterMemory(cityId, persona));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cityId, persona.ref, persona.name]);

  useEffect(() => {
    let live = true;
    romeAnalytics.track("talk_open", { who, is_notable: isNotable, view: viewMode });
    const loadProfile = async () => {
      try {
        if (!getMusedToken()) {
          const signIn = await signInWithMused();
          if (live && signIn.state === "signed-in") {
            syncMusedUserIdentity(signIn.user);
          }
        } else {
          void getMusedMe()
            .then(({ user }) => {
              if (live) syncMusedUserIdentity(user);
            })
            .catch((err: unknown) => {
              if (err instanceof MusedApiError && err.status === 401) {
                clearMusedToken();
              }
            });
        }

        if (!getMusedToken()) {
          if (live) {
            setProblem({
              text: "Sign in on Mused to talk with residents and keep your conversations on civs.mused.com.",
              signIn: true,
            });
          }
          return;
        }

        const met = await getResidentProfile(cityId, persona);
        if (!live) return;
        setCharacter(met.character);
        const mapped: TalkMessage[] = met.messages.map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          text: m.content,
          createdAt: m.created_at,
        }));
        setEarlierCount(mapped.length);
        setMessages(mapped);

        const livePlace = getLiveTalkPayload?.(mapped).currentPlace;
        const synced = syncMemoryFromCivsHistory({
          cityId,
          persona,
          messages: mapped,
          character: met.character,
          currentPlace: livePlace,
        });
        if (synced) setMemory(synced);
        const refreshedVisitor = loadVisitorIdentity();
        setVisitor(refreshedVisitor);
        if (refreshedVisitor.name) setVisitorNameInput(refreshedVisitor.name);
        if (refreshedVisitor.bio) setVisitorBioInput(refreshedVisitor.bio);
        onHistoryLoaded?.({ metBefore: mapped.length > 0 || Boolean(synced?.messageCount), count: mapped.length });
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
    const next: TalkMessage[] = [
      ...messages,
      { role: "user", text: question, createdAt: new Date().toISOString() },
    ];
    setMessages(next);
    setDraft("");
    setSending(true);
    setProblem(null);
    onThinkingChange?.(true);
    romeAnalytics.track("talk_send", { who, msg_count: next.length, len: question.length });
    try {
      if (!getMusedToken()) {
        const signIn = await signInWithMused();
        if (signIn.state === "signed-in") {
          syncMusedUserIdentity(signIn.user);
        }
      }
      const livePayload: LiveTalkPayload = getLiveTalkPayload
        ? getLiveTalkPayload(next)
        : buildEnrichedTalkContext({
            cityId,
            persona,
            messages: next,
          });
      const result = await talkToResident(
        cityId,
        livePayload.persona,
        next,
        "en",
        {
          visitor: livePayload.visitor,
          memory: livePayload.memory,
          interaction: livePayload.interaction,
        }
      );
      const updatedMessages: TalkMessage[] = [
        ...next,
        { role: "assistant", text: result.reply, createdAt: new Date().toISOString() },
      ];
      setMessages(updatedMessages);
      if (result.character) setCharacter(result.character);

      const saved = recordConversationTurn({
        cityId,
        persona: livePayload.persona,
        allMessages: updatedMessages,
        isNewMeetingSession: !sentThisSession,
        currentPlace: livePayload.currentPlace,
        character: result.character ?? character,
      });
      setSentThisSession(true);
      setMemory(saved);
      const updatedVisitor = loadVisitorIdentity();
      setVisitor(updatedVisitor);
      if (updatedVisitor.name && !editingIdentity) setVisitorNameInput(updatedVisitor.name);

      onCharacterReplied?.(result.reply, result.character ?? null);
      onVisitorSpoke?.(question);
      romeAnalytics.track("talk_reply", { who, msg_count: updatedMessages.length, len: result.reply.length });
    } catch (error) {
      const apiError =
        error instanceof MusedApiError
          ? error
          : new MusedApiError(0, String(error));
      romeAnalytics.track("talk_error", { who, status: apiError.status });
      setProblem({
        text: apiError.message,
        signIn: apiError.status === 401,
        plans: apiError.code === "no_credits" || apiError.status === 402,
      });
      setMessages((current) => current.slice(0, -1));
      setDraft(question);
    } finally {
      setSending(false);
      onThinkingChange?.(false);
    }
  };

  const saveIdentity = (event: React.FormEvent) => {
    event.preventDefault();
    const updated = updateVisitorProfileManual({
      name: visitorNameInput,
      bio: visitorBioInput,
    });
    setVisitor(updated);
    setEditingIdentity(false);
  };

  const forgetVisitorFact = (fact: string) => {
    const updated = updateVisitorProfileManual({
      rememberedFacts: visitor.rememberedFacts.filter((f) => f !== fact),
    });
    setVisitor(updated);
  };

  const hasLifeDossier = Boolean(
    character?.life_story ||
      character?.reveries ||
      memory?.messageCount ||
      persona.localLifespan ||
      persona.localLineage?.length ||
      persona.localSchedule?.length ||
      persona.localInventory?.length ||
      persona.localSocialGraph?.length
  );
  const memories = parseMemories(character?.reveries);
  const rememberedCount = Math.max(earlierCount, memory?.messageCount ?? 0);
  const knowsVisitor = rememberedCount > 0;
  const knownDetails = Array.from(
    new Set([
      ...(memory?.knownVisitorDetails ?? []),
      ...visitor.rememberedFacts,
    ])
  ).slice(0, 6);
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
            {who === "guide" ? "Guided Tour" : isNotable ? "Historical Figure" : "Resident of Rome"} ·{" "}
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
        </div>
        <button type="button" className="glade-btn" onClick={onClose}>
          Close
        </button>
      </div>

      {/* Live movement & interaction controls + Life & Memory toggle */}
      <div className="glade-talk-controls">
        {viewMode === "walk" ? (
          <div className="glade-talk-mode-group" role="group" aria-label="Companion movement">
            <button
              type="button"
              className="glade-mini-btn"
              aria-pressed={companionMode === "walk_with_me"}
              onClick={() => onCompanionModeChange?.("walk_with_me")}
              title={`${given} walks beside you around Rome as you explore`}
            >
              Walk with me
            </button>
            <button
              type="button"
              className="glade-mini-btn"
              aria-pressed={companionMode === "wait_here"}
              onClick={() => onCompanionModeChange?.("wait_here")}
              title={`${given} waits here and turns to face you`}
            >
              Wait here
            </button>
            <button
              type="button"
              className="glade-mini-btn"
              aria-pressed={companionMode === "follow_their_day"}
              onClick={() => onCompanionModeChange?.("follow_their_day")}
              title={isNotable ? `${given} paces their haunt while chatting` : `${given} continues walking their daily route while chatting`}
            >
              {isNotable ? "Roam haunt" : "Their route"}
            </button>
          </div>
        ) : (
          <div className="glade-talk-mode-group">
            {onWalkWithCharacter && (
              <button
                type="button"
                className="glade-mini-btn glade-mini-btn-accent"
                onClick={onWalkWithCharacter}
                title={`Drop into street level beside ${given} and walk around Rome together`}
              >
                Walk with {given}
              </button>
            )}
            {onCompanionModeChange && (
              <button
                type="button"
                className="glade-mini-btn"
                aria-pressed={companionMode === "follow_their_day"}
                onClick={() =>
                  onCompanionModeChange(
                    companionMode === "follow_their_day" ? "wait_here" : "follow_their_day"
                  )
                }
                title={
                  companionMode === "follow_their_day"
                    ? `${given} is walking around while talking — click to pause them`
                    : `${given} is paused — click to let them keep walking around`
                }
              >
                {companionMode === "follow_their_day" ? "Walking" : "Paused"}
              </button>
            )}
          </div>
        )}

        <div className="glade-talk-mode-group">
          <button
            type="button"
            className="glade-mini-btn"
            aria-expanded={editingIdentity}
            onClick={() => {
              setVisitorNameInput(visitor.name ?? "");
              setVisitorBioInput(visitor.bio ?? "");
              setEditingIdentity((v) => !v);
            }}
            title="Set who you are so residents remember your name and background"
          >
            {visitor.name ? `You: ${visitor.name}` : "Who are you?"}
          </button>
          {hasLifeDossier && (
            <button
              type="button"
              className="glade-mini-btn"
              aria-expanded={showLife}
              onClick={() => setShowLife((v) => !v)}
            >
              {showLife ? "Chat" : "Life & Memory"}
            </button>
          )}
        </div>
      </div>

      {/* Compact inline Visitor Identity editor */}
      {editingIdentity && (
        <form className="glade-talk-identity" onSubmit={saveIdentity}>
          <div className="glade-talk-identity-row">
            <input
              value={visitorNameInput}
              onChange={(e) => setVisitorNameInput(e.target.value)}
              maxLength={60}
              placeholder="Your name (e.g. Luke)"
              aria-label="Your name"
            />
            <button type="submit" className="glade-mini-btn glade-mini-btn-accent">
              Save
            </button>
          </div>
          <input
            value={visitorBioInput}
            onChange={(e) => setVisitorBioInput(e.target.value)}
            maxLength={180}
            placeholder="Who you are (e.g. architect visiting Rome, student of history)"
            aria-label="About you"
          />
          {visitor.rememberedFacts.length > 0 && (
            <div className="glade-talk-fact-chips">
              {visitor.rememberedFacts.map((fact) => (
                <span key={fact} className="glade-talk-fact-chip">
                  {fact}
                  <button
                    type="button"
                    onClick={() => forgetVisitorFact(fact)}
                    aria-label={`Forget ${fact}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </form>
      )}

      {showLife ? (
        <div className="glade-talk-log">
          {(knowsVisitor || visitor.name || knownDetails.length > 0) && (
            <div className="glade-talk-section">
              <strong>What {given} Remembers About You</strong>
              <p>
                {knowsVisitor
                  ? `${given} remembers ${visitor.name ?? "you"} from ${rememberedCount} saved ${rememberedCount === 1 ? "message" : "messages"} on civs.mused.com${memory?.lastPlace ? ` (last spoke near ${memory.lastPlace})` : ""}.`
                  : visitor.name
                    ? `You are introducing yourself as ${visitor.name}${visitor.bio ? ` — ${visitor.bio}` : ""}.`
                    : "Details you share in conversation are remembered across meetings."}
              </p>
              {knownDetails.length > 0 && (
                <ul>
                  {knownDetails.map((detail, i) => (
                    <li key={i}>{detail}</li>
                  ))}
                </ul>
              )}
              {memory?.lastUserText && (
                <p className="glade-muted-note">
                  Last thing you said: &ldquo;{memory.lastUserText}&rdquo;
                </p>
              )}
            </div>
          )}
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
              <strong>{given}’s Reveries (civs.mused.com)</strong>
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
              Connecting with {given} and loading your history from civs.mused.com…
            </div>
          )}
          {!meeting && knowsVisitor && (
            <div className="glade-talk-met-card">
              <div className="glade-talk-met-head">
                <span>
                  {given} remembers {visitor.name ?? "you"} · {rememberedCount} saved{" "}
                  {rememberedCount === 1 ? "message" : "messages"}
                </span>
                {(knownDetails.length > 0 || memory?.lastPlace || memory?.discussedTopics.length) && (
                  <button
                    type="button"
                    className="glade-mini-btn"
                    onClick={() => setShowMemoryDetails((v) => !v)}
                  >
                    {showMemoryDetails ? "Hide" : "Recap"}
                  </button>
                )}
              </div>
              {showMemoryDetails && (
                <div className="glade-talk-met-details">
                  {memory?.lastPlace && (
                    <div>
                      Last met near <strong>{memory.lastPlace}</strong>
                      {memory.lastYear !== undefined ? ` (${formatYear(memory.lastYear)})` : ""}
                    </div>
                  )}
                  {knownDetails.length > 0 && (
                    <div>Remembers: {knownDetails.join(" · ")}</div>
                  )}
                  {memory?.discussedTopics.length ? (
                    <div>Topics: {memory.discussedTopics.join(", ")}</div>
                  ) : null}
                </div>
              )}
              {!sentThisSession && (
                <div className="glade-talk-starters">
                  {RETURNING_STARTERS.map((starter) => (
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
              )}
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
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.currentTarget.blur();
            }
          }}
          maxLength={1000}
          placeholder={`Speak to ${given}…`}
          aria-label={`Speak to ${given}`}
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
        {viewMode === "walk"
          ? companionMode === "walk_with_me"
            ? `${given} walks beside you — click the street + WASD to move, Enter to type. Powered by civs.mused.com.`
            : `${given} stays aware of you — click the street + WASD to walk around, Enter to type. Powered by civs.mused.com.`
          : who === "guide"
            ? `${given} is an imagined Roman guide powered by civs.mused.com.`
            : `${given} is an imagined Roman resident grounded in historical scholarship, powered by civs.mused.com.`}
        {character || knowsVisitor
          ? ` ${given} remembers who you are and your earlier conversations.`
          : ""}
      </small>
    </aside>
  );
}

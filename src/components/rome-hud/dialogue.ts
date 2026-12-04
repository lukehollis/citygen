// What is said when you stop someone in the street: a short spoken line and a few things you can
// ask, built from what the simulation already knows about the person (what they are doing, what
// worries them, what they eat, whose family they are). Asking swaps the line for the answer; the
// last two replies start a full conversation or take your leave.
import type { IconName } from "./icons";

export interface DialogueReply {
  id: string;
  text: string;
  /** what choosing it leads to, shown small beside it */
  note?: string;
  /** what is said back */
  answer?: string;
  /** the answer is the person's own words (quoted) rather than what is known of them */
  spoken?: boolean;
  act?: "talk" | "leave" | "spar";
  icon: IconName;
}

export interface Dialogue {
  said: string;
  spoken: boolean;
  replies: DialogueReply[];
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const stop = (s: string) => (/[.!?…]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

/** How people greet and part in the year shown. */
function manners(year: number): { hello: string; bye: string } {
  if (year < -625) return { hello: "Hail, stranger.", bye: "Go well." };
  if (year < 550) return { hello: "Salve.", bye: "Vale." };
  return { hello: "God keep you.", bye: "Go with God." };
}

const closing = (year: number): DialogueReply[] => [
  { id: "talk", text: "Walk with me.", note: "a longer talk", act: "talk", icon: "people" },
  { id: "leave", text: manners(year).bye, note: "leave", act: "leave", icon: "walk" },
];

export function residentDialogue(
  who: {
    name: string;
    occupation: string;
    activity: string;
    worry?: string;
    food?: string;
    gens?: string;
    carrying?: string | null;
    mood?: string;
    thought?: string;
  },
  year: number,
  metBefore: boolean
): Dialogue {
  const { hello } = manners(year);
  const said = [
    hello,
    metBefore ? "We have spoken before." : "",
    `${who.name.split(",")[0]}, ${who.occupation}.`,
    who.carrying ? `I am carrying ${who.carrying}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const replies: DialogueReply[] = [
    {
      id: "doing",
      text: "What are you about?",
      answer: who.thought ? `${stop(cap(who.activity))} ${stop(who.thought)}` : `Just now? ${stop(cap(who.activity))}`,
      spoken: true,
      icon: "talk",
    },
  ];
  if (who.worry) {
    replies.push({ id: "worry", text: "What troubles you?", answer: stop(who.worry), spoken: true, icon: "talk" });
  }
  if (who.food) {
    replies.push({ id: "food", text: "What will you eat today?", answer: stop(who.food), spoken: true, icon: "bread" });
  }
  if (who.gens) {
    replies.push({
      id: "gens",
      text: "Who are your people?",
      answer: `We are of the gens ${who.gens}.`,
      spoken: true,
      icon: "laurel",
    });
  }
  return {
    said,
    spoken: true,
    replies: [
      ...replies,
      { id: "spar", text: "Test your steel!", note: "challenge to a spar", act: "spar", icon: "crossed_swords" },
      ...closing(year),
    ],
  };
}

export function notableDialogue(
  who: { status: string; blurb: string; facts: string[] },
  year: number
): Dialogue {
  const replies: DialogueReply[] = [{ id: "who", text: "Who is this?", answer: stop(who.blurb), icon: "talk" }];
  if (who.facts.length > 0) {
    replies.push({
      id: "known",
      text: "What is told of them?",
      answer: who.facts.slice(0, 2).map(stop).join(" "),
      icon: "scroll",
    });
  }
  return { said: stop(cap(who.status)), spoken: false, replies: [...replies, ...closing(year)] };
}

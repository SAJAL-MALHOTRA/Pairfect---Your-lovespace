import { guide, sources, tools } from "../guide";

export const page = guide({
  slug: "agape-alternatives",
  playbook: "comparisons",
  title: "Agapé alternatives for couples who love questions",
  keyword: "agape alternatives",
  description: "Compare Agapé, Paired, SumOne and Pairfect. Try three original questions for two or put a personal prompt in a free digital love letter.",
  h1: "Agapé alternatives for daily conversations",
  introduction: "If you like Agapé’s daily question but want to pick the subject yourself, start with one of the three prompts below. You can send it on a card, ask it over dinner or save it for your next call.",
  action: tools.letter,
  alternative: { url: "/conversation-starters-for-couples", anchorText: "Browse questions" },
  sections: [
    {
      heading: "Three questions you can use right now",
      body: "- **For a quiet evening.** What’s one part of your day you’d have liked me to be there for, even if all we did was sit together?\n- **For a long journey.** If you could put one familiar sound from home in my headphones, which one would you choose?\n- **For the weekend.** Which ordinary errand could we turn into a small date, and what should we pick up on the way?\n\nSend just one. Answer it yourself too, so your partner gets a story along with the question.",
    },
    {
      heading: "Keep Agapé for an answer from each of you",
      body: "Agapé offers a personalized question each day and reveals the answers once you’ve both replied. That can be useful when one person tends to speak first and the other wants time to find their own words. Stick with it if that moment of discovery is the part you both enjoy.",
      link: sources.agape,
    },
    {
      heading: "Try Paired for more ways to answer",
      body: "Paired mixes questions with couples quizzes and games. If deciding what to ask is harder than finding time to talk, try choosing an activity together from a guided selection. Compare your answers over a call and ask about the one you found hardest to choose.",
      link: sources.paired,
    },
    {
      heading: "Try SumOne for a running diary",
      body: "SumOne collects replies to daily questions and ties them to a growing character called EggMon. Consider it if you both like the idea of revisiting your first answers later. You could make a date of reading a month’s worth of little memories together.",
      link: sources.sumone,
    },
    {
      heading: "Try Pairfect for a question with no deadline",
      body: "Make a love letter card around one moment. For example, write “I walked past that tiny station café today and thought of us sharing the last slice of cake. Where would you take me for breakfast now?” Download the card and send it yourself. Your partner can read the whole message without having to write anything back first.",
      link: tools.letter,
    },
  ],
  faqs: [
    {
      question: "Which alternative works if one of us dislikes writing?",
      answer: "Try Love Match in Pairfect. Pick answers separately, reveal them together and talk about a choice that surprised you. Or ask one of the questions above aloud while you walk.",
    },
    {
      question: "Is there a free way to send a personalized question?",
      answer: "Yes. The love letter card maker works in your browser without signing up. Download the card and share the image through a conversation you already use.",
    },
    {
      question: "Can we ask the same question every week?",
      answer: "Yes. Pick a question that changes with your circumstances. Try asking what you’d like more time for next week. When you talk again, ask how it went before making another plan.",
    },
  ],
  callToAction: "Put one question and your own answer on a card.",
  links: [
    ["paired-alternatives", "Alternatives to guided quizzes"],
    ["best-couples-apps", "Find an app for your next date"],
    ["love-letter-ideas", "Opening lines for your letter"],
    ["glossary/relationship-check-in", "What is a relationship check-in?"],
  ],
});

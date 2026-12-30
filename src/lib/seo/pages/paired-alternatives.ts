import { guide, sources, tools } from "../guide";

export const page = guide({
  slug: "paired-alternatives",
  playbook: "comparisons",
  title: "Paired alternatives for quizzes, games and date nights",
  keyword: "paired alternatives",
  description: "Compare Paired with Agapé, SumOne and Pairfect. Choose guided questions, a shared diary or browser games you can play with your partner tonight.",
  h1: "Paired alternatives for your next date",
  introduction: "Try Agapé if you want a single daily question, SumOne if you like keeping a diary together, or Pairfect if you’d rather play a round or take photos. Here’s what each choice looks like on a Tuesday night.",
  action: { url: "/play/love-match", anchorText: "Play Love Match" },
  alternative: tools.solo,
  sections: [
    {
      heading: "When Paired is still a good fit",
      body: "If your favorite part of Paired is getting a suggested activity instead of coming up with a topic yourself, you may already have what you want. Paired includes questions, relationship quizzes and games in its mobile app. Each of you downloads it and you connect your accounts.\n\nBefore switching, talk about which part you’d miss. Maybe it’s having a subject ready when you’re tired. Maybe it’s getting to see how differently you remember a date. Those are two different reasons to open an app.",
      link: sources.paired,
    },
    {
      heading: "Agapé for a clear stopping point",
      body: "Pick Agapé if one of you wants to spend a few minutes writing and then get on with the evening. A personalized question arrives each day. You can see what your partner wrote once you’ve both responded. If your work shifts rarely line up, you can each write at a convenient time and talk about the answers later.",
      link: sources.agape,
    },
    {
      heading: "SumOne for a record of small changes",
      body: "Consider SumOne when you’re more interested in looking back than in picking a new game. You answer daily questions, keep the responses and raise a character together. You might use the questions as a diary during a semester apart, then read through the things you wanted to do together when you’re back in the same place.",
      link: sources.sumone,
    },
    {
      heading: "Pairfect for a date you can start in a browser",
      body: "Try Love Match if you like answering separately and revealing what you chose. Love Match accepts guest invitations. Once your accounts are paired, you can take turns spotting clues in Riddle Night. You can also open the Duo Booth and take three side-by-side photos from separate devices.\n\nFor a first try, set a ten-minute limit. Spend five minutes playing and five minutes trading stories about the answer that surprised you most. If the game ends early, ask which question your partner would have added.",
      link: tools.play,
    },
  ],
  faqs: [
    {
      question: "Is there a Paired alternative without a download?",
      answer: "Pairfect works in a browser. You can make a solo photo strip or love letter card without creating an account and send the image to your partner in an existing conversation.",
    },
    {
      question: "Can I bring my Paired answers into Pairfect?",
      answer: "Pairfect doesn’t import Paired answers. Check the original app for options to keep your responses before removing anything. Ask your partner before making copies of their private replies.",
    },
    {
      question: "What if we want to ask our own questions?",
      answer: "Try sending a question in a love letter card. Start with a specific shared memory, such as the moment you realized you’d missed your stop because you were talking. Give your partner time to answer in their own way.",
    },
  ],
  callToAction: "Try one round and see where your answers meet.",
  links: [
    ["best-couples-apps", "Five couples apps compared"],
    ["agape-alternatives", "More ways to share a daily question"],
    ["sumone-alternatives", "Ways to keep a diary for two"],
    ["conversation-starters-for-couples", "Questions to ask on your own"],
  ],
});

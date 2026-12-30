import { guide, sources, tools } from "../guide";

export const page = guide({
  slug: "best-couples-apps",
  playbook: "comparisons",
  title: "Best couples apps for dates, daily questions and gifts",
  keyword: "best couples apps",
  description: "Compare Pairfect, Paired, SumOne, Widgetable and Agapé by how you actually spend time together, from daily questions to long-distance photo dates.",
  h1: "The best couples apps for how you spend time together",
  introduction: "Want to make something together tonight? Try Pairfect. For a question you can answer over breakfast, start with Agapé or SumOne. Here’s how five couples apps fit into an ordinary week, including when we’d choose another app over our own.",
  action: tools.play,
  alternative: tools.solo,
  sections: [
    {
      heading: "Pairfect for a date across two screens",
      body: "Start in a browser and open the Duo Booth. Prop up your phones, choose a frame and get three photos of yourselves in the same strip. If you rarely have a quiet room at the same time, make a virtual bouquet or write a love letter card instead. You can try the solo tools without creating an account.\n\nWe make Pairfect, so this is a guide to the differences we’d consider as a couple. We haven’t scored the apps or ranked them by popularity.",
      link: { url: "/pricing", anchorText: "Compare Pairfect Plus passes" },
    },
    {
      heading: "Paired for a mix of questions and games",
      body: "Paired gives you a choice of guided activities such as couples quizzes, games and questions. You both install the app and link your accounts. Pick this if you like a little structure and usually have a few minutes together. If choosing from several activities is the part that stalls your evenings, consider a single daily question instead.",
      link: sources.paired,
    },
    {
      heading: "Agapé for a question to come back to",
      body: "Agapé sends a personalized question each day. Once both of you reply, you can read each other’s answers. It suits split schedules, especially if one person likes thinking before they speak. If you want to leave a surprise that your partner can read without answering first, try sending a card.",
      link: sources.agape,
    },
    {
      heading: "SumOne for a shared daily diary",
      body: "In SumOne you collect answers to daily questions and watch a little character named EggMon grow. Try it if you’d enjoy flipping back through your answers months later. Imagine reading what each of you thought would happen on your first trip together, long after you know how it went.",
      link: sources.sumone,
    },
    {
      heading: "Widgetable for a glance at your phone",
      body: "Widgetable offers shared experiences including raising pets and posting updates. It’s a good fit when you’d smile at a tiny update on your phone during a busy day. Think about what you’re both comfortable displaying when someone else can see your screen.",
      link: sources.widgetable,
    },
  ],
  faqs: [
    {
      question: "Which couples app should we try first for long distance?",
      answer: "Check your calendars first. If you share a free half hour, use Cozy Cinema to watch a YouTube video together. If your working hours barely overlap, try answering the same question at different times in Agapé.",
    },
    {
      question: "Do we have to buy a subscription together?",
      answer: "No. Start with a free solo tool or send a guest invitation from Love Match. One optional Pairfect Plus pass covers both linked partners and doesn’t renew automatically. Review the current passes on the pricing page before choosing.",
    },
    {
      question: "What if only one of us wants an app?",
      answer: "Send one small thing your partner can open in your usual chat, such as a downloaded photo strip. Ask them what they’d like to try next before setting up a shared routine.",
    },
  ],
  callToAction: "Pick one activity you’d both like to repeat next week.",
  links: [
    ["paired-alternatives", "Paired alternatives for two"],
    ["agape-alternatives", "Agapé alternatives for daily questions"],
    ["sumone-alternatives", "SumOne alternatives for shared memories"],
    ["widgetable-alternatives", "Widgetable alternatives for little surprises"],
    ["long-distance-relationship-activities", "Long-distance date ideas"],
    ["newlywed-activities", "Things to try as newlyweds"],
  ],
});

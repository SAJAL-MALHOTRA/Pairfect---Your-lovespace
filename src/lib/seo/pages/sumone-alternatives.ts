import { guide, sources, tools } from "../guide";

export const page = guide({
  slug: "sumone-alternatives",
  playbook: "comparisons",
  title: "SumOne alternatives for shared diaries and daily rituals",
  keyword: "sumone alternatives",
  description: "Compare SumOne’s daily questions and EggMon with Widgetable, Agapé and Pairfect. Try a photo diary or a small surprise in your browser.",
  h1: "SumOne alternatives for a shared diary",
  introduction: "There are two parts to SumOne that people often want to keep together. You answer questions about your relationship and watch a character grow. Think about which part you’d miss more before you switch.",
  action: tools.letter,
  alternative: tools.flowers,
  sections: [
    {
      heading: "Keep SumOne if you love both parts",
      body: "SumOne pairs a daily question with EggMon, a little character that grows with your answers. You can revisit what you wrote. If you enjoy caring for EggMon as much as reading each other’s replies, a plain notes app will probably feel like a big change.\n\nTry looking back over your last week. Did you reopen a funny answer to read it together? Did one of you send a screenshot of EggMon? Those moments are clues about which feature to look for.",
      link: sources.sumone,
    },
    {
      heading: "Widgetable for sharing a pet",
      body: "If your favorite part is having something small to look after together, Widgetable lets you raise virtual pets and see updates on your home screen. Think about whether you’d like to see those updates alongside the rest of your phone activity. If your favorite part is writing, you might prefer a question app.",
      link: sources.widgetable,
    },
    {
      heading: "Agapé for a daily exchange",
      body: "Agapé gives you a personalized daily question. You can read both answers after each of you has written one. Try it if you enjoy answering a prompt on the train and finding out what your partner thought by the time you get home. It’s a good option for couples who like a routine someone else sets.",
      link: sources.agape,
    },
    {
      heading: "Pairfect for a scrapbook on your own schedule",
      body: "Use the Duo Booth to keep a photo diary from two different places. On the first Sunday of each month, take a strip with the same three poses. Hold up the book you’re reading, show what you made for breakfast and finish with your best sleepy face. Download the strip and save it in a dated folder.\n\nWhen your schedules don’t overlap, make a love letter card instead. Write the date and finish the sentence “The tiny thing I want to remember about this week is…” Send the image through your usual chat. Next time, let your partner pick the sentence.",
      link: tools.duo,
    },
  ],
  faqs: [
    {
      question: "Does Pairfect have an EggMon equivalent?",
      answer: "No. Pairfect’s Gratitude Jar is a collection of notes you leave for one another. If you want a creature to raise together, look at SumOne or Widgetable first.",
    },
    {
      question: "Can we move old SumOne entries to Pairfect?",
      answer: "There’s no automatic transfer from SumOne. Before changing apps, decide together which memories you want to keep and review the options in SumOne while you still have access to your entries.",
    },
    {
      question: "What can we try if we keep missing days?",
      answer: "Pick one recurring event, such as your first cup of tea after a weekend shift. Send a photo or one sentence each time it happens. You’ll have a record of an ordinary part of your life without needing a daily reminder.",
    },
  ],
  callToAction: "Write down one detail from this week that you’d like to read next year.",
  links: [
    ["best-couples-apps", "Compare five couples apps"],
    ["widgetable-alternatives", "Alternatives to a home-screen widget"],
    ["gratitude-jar-ideas", "Ideas for a shared gratitude jar"],
    ["relationship-memory-ideas", "Keep a record of your favorite moments"],
  ],
});

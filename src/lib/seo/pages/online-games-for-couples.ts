import { guide, tools } from "../guide";

export const page = guide({
  slug: "online-games-for-couples",
  playbook: "curation",
  title: "Online games for couples to play on two phones",
  keyword: "online games for couples",
  description: "Choose a quick game for two, from Love Match to IQ Duel. Play in your browser or try a simple game over text when your schedules don’t overlap.",
  h1: "Online games for couples on two phones",
  introduction: "For a quick round, open Love Match and see where your answers line up. If you’d rather solve a puzzle than keep score, try Riddle Night. You can start from the browser you’re reading this in.",
  action: { url: "/play/love-match", anchorText: "Play Love Match" },
  alternative: { url: "/riddles-for-couples", anchorText: "Read the riddles" },
  sections: [
    {
      heading: "Love Match for a first game",
      body: "Choose **Copy invite link** in Love Match and send it to your partner. They can join as a guest and enter a name if prompted. Wait for **Both screens synced** before starting. You each choose an answer before seeing what the other person picked. You’ll get more out of it if you resist the urge to hint, especially when you’re on a call. Once you reveal, pick the most surprising difference and ask where it came from.\n\nTry a practice round out loud. If your train got cancelled and you had a spare hour together, would you find somewhere to eat or wander around the station bookshop?",
      link: tools.play,
    },
    {
      heading: "Know Me Quiz for an old inside joke",
      body: "You probably know each other’s usual takeaway order. Do you know what your partner would order if they could only pick something new? Connect your accounts to play Know Me Quiz. Choose a deck without a Plus label to start for free. Compare your guesses and answers. Afterwards, give each other one question about a tiny detail from your last date. A wrong answer can be the start of a good story.",
      link: { url: "/quiz", anchorText: "Start Know Me Quiz" },
    },
    {
      heading: "IQ Duel for a little competition",
      body: "If your accounts are paired, either of you can start a six-round sprint. Test your memory and logic against the clock. Agree to play one duel before you start. The winner gets to choose tomorrow’s snack, and the other person picks the next game. If one of you has a slow connection, swap to a puzzle you can solve together.",
      link: { url: "/iq-duel", anchorText: "Open IQ Duel" },
    },
    {
      heading: "Riddle Night when you’re on the same team",
      body: "Connect your accounts to open a shared Riddle Night session. Read the wording aloud and say your first guess before you start ruling out possibilities. Let one person look for a literal answer while the other looks for wordplay. Swap roles on the next riddle. If the timer gets in the way, pick a puzzle from our written collection and take as long as you like.",
      link: { url: "/riddles-for-couples", anchorText: "Read the untimed riddles" },
    },
    {
      heading: "A photo hunt to play over text",
      body: "One person sends a close-up of an everyday object. The other gets three guesses and can ask for one wider photo. Try a chipped mug you both remember or the corner of a book you borrowed from them. Whoever guesses correctly sets tomorrow’s theme. This works across time zones because there’s nothing to join and no timer running.",
    },
  ],
  faqs: [
    {
      question: "How do we connect our accounts to play?",
      answer: "Sign in separately. One person creates a partner invite in setup. The other opens the link and chooses Join space, or enters the four-digit partner code and chooses Connect with code. If the invitation has expired, ask for a fresh link. Love Match has its own guest invite if you’d like to play before pairing.",
    },
    {
      question: "What should we play with just a few minutes?",
      answer: "Choose Love Match and stop after your first reveal. Save your favorite disagreement for a longer conversation, or take a quick photo of each other’s reactions in the Duo Booth.",
    },
  ],
  callToAction: "Ready to find out which answers you have in common?",
  links: [
    ["couples-quizzes", "More quizzes for two"],
    ["couple-challenge-ideas", "Challenges to try together"],
    ["riddles-for-couples", "Riddles for couples"],
    ["long-distance-relationship-activities", "Activities for different time zones"],
    ["online-photobooth-for-long-distance-couples", "How to share a photo strip"],
  ],
});

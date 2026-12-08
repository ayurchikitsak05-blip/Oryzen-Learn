import { DAILY_AI_HELPS } from "@/lib/ai/daily-allowance";
import { DIRECT_ACCESS_PRICE_INR } from "@/lib/access/gate";
import { POINTS_FOR_OWN_NOTES, POINTS_PER_HELPFUL, REDEEM_OPTIONS } from "@/lib/shared-notes/points";

/**
 * "What is Oryzen Learn?" (owner, 8 Dec 2026): every feature explained as a question and a
 * plain answer, so a new student understands the app in a few minutes. Keep it in step with
 * the app: when a feature or a limit changes, change its answer here.
 */
export interface FaqItem {
  id: string;
  q: string;
  /** Short paragraphs. */
  a: string[];
  /** Where in the app to try it. */
  link?: { href: string; label: string };
}

export interface FaqGroup {
  id: string;
  title: string;
  items: FaqItem[];
}

const month = REDEEM_OPTIONS.find((option) => option.days === 30)?.points ?? 300;
const week = REDEEM_OPTIONS.find((option) => option.days === 7)?.points ?? 70;

export const FAQ: FaqGroup[] = [
  {
    id: "start",
    title: "Getting started",
    items: [
      {
        id: "what",
        q: "What is Oryzen Learn?",
        a: [
          "Oryzen Learn turns the books and lectures you already study from into a guided study plan. Upload a PDF of your textbook, and Oryzen helps you read it, understand it, revise it and test yourself on it, step by step.",
          "Think of it as a study partner that knows your book: it explains hard parts in simple words, makes notes and quizzes from your chapters, reminds you what to revise each day, and keeps your streak going.",
        ],
      },
      {
        id: "who",
        q: "Who is it for?",
        a: [
          "Students who study from books: school students (boards and NEET, JEE and other entrance exams), BAMS, MBBS and other college students, and anyone preparing for an exam. If you have a PDF of what you study, Oryzen can help with it.",
        ],
      },
      {
        id: "cost",
        q: "Is it free? What does Pro cost?",
        a: [
          `Reading, planning, revision, quizzes from your own cards, the Book Path, streaks and focus tools are free and unlimited. The only limit is AI help (explanations, stories, chapter notes and so on): ${DAILY_AI_HELPS.free} a day on the free plan.`,
          `Student Pro is ₹${DIRECT_ACCESS_PRICE_INR} a month including GST, with ${DAILY_AI_HELPS.pro} AI helps a day. It renews monthly and you can stop it any time. You can also earn free Pro days with helper points (see "Sharing and points").`,
        ],
        link: { href: "/pricing", label: "See plans" },
      },
      {
        id: "account",
        q: "Do I need an account?",
        a: [
          "You can look around first with Try Demo on the sign-in page; nothing is saved there. To keep your books, notes and progress, sign up with your email and a password. It takes a minute and there's no confirmation email to wait for.",
          "Students under 18 need a parent to agree before using Oryzen.",
        ],
        link: { href: "/auth", label: "Sign in or sign up" },
      },
      {
        id: "phone",
        q: "Does it work on my phone? Can I install it?",
        a: [
          "Yes. Oryzen is made for phones first, with tabs at the bottom (Today, Books, Practice, Tools), and works on laptops and tablets too.",
          "You can install it like an app: on Android Chrome or a laptop, tap \"Install\" on the card on Today or Tools; on iPhone, open it in Safari, tap Share, then \"Add to Home Screen\".",
        ],
      },
      {
        id: "privacy",
        q: "Is my data private?",
        a: [
          "Books you open in the reader stay on your own phone or computer. Your notes, saved answers and progress are kept in your account so you can use them on any device. There's no advertising, and your data is never sold.",
          "When you ask the AI something, the passage you asked about is sent to our AI provider to get the answer. Notes are shared with other students only if you choose to share them.",
        ],
        link: { href: "/privacy", label: "Read the privacy notice" },
      },
    ],
  },
  {
    id: "books",
    title: "Books and reading",
    items: [
      {
        id: "upload",
        q: "Can I use my own books? Which files work?",
        a: [
          "Yes: upload any PDF in Books (textbooks, notes, guides, NCERT chapters). Typed PDFs work best. Hindi books work too.",
          "A scanned PDF that is only pictures of pages has no text inside it, so Oryzen can show it but can't explain or quiz it. Locked (password) PDFs need to be unlocked first.",
        ],
        link: { href: "/reader", label: "Open Books" },
      },
      {
        id: "word",
        q: "What happens when I tap a word?",
        a: [
          "You see up to three meanings of the word, with an example sentence, from a free dictionary. For subject words the dictionary doesn't know, tap \"Explain in this sentence\" and Oryzen explains it from your book.",
          "\"Study this paragraph\" picks the whole paragraph for you, so you don't have to select text by hand.",
        ],
      },
      {
        id: "explain",
        q: "Can it explain a paragraph, a page, a chapter or the whole book?",
        a: [
          "Yes. Under the reader's toolbar, \"Study without selecting\" has This page, Chapter and Whole book. Pick one, then choose how you want to learn it:",
          "Explain simply (plain, easy words) · Illustrate (a diagram or picture) · Story (remember it as a short story) · Chapter notes or Revision notes (key points to revise) · Test me (a few quick questions). Every answer can be saved to My Notes.",
        ],
      },
      {
        id: "summary",
        q: "Can it summarise a whole book?",
        a: [
          "Yes. Tap Whole book, then Book summary. It reads a part of every chapter so the summary covers the whole book. Once made, it opens instantly next time without using another AI help.",
        ],
      },
      {
        id: "notes",
        q: "Can I highlight and make my own notes?",
        a: [
          "Yes. Select text to highlight it or add a note in the margin, save passages and AI answers to My Notes, and download your notes whenever you like.",
        ],
        link: { href: "/notes", label: "My Notes" },
      },
    ],
  },
  {
    id: "path",
    title: "Study path and practice",
    items: [
      {
        id: "bookpath",
        q: "What is the Book Path?",
        a: [
          "Every book you upload becomes a step-by-step path. Its chapters become parts, made of short lessons of 3 pages. A card on top always shows your next step.",
          "Each part ends with a checkpoint quiz made from your book's own sentences: score 80% to open the next part. Already know a chapter? Take the skip-ahead test (85%).",
        ],
        link: { href: "/path", label: "Open Book path" },
      },
      {
        id: "revise",
        q: "How does daily revision work?",
        a: [
          "Your notes become revision cards. Each day Oryzen shows the cards that are due plus up to 5 new ones. After each card you choose Not yet, Hard, Got it or Easy, and Oryzen schedules it: \"Not yet\" comes back tomorrow; cards you know well come back after days or weeks.",
          "This is spaced repetition, the method used by toppers and by apps like Anki, so you remember more with less time.",
        ],
        link: { href: "/revise", label: "Open Revise" },
      },
      {
        id: "practice",
        q: "What kinds of practice are there?",
        a: [
          "Fill-the-gap cards, multiple choice, a matching game, chapter checkpoints, and Test me questions on any page or chapter. Cards you keep forgetting are collected as weak cards so you can practise just those.",
        ],
      },
      {
        id: "anki",
        q: "I use Anki. Can I bring my decks?",
        a: [
          "Yes. In Revise, tap Import from Anki and choose an .apkg deck (saved with \"Support older Anki versions\") or Anki's plain-text export. Cards go into a subject named after the deck, and fill-in-the-blank cards stay fill-the-gap.",
        ],
      },
      {
        id: "weak",
        q: "How do I find my weak topics?",
        a: [
          "Open a subject: its Chapters tab marks chapters with weak spots (quiz pages you struggled with and cards you forgot twice or more), with a \"Practise weak cards\" button.",
        ],
      },
      {
        id: "plan",
        q: "Can it plan my studies before an exam?",
        a: [
          "Yes. Tell Oryzen your exam and month, and Today shows a countdown and a daily plan, with Today's mix: what to revise, which lecture to continue and which note to look at.",
        ],
        link: { href: "/hub", label: "Open Today" },
      },
    ],
  },
  {
    id: "lectures",
    title: "Lectures",
    items: [
      {
        id: "youtube",
        q: "Can I study from YouTube lectures?",
        a: [
          "Yes. Paste a YouTube lecture link in Lectures. Oryzen lists the lecture's topics so you can jump straight to each one, and you can mark your own topics as you watch. Lecture topics are free and unlimited.",
        ],
        link: { href: "/video", label: "Open Lectures" },
      },
    ],
  },
  {
    id: "motivation",
    title: "Staying on track",
    items: [
      {
        id: "streak",
        q: "How do streaks and week stamps work?",
        a: [
          "Study for 10 minutes in a day (reading, lectures, revision or the timer) and you earn that day's stamp. Stamps in a row make your streak, shown on Today.",
        ],
      },
      {
        id: "xp",
        q: "What are XP, levels, quests and streak freezes?",
        a: [
          "You earn XP for lessons (20), checkpoints (50), revision cards (2 each) and quests (10). XP raises your level, from Seed and Sprout up to Forest.",
          "Today shows 3 small quests a day and a daily goal of 50 XP. Finish all three quests to earn a streak freeze (hold up to 2): it saves your streak if you miss a day.",
        ],
      },
    ],
  },
  {
    id: "sharing",
    title: "Sharing and points",
    items: [
      {
        id: "shared",
        q: "What are shared notes?",
        a: [
          "When students upload the same book file, they can share notes with each other. If notes already exist for your book, you'll see \"Students who have this book shared notes. Read them free\" when you open it. Reading them doesn't use your AI helps.",
          "Only students with the same book file see them. Authors show a nickname or \"A student\"; their name and email stay private.",
        ],
      },
      {
        id: "points",
        q: "How do I earn helper points, and what can I get?",
        a: [
          `Share your own notes for a book and earn ${POINTS_FOR_OWN_NOTES} points, and ${POINTS_PER_HELPFUL} more each time another student marks them helpful.`,
          `Spend points on free Pro: ${week} points for 7 days, ${month} points for a month. See your points on the Tools page.`,
        ],
        link: { href: "/me", label: "Open Tools" },
      },
      {
        id: "handwritten",
        q: "My notes are handwritten. Can I still share them?",
        a: [
          "Yes. Open the book, tap Add my notes, and choose up to 5 photos or a PDF of your pages. Oryzen types them out in your own words; you check and fix the typed version, then share it. Up to 10 handwritten pages a day.",
        ],
      },
    ],
  },
  {
    id: "help",
    title: "Help",
    items: [
      {
        id: "beta",
        q: "What does \"Beta\" mean?",
        a: [
          "Oryzen Learn is ready to use but still being tested and improved, so a few things may be unfinished or wrong. The Beta label says so honestly.",
        ],
      },
      {
        id: "mistake",
        q: "I found a mistake. How do I tell you?",
        a: [
          "Tap \"Report a mistake\" (the flag at the top of every page), say what's wrong, and send. We read every report.",
        ],
      },
    ],
  },
];

/** Questions whose words match the search (question and answer text). */
export function searchFaq(groups: readonly FaqGroup[], query: string): FaqGroup[] {
  const words = query.toLowerCase().split(/\s+/).filter((word) => word.length > 1);
  if (words.length === 0) return [...groups];
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        const text = `${item.q} ${item.a.join(" ")}`.toLowerCase();
        return words.every((word) => text.includes(word));
      }),
    }))
    .filter((group) => group.items.length > 0);
}

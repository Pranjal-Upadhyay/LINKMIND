import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy | LinkMind",
  description: "What LinkMind does with the links and messages you send it.",
};

const SECTIONS: Array<[string, string]> = [
  [
    "What LinkMind is",
    "LinkMind is a personal, non-commercial tool. It saves links that its owner and people they invite choose to send to it.",
  ],
  [
    "What it receives",
    "When you message the LinkMind WhatsApp number, it receives your phone number, the text of that message and any link in it. When you share a link from your phone or the website, it receives that link and any note with it. It cannot see your other chats.",
  ],
  [
    "How it is used",
    "LinkMind opens the public page behind the link and writes a title, topic and short summary. The link, the message text, the sender's number and the page content are sent to an AI service (Groq) to do this.",
  ],
  [
    "What is stored",
    "The link, title, topic, summary, date and where it came from are saved in the owner's private Notion workspace. The app runs on Vercel, whose short-term server logs may include links and phone numbers. Saved links can be seen in the LinkMind app.",
  ],
  ["Sharing", "Your data is not sold or used for advertising. It is only passed to the services named above, so LinkMind can work."],
  [
    "Deleting your data",
    "Ask the owner, or open an issue on the LinkMind GitHub page without including private details, and the links you sent will be deleted.",
  ],
];

export default function PrivacyPage() {
  return (
    <article className="max-w-2xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">Last updated 24 December 2026</p>
      </header>
      {SECTIONS.map(([title, text]) => (
        <section key={title} className="space-y-1">
          <h2 className="text-base font-semibold text-foreground">{title}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
        </section>
      ))}
      <p className="text-sm">
        <a className="text-primary underline" href="https://github.com/Pranjal-Upadhyay/LINKMIND/issues">
          LinkMind on GitHub
        </a>
      </p>
    </article>
  );
}

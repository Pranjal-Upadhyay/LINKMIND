# LinkMind — AI-Powered Personal Knowledge Organizer

LinkMind is an autonomous personal knowledge management system that extracts, summarizes, classifies, and organizes web links directly into your **Notion** database.

Send links via the web dashboard, **1-Tap iPhone/Android Share Sheet**, or **Zero-Touch WhatsApp Auto-Sync**—LinkMind reads the actual content, picks or creates the right topic dynamically with **Groq AI**, and keeps your Notion knowledge base organized without manual sorting.

---

## Features

- **Smart Content Extraction**
  - **GitHub**: Fetches repo metadata, stars, language, topics, and README via GitHub API.
  - **Articles & Docs**: Extracts clean body text and author metadata using Mozilla Readability + JSDOM (with SSRF protection).
  - **YouTube & X/Twitter**: Pulls public metadata via oEmbed and safely handles restricted/inaccessible links.
- **Dynamic AI Taxonomy (Groq LLM)**
  - Summarizes content and assigns `Content Type`, `Topic`, `Subtopic`, `Relevance`, and `AI Confidence`.
  - Automatically reuses existing Notion topics or registers new ones when a new subject appears.
  - Deduplicates canonical URLs before inserting into Notion.
- **Zero-Touch WhatsApp Auto-Sync**
  - Link your WhatsApp once via QR code (Linked Devices) in **Settings**.
  - Filter by specific contacts, phone numbers, groups, or your *"Message Yourself"* chat so only relevant links are auto-saved to Notion.
- **1-Tap Phone Share Sheet**
  - Built-in `/api/process` endpoint accepts messy shared text from iOS Shortcuts or Android HTTP Shortcuts and extracts URLs + notes automatically.

---

## Tech Stack

- **Framework**: Next.js 14 (App Router) & TypeScript
- **Styling**: Tailwind CSS + Lucide Icons (Dark & Light mode)
- **Database**: Notion API (`@notionhq/client`)
- **AI Engine**: Groq SDK (`groq-sdk`) with configurable model & heuristic fallback
- **WhatsApp Sync**: `@whiskeysockets/baileys` + `qrcode`

---

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your credentials:
   ```env
   NOTION_API_KEY=secret_...
   NOTION_DATABASE_ID=your_notion_database_id
   GROQ_API_KEY=gsk_...
   GROQ_MODEL=openai/gpt-oss-120b
   LINKMIND_PROFILE="One sentence about you"   # optional: decides what counts as High relevance
   ```

3. **Run the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

4. **Enable Autonomous WhatsApp Sync (Optional)**
   - Visit **Settings** (`/settings`) in LinkMind.
   - Click **Connect WhatsApp (QR)** and scan with **WhatsApp → Linked Devices**.
   - Add the contact names or phone numbers you want LinkMind to watch.

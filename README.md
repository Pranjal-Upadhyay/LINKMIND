# LinkMind — AI-Powered Personal Knowledge Organizer

**LinkMind** is an autonomous personal knowledge management system that extracts, semantically understands, classifies, and organizes external web resources directly into your Notion database.

Built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **shadcn/ui-inspired** components, LinkMind turns messy links from WhatsApp, GitHub, Twitter/X, YouTube, and websites into an intelligent, structured taxonomy without requiring manual categorization.

---

## 🌟 Key Features

1. **Autonomous Content Extraction Pipeline**
   - **GitHub Repositories**: Automatically extracts repo name, owner, stars, forks, primary language, topics, and README summary using the GitHub REST API.
   - **Articles & Documentation**: Extracts clean article text, metadata, and author bylines using Mozilla Readability and JSDOM with SSRF safety checks.
   - **YouTube Videos**: Extracts video titles, channels, and descriptions via oEmbed API.
   - **X / Twitter**: Extracts post content via public oEmbed where accessible. If content is protected or behind an auth wall, retains the URL and flags the item for review instead of pretending it analyzed it.
   - **Prompt Injection Defense**: All untrusted web content is isolated within strict boundary delimiters to ensure external web text cannot override AI classification instructions.

2. **Dynamic Category Intelligence**
   - **Zero Hardcoded Topics**: Topic taxonomy evolves dynamically as you add links.
   - **Similarity Matching**: Inspects existing Notion topics before creating new ones, preventing duplicates such as "AI Agents" vs "AI Agent".
   - **Notion Schema Auto-Update**: When a genuinely new category emerges, LinkMind updates the Notion database select options.

3. **10-Step Processing Pipeline**
   1. URL syntax & SSRF safety validation.
   2. Platform detection (GitHub, X/Twitter, YouTube, Website, Other).
   3. Content & metadata extraction.
   4. Taxonomy query: retrieves current Notion topics.
   5. Semantic classification & structured JSON generation (Groq LLM / fallback).
   6. Zod schema validation.
   7. Category decision (reuse existing vs. register new topic).
   8. Relevance scoring & Review Queue routing (low confidence / inaccessible).
   9. Canonical URL normalization & duplicate detection (strips `utm_*`, `fbclid`, `ref` for matching without mutating saved URL).
   10. Notion database write (`Saved Links`).

4. **Multi-View Dashboard & Taxonomy Management**
   - **Dashboard**: Real-time KPI counters (Total Saved, Added Today, High Relevance, Pending Review, Topics count) and 1-click fast ingest bar.
   - **All Links**: Grid & Table views with live search, filters (topic, type, relevance, status, source), sorting, and direct Notion links.
   - **Topics**: Dynamically generated categories with link counts, sample resources, and tools to **Create**, **Rename**, or **Merge** topics across all saved links.
   - **Review Queue**: Dedicated queue for low-confidence classifications, inaccessible links, or newly proposed categories.
   - **Inbox**: Live feed of submitted links and their pipeline processing states (Pending, Processing, Completed, Failed, Needs Review).
   - **Settings & Status**: Zero-trust credential isolation verification, Notion connectivity test, and Groq engine status.

5. **Phase 3 Ready: WhatsApp Business Cloud API Architecture**
   - Ready-to-connect `/api/webhooks/whatsapp` endpoint.
   - Handles GET webhook verification with `hub.verify_token`.
   - Handles POST message payloads: parses text, extracts URLs with regex, identifies sender, deduplicates Meta retry events, and runs background ingestion.
   - Supports optional sender allowlist (`WHATSAPP_ALLOWED_NUMBERS`).

---

## 🛠 Technology Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript (Strict mode)
- **Styling**: Tailwind CSS with dark/light mode support
- **Icons**: Lucide React
- **Validation**: Zod
- **Database**: Notion API (`@notionhq/client`)
- **AI Classification**: Groq API (`groq-sdk` with `llama-3.3-70b-versatile`) + Rule-Based Heuristic Fallback
- **Content Parsers**: `@mozilla/readability`, `jsdom`

---

## 📁 Project Structure

```
LinkMind/
├── .env.example                # Example environment variables template
├── .env.local                  # Local secrets (strictly gitignored)
├── next.config.mjs             # Next.js configuration
├── package.json                # Project dependencies and scripts
├── tailwind.config.ts          # Tailwind design tokens & dark mode
├── tsconfig.json               # TypeScript compiler settings
├── scripts/
│   └── test-scenarios.ts       # 12-scenario end-to-end verification suite
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── inbox/route.ts          # Processing jobs & history
    │   │   ├── links/                  # Notion links CRUD
    │   │   │   ├── route.ts            # GET with search/filters, POST create
    │   │   │   └── [id]/route.ts       # PATCH update, DELETE archive
    │   │   ├── process/                # Single link 10-step pipeline
    │   │   │   ├── route.ts
    │   │   │   └── bulk/route.ts       # Bulk URLs ingestion
    │   │   ├── review-queue/route.ts   # Pending review approval/rejection
    │   │   ├── stats/route.ts          # Dashboard metrics
    │   │   ├── status/route.ts         # Diagnostic health checks
    │   │   ├── topics/route.ts         # Topic taxonomy (create, rename, merge)
    │   │   └── webhooks/whatsapp/route.ts # Official WhatsApp Cloud webhook
    │   ├── inbox/page.tsx              # Processing feed view
    │   ├── links/page.tsx              # All Links table & cards with filters
    │   ├── review/page.tsx             # Review Queue
    │   ├── settings/page.tsx           # Settings & Diagnostics
    │   ├── topics/page.tsx             # Dynamic Topics & Taxonomy manager
    │   ├── globals.css                 # Clean CSS variables & base styles
    │   ├── layout.tsx                  # Root layout with Dark theme default
    │   └── page.tsx                    # Main Dashboard
    ├── components/
    │   ├── AddLinkModal.tsx            # Single & bulk link submission modal
    │   ├── AppShell.tsx                # Client app shell with global state
    │   ├── ContentTypeIcon.tsx         # Content type & source badges
    │   ├── LinkCard.tsx                # Resource card component
    │   ├── Navbar.tsx                  # Responsive mobile header
    │   ├── Sidebar.tsx                 # Desktop sidebar navigation
    │   ├── StatusBadge.tsx             # Status & Relevance badges
    │   └── ThemeToggle.tsx             # Dark/Light theme switcher
    └── lib/
        ├── ai/
        │   ├── dynamic-topics.ts       # Taxonomy matching & canonicalization
        │   ├── fallback.ts             # Rule-based fallback classifier
        │   ├── groq.ts                 # Groq LLM classifier provider
        │   ├── index.ts                # AI Provider factory & orchestration
        │   └── types.ts                # Zod classification schemas
        ├── extractor/
        │   ├── article.ts              # Readability HTML extractor
        │   ├── github.ts               # GitHub repository metadata & README
        │   ├── index.ts                # Unified platform extraction orchestrator
        │   ├── security.ts             # SSRF defense & URL canonicalization
        │   ├── twitter.ts              # X/Twitter oEmbed & fallback notes
        │   └── youtube.ts              # YouTube oEmbed metadata extractor
        ├── notion/
        │   ├── client.ts               # Notion client with rate-limit retry
        │   ├── service.ts              # High-level database service layer
        │   └── types.ts                # Notion database property types
        ├── pipeline/
        │   └── link-processor.ts       # Core 10-step ingestion pipeline
        ├── storage/
        │   └── inbox-store.ts          # Local job tracking & history store
        ├── utils.ts                    # Tailwind merge & date helpers
        └── whatsapp/
            └── handler.ts              # Meta webhook verification & parser
```

---

## ⚙️ Configuration & Environment Variables

Credentials are read from `.env.local`. **Never commit `.env.local` to git.**

### Required Variables:

```bash
# Notion Database Configuration
NOTION_API_KEY=secret_...
NOTION_DATABASE_ID=40acd9bd152b80aab001db7d373df810

# Groq AI Configuration
GROQ_API_KEY=gsk_...
GROQ_MODEL=llama-3.3-70b-versatile
```

> **Note on Groq API**:
> If `GROQ_API_KEY` is not set, LinkMind seamlessly uses its built-in rule-based heuristic classification engine. To enable Groq's high-intelligence LLM classification:
> 1. Sign up for free at [console.groq.com](https://console.groq.com).
> 2. Generate an API Key.
> 3. Add `GROQ_API_KEY=gsk_...` to your `.env.local` file and restart the dev server.

### Optional Future WhatsApp Variables:

```bash
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_VERIFY_TOKEN=my_secure_random_token_123
WHATSAPP_APP_SECRET=
WHATSAPP_API_VERSION=v20.0
WHATSAPP_ALLOWED_NUMBERS=+1234567890,+919876543210
```

---

## 🚀 Running the Application

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 3. Production Build
```bash
npm run build
npm run start
```

### 4. Run End-to-End Test Suite
```bash
npm run test:scenarios
```
This runs the automated 12-scenario verification test suite covering:
1. GitHub repository extraction
2. Technical tutorial analysis
3. Web article extraction
4. YouTube video metadata
5. Inaccessible X/Twitter post handling
6. Bulk URLs submission
7. Duplicate URL detection & prevention
8. Existing topic taxonomy matching
9. New topic proposal
10. Notion API failure handling
11. AI API failure handling
12. Credential isolation verification

---

## 📱 Phase 3: WhatsApp Integration Setup

When you are ready to forward links from WhatsApp to LinkMind:

1. **Create a Meta Developer Account**:
   - Go to [developers.facebook.com](https://developers.facebook.com) and create a Business App.
   - Add the **WhatsApp** product to your app.

2. **Configure Webhook**:
   - In the Meta Developer Dashboard, go to **WhatsApp > Configuration > Webhook**.
   - Set the **Callback URL**: `https://your-public-domain.com/api/webhooks/whatsapp` (using ngrok or your deployed Vercel domain).
   - Set the **Verify Token**: Choose a secret string (e.g., `linkmind_meta_webhook_2026`) and add it to `.env.local`:
     ```bash
     WHATSAPP_VERIFY_TOKEN=linkmind_meta_webhook_2026
     ```
   - Click **Verify and Save** in the Meta portal.

3. **Subscribe to Messages**:
   - Under Webhook fields, click **Subscribe** to `messages`.

4. **Restrict Access (Optional)**:
   - To ensure only you and your brother can submit links, add your phone numbers in E.164 format:
     ```bash
     WHATSAPP_ALLOWED_NUMBERS=+919876543210,+15551234567
     ```

Incoming links sent to your WhatsApp Business number will automatically be extracted, classified by LinkMind, and saved to your Notion database!

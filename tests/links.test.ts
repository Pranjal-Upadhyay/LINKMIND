import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { duplicateSearchTerms, normalizeUrlForComparison } from "../src/lib/extractor/security";
import { twitterOembedUrl } from "../src/lib/extractor/twitter";
import { setNotionClientForTests } from "../src/lib/notion/client";
import {
  clearRecordsCache,
  createNotionRecord,
  findDuplicateUrl,
  getAllNotionRecords,
  getDashboardStats,
} from "../src/lib/notion/service";
import { decideReview, isPlaceholderUrl } from "../src/lib/review/rules";
import { handleIncomingWhatsAppMessages, parseWhatsAppPayload } from "../src/lib/whatsapp/handler";

process.env.NOTION_API_KEY = "test";
process.env.NOTION_DATABASE_ID = "test-db";

type Row = { id: string; url: string; topic?: string; relevance?: string; status?: string };
let rows: Row[] = [];
let creates = 0;

const page = (r: Row) => ({
  id: r.id,
  created_time: "2026-12-22T10:00:00.000Z",
  properties: {
    Name: { title: [{ plain_text: r.id }] },
    URL: { url: r.url },
    Topic: { select: r.topic ? { name: r.topic } : null },
    Relevance: { select: r.relevance ? { name: r.relevance } : null },
    Status: { select: { name: r.status || "New" } },
    "Date Added": { date: { start: "2026-12-22" } },
  },
});

function matches(row: Row, f: any): boolean {
  if (!f) return true;
  if (f.or) return f.or.some((x: any) => matches(row, x));
  if (f.and) return f.and.every((x: any) => matches(row, x));
  if (f.url?.equals) return row.url === f.url.equals;
  if (f.url?.contains) return row.url.toLowerCase().includes(f.url.contains.toLowerCase());
  const value = ({ Topic: row.topic, Relevance: row.relevance, Status: row.status || "New" } as any)[
    f.property
  ];
  return f.select.is_empty ? !value : value === f.select.equals;
}

/** A Notion stand-in that, like the real one, never returns more than 100 rows at once. */
function fakeNotion(onCreate: (payload: any, n: number) => any) {
  setNotionClientForTests({
    databases: {
      retrieve: async () => ({ properties: { Topic: { type: "select", select: { options: [] } } } }),
      query: async ({ filter, page_size = 100, start_cursor }: any) => {
        const all = rows.filter((r) => matches(r, filter));
        const from = Number(start_cursor || 0);
        const to = from + Math.min(page_size, 100);
        return {
          results: all.slice(from, to).map(page),
          has_more: to < all.length,
          next_cursor: to < all.length ? String(to) : null,
        };
      },
    },
    pages: {
      create: async (payload: any) => onCreate(payload, ++creates),
    },
  });
}

const store = (payload: any) => {
  const p = payload.properties;
  const row = { id: `new-${rows.length}`, url: p.URL.url, topic: p.Topic?.select.name, status: p.Status.select.name };
  rows.push(row);
  return page(row);
};
const timeout = () => Object.assign(new Error("Request timed out"), { code: "notionhq_client_request_timeout" });
const link = {
  name: "A link", url: "https://example.org/a", contentType: "Article", topic: "Education",
  relevance: "High", source: "Website",
} as const;

beforeEach(() => {
  rows = [];
  creates = 0;
  clearRecordsCache();
  fakeNotion(store);
});

test("a timeout after Notion saved the page does not save it twice", async () => {
  fakeNotion((p) => { store(p); throw timeout(); });
  const saved = await createNotionRecord(link);
  assert.equal(rows.length, 1);
  assert.equal(saved.topic, "Education");
});

test("a server error after Notion saved the page does not save it twice", async () => {
  fakeNotion((p) => {
    store(p);
    throw Object.assign(new Error("bad gateway"), { code: "notionhq_client_response_error", status: 502 });
  });
  await createNotionRecord(link);
  assert.equal(rows.length, 1);
});

test("a timeout before Notion saved the page is tried again, topic intact", async () => {
  fakeNotion((p, n) => { if (n === 1) throw timeout(); return store(p); });
  const saved = await createNotionRecord(link);
  assert.equal(rows.length, 1);
  assert.equal(saved.topic, "Education");
});

test("only a rejected topic is saved without one, for review", async () => {
  fakeNotion((p) => {
    if (p.properties.Topic) throw Object.assign(new Error("bad option"), { code: "validation_error", status: 400 });
    return store(p);
  });
  const saved = await createNotionRecord(link);
  assert.equal(rows.length, 1);
  assert.equal(saved.status, "Review Required");
});

test("a refused request is reported, not retried", async () => {
  fakeNotion(() => { throw Object.assign(new Error("no access"), { code: "unauthorized", status: 401 }); });
  await assert.rejects(createNotionRecord(link), /no access/);
  assert.equal(creates, 1);
});

test("duplicates are found beyond the first 100 rows", async () => {
  rows = Array.from({ length: 350 }, (_, i) => ({ id: `r${i}`, url: `https://x.com/a/status/${1000 + i}?s=48` }));
  const found = await findDuplicateUrl("https://twitter.com/i/status/1340?s=20");
  assert.equal(found.existingRecord?.id, "r340");
  assert.equal((await findDuplicateUrl("https://x.com/a/status/134")).isDuplicate, false);
});

test("a failed duplicate check says so", async () => {
  setNotionClientForTests({ databases: { query: async () => { throw Object.assign(new Error("x"), { status: 400 }); } } });
  assert.deepEqual(await findDuplicateUrl("https://a.com"), { isDuplicate: false, checkFailed: true });
});

test("dashboard numbers and lists cover every row", async () => {
  rows = Array.from({ length: 1124 }, (_, i) => ({
    id: `r${i}`, url: `https://a.com/${i}`, topic: i % 2 ? "Jobs" : "AI",
    relevance: i < 540 ? "High" : i < 1100 ? "Low" : undefined,
    status: i < 272 ? "Review Required" : "New",
  }));
  const stats = await getDashboardStats();
  assert.equal(stats.totalLinks, 1124);
  assert.equal(stats.highRelevanceCount, 540);
  assert.equal(stats.pendingReviewCount, 272);
  assert.deepEqual(stats.topics.map((t) => t.count), [562, 562]);
  assert.equal((await getAllNotionRecords({ status: "Review Required" })).length, 272);
});

test("the same resource has one identity", () => {
  const same = (...urls: string[]) => assert.equal(new Set(urls.map(normalizeUrlForComparison)).size, 1, urls.join(" "));
  same("https://x.com/a/status/123?s=48", "https://twitter.com/i/status/123/video/1", "https://mobile.twitter.com/a/status/123");
  same("https://youtu.be/kCc8FmEb1nY?si=x", "https://www.youtube.com/watch?v=kCc8FmEb1nY&t=5s", "https://youtube.com/shorts/kCc8FmEb1nY");
  same("https://github.com/Foo/Bar.git", "https://www.github.com/foo/bar/");
  assert.notEqual(normalizeUrlForComparison("https://a.com/x?id=1"), normalizeUrlForComparison("https://a.com/x?id=2"));
  assert.deepEqual(duplicateSearchTerms("https://x.com/a/status/123?s=48"), ["123"]);
  assert.deepEqual(duplicateSearchTerms("https://www.a.com/"), ["a.com"]);
});

test("posts shared with /video/1 are looked up by id", () => {
  assert.equal(
    twitterOembedUrl("https://x.com/a/status/2133073973965733923/video/1?s=48"),
    "https://publish.twitter.com/oembed?url=https%3A%2F%2Ftwitter.com%2Fi%2Fstatus%2F2133073973965733923"
  );
});

test("review rules", () => {
  const facts = { accessible: true, gone: false, usedAI: true, confidence: 0.9, relevance: "High" } as const;
  assert.equal(decideReview(facts).action, "keep");
  assert.equal(decideReview(facts).relevance, "High");
  assert.equal(decideReview({ ...facts, gone: true }).action, "archive");
  assert.equal(decideReview({ ...facts, usedAI: false }).action, "hold");
  assert.equal(decideReview({ ...facts, accessible: false }).relevance, "Medium");
  assert.equal(decideReview({ ...facts, confidence: 0.3 }).relevance, "Medium");
  assert.ok(isPlaceholderUrl("https://your-domain.com/x") && isPlaceholderUrl("http://localhost:3000"));
  assert.ok(!isPlaceholderUrl("https://yourstory.com/x"));
});

const waPayload = (messages: any[]) => ({ entry: [{ changes: [{ value: { messages } }] }] });

test("WhatsApp: links in text and in photo captions are both found", () => {
  const found = parseWhatsAppPayload(
    waPayload([
      { from: "1", id: "t", type: "text", text: { body: "see https://a.com/x." } },
      { from: "1", id: "i", type: "image", image: { caption: "https://b.com/y" } },
      { from: "1", id: "s", type: "sticker", sticker: {} },
    ])
  );
  assert.deepEqual(found.map((m) => m.urls), [["https://a.com/x"], ["https://b.com/y"], []]);
});

test("WhatsApp: a failed link is reported and tried again on Meta's retry", async () => {
  const msgs = parseWhatsAppPayload(waPayload([{ from: "1", id: "retry-1", type: "text", text: { body: "https://a.com/z" } }]));
  let calls = 0;
  const flaky: any = async () => {
    calls++;
    if (calls === 1) throw new Error("Notion is down");
  };
  assert.equal((await handleIncomingWhatsAppMessages(msgs, flaky)).failedUrls, 1);
  assert.deepEqual(await handleIncomingWhatsAppMessages(msgs, flaky), { processedUrls: 1, skippedDuplicates: 0, failedUrls: 0 });
  assert.equal((await handleIncomingWhatsAppMessages(msgs, flaky)).skippedDuplicates, 1);
  assert.equal(calls, 2);
});

test("WhatsApp: private addresses are skipped, not retried", async () => {
  const msgs = parseWhatsAppPayload(waPayload([{ from: "1", id: "local-1", type: "text", text: { body: "http://localhost:3000/x" } }]));
  const never: any = async () => assert.fail("should not be processed");
  assert.deepEqual(await handleIncomingWhatsAppMessages(msgs, never), { processedUrls: 0, skippedDuplicates: 0, failedUrls: 0 });
});

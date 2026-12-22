import { Client } from "@notionhq/client";

let notionClientInstance: Client | null = null;

export function getNotionConfig() {
  const apiKey = process.env.NOTION_API_KEY?.trim();
  const databaseId = (
    process.env.NOTION_DATABASE_ID || "40acd9bd152b80aab001db7d373df810"
  ).trim();

  return {
    apiKey,
    databaseId,
    isConfigured: Boolean(apiKey && databaseId),
  };
}

export function getNotionClient(): Client {
  const { apiKey } = getNotionConfig();
  if (!apiKey) {
    throw new Error(
      "NOTION_API_KEY is not defined. Please add it to your .env.local file."
    );
  }

  if (!notionClientInstance) {
    notionClientInstance = new Client({
      auth: apiKey,
      timeoutMs: 15000,
    });
  }

  return notionClientInstance;
}

/** Replace the Notion client. Only for tests. */
export function setNotionClientForTests(client: unknown) {
  notionClientInstance = client as Client;
}

/**
 * Execute a Notion API operation with retry logic for 429 rate limits and transient network errors.
 */
export async function withNotionRetry<T>(
  fn: () => Promise<T>,
  retries = 3,
  initialDelayMs = 500,
  // Turn off for page creation: a request that failed with a 5xx may still have been saved.
  retryTransient = true
): Promise<T> {
  let attempt = 0;
  let delay = initialDelayMs;

  while (true) {
    try {
      return await fn();
    } catch (error: any) {
      attempt++;
      const isRateLimit =
        error?.status === 429 ||
        error?.code === "rate_limited" ||
        error?.message?.includes("rate limit");
      const isTransient =
        retryTransient &&
        error?.code === "notionhq_client_response_error" &&
        (error?.status >= 500 || error?.status === 502 || error?.status === 503);

      if ((isRateLimit || isTransient) && attempt <= retries) {
        const retryAfter = error?.headers?.get?.("retry-after");
        const waitTime = retryAfter ? parseInt(retryAfter, 10) * 1000 : delay;
        console.warn(
          `[Notion] Request retry ${attempt}/${retries} after ${waitTime}ms due to: ${error.message}`
        );
        await new Promise((resolve) => setTimeout(resolve, waitTime));
        delay *= 2;
        continue;
      }

      throw error;
    }
  }
}

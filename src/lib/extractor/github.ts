import { URL } from "url";

export interface ExtractedGitHubData {
  owner: string;
  repo: string;
  fullName: string;
  title: string;
  description: string;
  language: string;
  stars: number;
  forks: number;
  openIssues: number;
  topics: string[];
  readmeSnippet?: string;
  isRepo: boolean;
}

/**
 * Checks if a URL is a GitHub repository link and parses owner and repo name.
 */
export function parseGitHubRepoUrl(rawUrl: string): { owner: string; repo: string } | null {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.hostname.toLowerCase().includes("github.com")) {
      return null;
    }

    const segments = parsed.pathname.split("/").filter(Boolean);
    if (segments.length >= 2) {
      const [owner, repo] = segments;
      // Skip github system pages
      if (
        ["features", "topics", "collections", "trending", "explore", "settings", "orgs"].includes(
          owner.toLowerCase()
        )
      ) {
        return null;
      }
      return { owner, repo: repo.replace(/\.git$/, "") };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Fetches repository metadata and README using GitHub API.
 */
export async function extractGitHubRepo(rawUrl: string): Promise<ExtractedGitHubData | null> {
  const parsed = parseGitHubRepoUrl(rawUrl);
  if (!parsed) return null;

  const { owner, repo } = parsed;
  const token = process.env.GITHUB_TOKEN?.trim();

  const headers: Record<string, string> = {
    Accept: "application/vnd.github.v3+json",
    "User-Agent": "LinkMind-Agent/1.0",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const apiRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers,
      signal: AbortSignal.timeout(8000),
    });

    if (!apiRes.ok) {
      // Fallback: Return basic parsed info if rate limited or private
      return {
        owner,
        repo,
        fullName: `${owner}/${repo}`,
        title: `${owner}/${repo}`,
        description: `GitHub repository: ${owner}/${repo}`,
        language: "Unknown",
        stars: 0,
        forks: 0,
        openIssues: 0,
        topics: [],
        isRepo: true,
      };
    }

    const data: any = await apiRes.json();

    // Fetch README snippet
    let readmeSnippet = "";
    try {
      const readmeRes = await fetch(
        `https://raw.githubusercontent.com/${owner}/${repo}/HEAD/README.md`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (readmeRes.ok) {
        const rawReadme = await readmeRes.text();
        // Take the first 3000 chars of readme
        readmeSnippet = rawReadme.slice(0, 3000).replace(/<!--[\s\S]*?-->/g, "").trim();
      }
    } catch {
      // Ignore readme fetch error
    }

    return {
      owner,
      repo,
      fullName: data.full_name || `${owner}/${repo}`,
      title: data.name ? `${data.name} — ${data.owner?.login}` : `${owner}/${repo}`,
      description: data.description || "",
      language: data.language || "Unknown",
      stars: data.stargazers_count || 0,
      forks: data.forks_count || 0,
      openIssues: data.open_issues_count || 0,
      topics: data.topics || [],
      readmeSnippet,
      isRepo: true,
    };
  } catch (err: any) {
    console.warn(`[GitHub Extractor] Failed to fetch API for ${owner}/${repo}: ${err.message}`);
    return {
      owner,
      repo,
      fullName: `${owner}/${repo}`,
      title: `${owner}/${repo}`,
      description: `GitHub repository: ${owner}/${repo}`,
      language: "Unknown",
      stars: 0,
      forks: 0,
      openIssues: 0,
      topics: [],
      isRepo: true,
    };
  }
}

import { GitHubRelease, GitHubCommit, CompareResult } from '@/types';

const GITHUB_API_BASE = 'https://api.github.com';

function logDebug(stage: string, message: string, data?: unknown) {
  const timestamp = new Date().toISOString();
  console.log(`[GITHUB:${stage}] ${timestamp} - ${message}`, data ? JSON.stringify(data, null, 2) : '');
}

function getHeaders(): HeadersInit {
  const headers: HeadersInit = {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'Version-Upgrade-Guide-Generator',
  };

  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `token ${process.env.GITHUB_TOKEN}`;
  }

  return headers;
}

export async function getReleases(
  owner: string,
  repo: string
): Promise<GitHubRelease[]> {
  const url = `${GITHUB_API_BASE}/repos/${owner}/${repo}/releases`;
  const hasToken = !!process.env.GITHUB_TOKEN;
  logDebug('GET_RELEASES', `Fetching releases for ${owner}/${repo}`, { url, hasToken });
  
  try {
    const response = await fetch(url, {
      headers: getHeaders(),
    });

    logDebug('GET_RELEASES', `Response received`, { 
      status: response.status, 
      statusText: response.statusText,
      ok: response.ok 
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      logDebug('GET_RELEASES', 'Request failed', { 
        status: response.status,
        error: error 
      });
      throw new Error(
        `Failed to fetch releases: ${error.message || response.statusText}`
      );
    }

    const data = await response.json();
    logDebug('GET_RELEASES', `Successfully fetched ${data.length} releases`);
    return data;
  } catch (error) {
    logDebug('GET_RELEASES', 'Network or parsing error', { 
      errorMessage: error instanceof Error ? error.message : String(error),
      errorType: error instanceof Error ? error.constructor.name : typeof error
    });
    throw error;
  }
}

export async function compareVersions(
  owner: string,
  repo: string,
  from: string,
  to: string
): Promise<CompareResult> {
  // 用户输入可能带或不带 v 前缀，我们需要匹配实际 release 标签的格式
  // 如果第一次尝试失败，尝试另一种格式（加 v 或去 v）
  const tryCompare = async (fromTag: string, toTag: string): Promise<CompareResult | null> => {
    const url = `${GITHUB_API_BASE}/repos/${owner}/${repo}/compare/${fromTag}...${toTag}`;
    const response = await fetch(url, {
      headers: getHeaders(),
    });

    logDebug('COMPARE', `Trying with tags: ${fromTag}...${toTag}`, { 
      status: response.status, 
      ok: response.ok 
    });

    if (response.ok) {
      const data = await response.json();
      return data;
    }
    return null;
  };

  // 第一次尝试：使用用户输入的原样
  let data = await tryCompare(from, to);
  if (data) {
    logDebug('COMPARE', `Comparison succeeded with original tags`, { 
      totalCommits: data.commits?.length || 0,
      total_commits: data.total_commits
    });
    return data;
  }

  // 第二次尝试：两个版本都加上 v 前缀
  const fromWithV = from.startsWith('v') ? from : `v${from}`;
  const toWithV = to.startsWith('v') ? to : `v${to}`;
  data = await tryCompare(fromWithV, toWithV);
  if (data) {
    logDebug('COMPARE', `Comparison succeeded with v-prefix tags`, { 
      fromWithV,
      toWithV,
      totalCommits: data.commits?.length || 0,
      total_commits: data.total_commits
    });
    return data;
  }

  // 第三次尝试：两个版本都去掉 v 前缀
  const fromWithoutV = from.replace(/^v/, '');
  const toWithoutV = to.replace(/^v/, '');
  data = await tryCompare(fromWithoutV, toWithoutV);
  if (data) {
    logDebug('COMPARE', `Comparison succeeded without v-prefix tags`, { 
      fromWithoutV,
      toWithoutV,
      totalCommits: data.commits?.length || 0,
      total_commits: data.total_commits
    });
    return data;
  }

  // 所有尝试都失败了
  logDebug('COMPARE', 'All comparison attempts failed', { 
    original: { from, to },
      withV: { from: fromWithV, to: toWithV },
      withoutV: { from: fromWithoutV, to: toWithoutV }
  });
  throw new Error(
    `Failed to compare versions. Could not find tags '${from}...${to}' or '${fromWithV}...${toWithV}' or '${fromWithoutV}...${toWithoutV}' in the repository.`
  );
}

const IMPORTANT_KEYWORDS = [
  'breaking',
  'remove',
  'deprecate',
  'migrate',
  'refactor',
  'feat',
  'feature',
  'fix',
  'security',
  'performance',
];

export function extractImportantCommits(
  commits: GitHubCommit[]
): GitHubCommit[] {
  return commits.filter((commit) => {
    const message = commit.commit.message.toLowerCase();
    return IMPORTANT_KEYWORDS.some((keyword) => message.includes(keyword));
  });
}

export function filterReleasesBetweenVersions(
  releases: GitHubRelease[],
  fromVersion: string,
  toVersion: string
): GitHubRelease[] {
  // 标准化版本号（移除 v 前缀）
  const normalizeVersion = (v: string) => v.replace(/^v/, '');
  const from = normalizeVersion(fromVersion);
  const to = normalizeVersion(toVersion);
  
  return releases.filter((release) => {
    const tagName = normalizeVersion(release.tag_name);
    // 简单字符串比较，实际应该用 semver 库
    return tagName >= from && tagName <= to;
  });
}

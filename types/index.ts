export interface RepoInput {
  owner: string;
  repo: string;
  fromVersion: string;
  toVersion: string;
}

export interface GitHubRelease {
  id: number;
  tag_name: string;
  name: string;
  body: string;
  published_at: string;
  html_url: string;
}

export interface GitHubCommit {
  sha: string;
  commit: {
    message: string;
    author: {
      name: string;
      date: string;
    };
  };
  html_url: string;
}

export interface CompareResult {
  total_commits: number;
  commits: GitHubCommit[];
  files: {
    filename: string;
    status: string;
    additions: number;
    deletions: number;
  }[];
}

export interface AnalysisData {
  repo: string;
  fromVersion: string;
  toVersion: string;
  releases: GitHubRelease[];
  commits: GitHubCommit[];
  importantCommits: GitHubCommit[];
}

export interface UpgradeGuide {
  summary: string;
  breakingChanges: string;
  apiChanges: string;
  migrationSteps: string;
  importantNotes: string;
  aiPrompt: string;
}

export interface AnalysisResult {
  repo: string;
  fromVersion: string;
  toVersion: string;
  markdown: string;
  aiPrompt: string;
}

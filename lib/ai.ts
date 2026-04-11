import OpenAI from 'openai';
import { AnalysisData, UpgradeGuide } from '@/types';

function logDebug(stage: string, message: string, data?: unknown) {
  const timestamp = new Date().toISOString();
  console.log(`[OPENAI:${stage}] ${timestamp} - ${message}`, data ? JSON.stringify(data, null, 2) : '');
}

function getOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  const baseURL = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';

  logDebug('INIT', 'Creating OpenAI client', { 
    hasApiKey: !!apiKey, 
    baseURL,
    apiKeyLength: apiKey ? apiKey.length : 0
  });

  if (!apiKey) {
    logDebug('INIT', 'OPENAI_API_KEY is not set in environment variables');
    throw new Error('OPENAI_API_KEY is not set in environment variables');
  }

  return new OpenAI({
    apiKey,
    baseURL,
  });
}

function buildPrompt(data: AnalysisData): string {
  const { repo, fromVersion, toVersion, releases, importantCommits } = data;

  const releaseNotes = releases
    .map(
      (r) => `
## ${r.tag_name} (${r.name})
Published: ${r.published_at}
${r.body || 'No release notes'}
---
`
    )
    .join('\n');

  const commitMessages = importantCommits
    .map((c) => `- ${c.sha.substring(0, 7)}: ${c.commit.message.split('\n')[0]}`)
    .join('\n');

  return `Analyze the following GitHub releases and commits between two versions.

Repository: ${repo}
From Version: ${fromVersion}
To Version: ${toVersion}

## Release Notes

${releaseNotes || 'No releases found in this range'}

## Important Commits

${commitMessages || 'No important commits found'}

---

Your task is to produce an upgrade guide for developers.

Focus on:
* Breaking changes
* Removed APIs
* Configuration changes
* Required migration steps
* Important behavioral changes

Ignore trivial fixes.

Return the result in Markdown format with sections:

# Upgrade Summary

## Breaking Changes

## API Changes

## Migration Steps

## Important Notes

Also generate a section called:

## AI Upgrade Prompt

This section should contain a prompt developers can paste into an AI coding assistant to guide the upgrade.
`;
}

export async function generateUpgradeGuide(
  data: AnalysisData
): Promise<UpgradeGuide> {
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  logDebug('GENERATE', 'Starting upgrade guide generation', { 
    model,
    repo: data.repo,
    releasesCount: data.releases.length,
    commitsCount: data.commits.length,
    importantCommitsCount: data.importantCommits.length
  });

  try {
    const openai = getOpenAIClient();
    const prompt = buildPrompt(data);
    logDebug('GENERATE', 'Prompt built', { promptLength: prompt.length });

    logDebug('GENERATE', 'Sending request to OpenAI API', { 
      model,
      temperature: 0.3,
      max_tokens: 4000
    });

    const startTime = Date.now();
    const response = await openai.chat.completions.create({
      model,
      messages: [
        {
          role: 'system',
          content:
            'You are an expert software engineer specializing in analyzing code changes and creating clear, actionable upgrade guides for developers.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.3,
      max_tokens: 4000,
    });
    const duration = Date.now() - startTime;

    logDebug('GENERATE', 'OpenAI API response received', { 
      durationMs: duration,
      model: response.model,
      usage: response.usage,
      choicesCount: response.choices.length,
      finishReason: response.choices[0]?.finish_reason
    });

    const content = response.choices[0]?.message?.content || '';
    logDebug('GENERATE', 'Content extracted', { contentLength: content.length });

    if (!content) {
      logDebug('GENERATE', 'Warning: Empty content received from OpenAI');
    }

    // 解析生成的 Markdown 内容
    const result = parseUpgradeGuide(content);
    logDebug('GENERATE', 'Upgrade guide parsed successfully', {
      summaryLength: result.summary.length,
      breakingChangesLength: result.breakingChanges.length,
      apiChangesLength: result.apiChanges.length,
      migrationStepsLength: result.migrationSteps.length,
      importantNotesLength: result.importantNotes.length,
      aiPromptLength: result.aiPrompt.length
    });

    return result;
  } catch (error) {
    logDebug('GENERATE', 'OpenAI API request failed', { 
      errorMessage: error instanceof Error ? error.message : String(error),
      errorType: error instanceof Error ? error.constructor.name : typeof error,
      stack: error instanceof Error ? error.stack : undefined
    });
    throw error;
  }
}

function parseUpgradeGuide(content: string): UpgradeGuide {
  // 提取各个部分
  const extractSection = (pattern: RegExp): string => {
    const match = content.match(pattern);
    return match ? match[1].trim() : '';
  };

  const summary =
    extractSection(/# Upgrade Summary\s*\n?([\s\S]*?)(?=\n## |$)/i) ||
    content.slice(0, 500);

  const breakingChanges = extractSection(
    /## Breaking Changes\s*\n?([\s\S]*?)(?=\n## |$)/i
  );

  const apiChanges = extractSection(
    /## API Changes\s*\n?([\s\S]*?)(?=\n## |$)/i
  );

  const migrationSteps = extractSection(
    /## Migration Steps\s*\n?([\s\S]*?)(?=\n## |$)/i
  );

  const importantNotes = extractSection(
    /## Important Notes\s*\n?([\s\S]*?)(?=\n## |$)/i
  );

  const aiPrompt = extractSection(
    /## AI Upgrade Prompt\s*\n?([\s\S]*?)$/i
  );

  return {
    summary,
    breakingChanges,
    apiChanges,
    migrationSteps,
    importantNotes,
    aiPrompt,
  };
}

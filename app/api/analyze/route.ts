import { NextRequest, NextResponse } from 'next/server';
import { analyzeRepository } from '@/lib/analyze';
import { RepoInput } from '@/types';
import { rateLimiter, getClientIp } from '@/lib/rate-limit';

// 调试日志工具
function logDebug(stage: string, message: string, data?: unknown) {
  const timestamp = new Date().toISOString();
  console.log(`[API:${stage}] ${timestamp} - ${message}`, data ? JSON.stringify(data, null, 2) : '');
}

export async function POST(request: NextRequest) {
  const requestId = Math.random().toString(36).substring(7);
  logDebug('START', `Request ${requestId} started`);
  
  try {
    const clientIp = getClientIp(request);
    const rateLimitResult = rateLimiter.check(clientIp);

    if (!rateLimitResult.allowed) {
      const resetTime = new Date(rateLimitResult.resetTime);
      logDebug('RATE_LIMIT', `Rate limit exceeded for IP ${clientIp}`, { requestId, resetTime });
      return NextResponse.json(
        { 
          error: 'Rate limit exceeded. Please try again later.',
          resetAt: resetTime.toISOString(),
          retryAfter: Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000 / 60)
        },
        { 
          status: 429,
          headers: {
            'Retry-After': String(Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000)),
          },
        }
      );
    }

    logDebug('RATE_LIMIT', `IP ${clientIp} allowed, remaining: ${rateLimitResult.remaining}`, { requestId });

    logDebug('PARSE', 'Parsing request body');
    const body = await request.json();
    logDebug('PARSE', 'Request body parsed', { owner: body.owner, repo: body.repo, fromVersion: body.fromVersion, toVersion: body.toVersion });
    
    const { owner, repo, fromVersion, toVersion } = body;

    // Validate input
    logDebug('VALIDATE', 'Validating input fields');
    if (!owner || !repo || !fromVersion || !toVersion) {
      logDebug('VALIDATE', 'Validation failed: missing fields', { owner: !!owner, repo: !!repo, fromVersion: !!fromVersion, toVersion: !!toVersion });
      return NextResponse.json(
        { error: 'Missing required fields: owner, repo, fromVersion, toVersion' },
        { status: 400 }
      );
    }

    // Validate version format (basic check)
    const versionRegex = /^v?\d+\.\d+\.\d+/;
    if (!versionRegex.test(fromVersion) || !versionRegex.test(toVersion)) {
      logDebug('VALIDATE', 'Validation failed: invalid version format', { fromVersion, toVersion });
      return NextResponse.json(
        { error: 'Invalid version format. Expected format: x.y.z or vx.y.z (e.g., 1.0.0 or v1.0.0)' },
        { status: 400 }
      );
    }
    logDebug('VALIDATE', 'Validation passed');

    const input: RepoInput = {
      owner: owner.trim(),
      repo: repo.trim(),
      fromVersion: fromVersion.trim(),
      toVersion: toVersion.trim(),
    };

    logDebug('ANALYZE', 'Starting repository analysis', { requestId, input });

    // Perform analysis
    const result = await analyzeRepository(input);

    logDebug('COMPLETE', 'Analysis completed successfully', { requestId, markdownLength: result.markdown.length });

    return NextResponse.json(result);
  } catch (error) {
    logDebug('ERROR', `Analysis failed for request ${requestId}`, { 
      errorType: error instanceof Error ? error.constructor.name : typeof error,
      errorMessage: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    });

    // Handle specific error types
    if (error instanceof Error) {
      // GitHub API errors
      if (error.message.includes('Not Found')) {
        logDebug('ERROR', 'GitHub API returned Not Found', { requestId });
        return NextResponse.json(
          { error: 'Repository not found. Please check the owner and repo names.' },
          { status: 404 }
        );
      }

      if (error.message.includes('rate limit')) {
        logDebug('ERROR', 'GitHub API rate limit exceeded', { requestId });
        return NextResponse.json(
          { error: 'GitHub API rate limit exceeded. Please try again later or add a GITHUB_TOKEN.' },
          { status: 429 }
        );
      }

      if (error.message.includes('OPENAI_API_KEY')) {
        logDebug('ERROR', 'OpenAI API key not configured', { requestId });
        return NextResponse.json(
          { error: 'OpenAI API key is not configured. Please check your environment variables.' },
          { status: 500 }
        );
      }

      // Generic error with message
      logDebug('ERROR', 'Generic error occurred', { requestId, message: error.message });
      return NextResponse.json(
        { error: `Analysis failed: ${error.message}` },
        { status: 500 }
      );
    }

    // Unknown error
    logDebug('ERROR', 'Unknown error type', { requestId, error: String(error) });
    return NextResponse.json(
      { error: 'An unexpected error occurred during analysis' },
      { status: 500 }
    );
  }
}

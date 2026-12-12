import Link from 'next/link';

import { prisma } from '@/lib/prisma';
import type { ChallengeListItem } from '@/lib/challenge-filters';

import { ChallengeBrowser } from '@/components/challenges/ChallengeFilters';

export const dynamic = 'force-dynamic';

/**
 * Challenges listing (SPE-131). Server component fetches the catalog plus
 * real per-challenge stats (attempt count, fastest verified completion,
 * best verified score) computed from the runs table; the client component
 * handles filtering. Only backend-backed metrics are rendered — nothing is
 * invented.
 */
export default async function ChallengesPage() {
  const [challenges, runs] = await Promise.all([
    prisma.challenge.findMany({
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        difficulty: true,
        language: true,
        category: true,
        aiAllowed: true,
        estimatedMinutes: true,
        timeLimitMinutes: true,
      },
    }),
    prisma.run.findMany({
      select: { challengeId: true, status: true, elapsedMs: true, score: true },
    }),
  ]);

  const attemptCounts = new Map<string, number>();
  const fastestVerified = new Map<string, number>();
  const bestScores = new Map<string, number>();
  for (const run of runs) {
    attemptCounts.set(run.challengeId, (attemptCounts.get(run.challengeId) ?? 0) + 1);
    if (run.status === 'verified' && run.elapsedMs !== null) {
      const current = fastestVerified.get(run.challengeId);
      if (current === undefined || run.elapsedMs < current) {
        fastestVerified.set(run.challengeId, run.elapsedMs);
      }
    }
    if (run.status === 'verified' && run.score !== null) {
      const current = bestScores.get(run.challengeId);
      if (current === undefined || run.score > current) {
        bestScores.set(run.challengeId, run.score);
      }
    }
  }

  const items: ChallengeListItem[] = challenges.map((challenge) => ({
    id: challenge.id,
    slug: challenge.slug,
    title: challenge.title,
    description: challenge.description,
    difficulty: challenge.difficulty,
    language: challenge.language,
    category: challenge.category,
    aiAllowed: challenge.aiAllowed,
    estimatedMinutes: challenge.estimatedMinutes,
    timeLimitMinutes: challenge.timeLimitMinutes ?? null,
    attemptCount: attemptCounts.get(challenge.id) ?? 0,
    fastestVerifiedMs: fastestVerified.get(challenge.id) ?? null,
    bestScore: bestScores.get(challenge.id) ?? null,
  }));

  const totalAttempts = runs.length;
  const verifiedRuns = runs.filter(r => r.status === 'verified').length;
  const categories = new Set(challenges.map(c => c.category)).size;

  return (
    <div className='min-h-screen bg-background py-12'>
      <div className='mx-auto max-w-7xl px-4 sm:px-6 lg:px-8'>
        {/* Hero Section */}
        <div className='mb-12 text-center animate-fade-in'>
          <div className='inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 dark:bg-primary/20 border border-primary/20 dark:border-primary/30 mb-6'>
            <span className='w-2 h-2 rounded-full bg-primary animate-pulse' />
            <span className='text-sm font-medium text-primary dark:text-primary'>
              {challenges.length} challenges available
            </span>
          </div>
          <h1 className='mb-4 text-4xl sm:text-5xl font-bold text-foreground tracking-tight'>
            Coderunner Challenges
          </h1>
          <p className='mb-8 text-lg text-muted-foreground max-w-2xl mx-auto text-balance'>
            Build apps with AI and race against the clock on verified leaderboards.
            Use ChatGPT, Claude, Cursor, Copilot — or nothing. Your result is what matters.
          </p>
          
          {/* Stats Bar */}
          <div className='flex flex-wrap items-center justify-center gap-6 md:gap-10'>
            <div className='text-center'>
              <div className='text-2xl sm:text-3xl font-bold text-foreground'>{challenges.length}</div>
              <div className='text-sm text-muted-foreground'>Challenges</div>
            </div>
            <div className='w-px h-8 bg-border dark:bg-border mx-2 md:mx-0' />
            <div className='text-center'>
              <div className='text-2xl sm:text-3xl font-bold text-foreground'>{totalAttempts.toLocaleString()}</div>
              <div className='text-sm text-muted-foreground'>Total Attempts</div>
            </div>
            <div className='w-px h-8 bg-border dark:bg-border mx-2 md:mx-0' />
            <div className='text-center'>
              <div className='text-2xl sm:text-3xl font-bold text-foreground'>{verifiedRuns.toLocaleString()}</div>
              <div className='text-sm text-muted-foreground'>Verified Runs</div>
            </div>
            <div className='w-px h-8 bg-border dark:bg-border mx-2 md:mx-0' />
            <div className='text-center'>
              <div className='text-2xl sm:text-3xl font-bold text-foreground'>{categories}</div>
              <div className='text-sm text-muted-foreground'>Categories</div>
            </div>
          </div>
        </div>

        {/* Challenges Browser */}
        <div className='animate-slide-up'>
          <ChallengeBrowser challenges={items} />
        </div>

        {/* CTA */}
        <div className='mt-16 text-center animate-fade-in'>
          <p className='text-muted-foreground'>
            Missing a category or found a bug?{' '}
            <Link
              href='/feedback'
              className='text-primary hover:text-primary/80 font-medium transition-colors'
            >
              Tell us
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

import Link from 'next/link';

import { prisma } from '@/lib/prisma';
import { ChallengeCard } from '@/components/challenges/ChallengeCard';
import { EmptyState } from '@/components/challenges/EmptyState';
import { sortChallenges, type ChallengeListItem } from '@/lib/challenge-filters';

export const dynamic = 'force-dynamic';

export default async function Home() {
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
      orderBy: { createdAt: 'asc' },
    }),
    prisma.run.findMany({
      select: { challengeId: true, status: true, elapsedMs: true, score: true },
    }),
  ]);

  const attemptCounts = new Map<string, number>();
  const fastestVerified = new Map<string, number>();
  const bestScores = new Map<string, number>();
  for (const run of runs) {
    attemptCounts.set(
      run.challengeId,
      (attemptCounts.get(run.challengeId) ?? 0) + 1
    );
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

  return (
    <div className='min-h-screen bg-zinc-50 dark:bg-black'>
      <div className='px-4 py-12 sm:px-6 lg:px-8'>
        <h1 className='mb-6 text-3xl font-bold text-center text-gray-900 dark:text-gray-100'>
          Coderunner
        </h1>
        <p className='mb-3 text-center text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto'>
          Build apps with AI and race against the clock on verified leaderboards
        </p>
        {/* AI-native positioning, short variant (SPE-136, SPE-127 §5.1
            placement 1): quiet statement under the hero line, not a banner. */}
        <p className='mb-10 text-center text-sm font-medium text-gray-500 dark:text-gray-400'>
          Build with AI. Beat the clock.
        </p>

        <div className='mb-12'>
          <h2 className='mb-4 text-2xl font-semibold text-center text-gray-900 dark:text-gray-100'>
            Available Challenges
          </h2>
          {items.length > 0 ? (
            <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
              {sortChallenges(items).map((challenge) => (
                <ChallengeCard key={challenge.id} challenge={challenge} />
              ))}
            </div>
          ) : (
            <EmptyState variant='no-catalog' />
          )}
        </div>

        <div className='flex justify-center space-x-4'>
          <Link
            href='/leaderboard'
            className='flex h-12 w-full items-center justify-center gap-2 rounded-full border border-solid border-indigo-600 px-5 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 focus:outline-none focus:ring-2 focus:ring-offset-2 md:w-[200px]'
          >
            View Leaderboard
          </Link>
          <Link
            href='/feedback'
            className='flex h-12 w-full items-center justify-center gap-2 rounded-full border border-solid border-gray-400 px-5 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-offset-2 md:w-[200px]'
          >
            Give Feedback
          </Link>
        </div>
      </div>
    </div>
  );
}

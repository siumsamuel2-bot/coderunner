import { notFound } from 'next/navigation';
import Link from 'next/link';

import { prisma } from '@/lib/prisma';
import { ShareButton } from './ShareButton';

export const dynamic = 'force-dynamic';

type TestOutput = Record<string, { passed?: number; failed?: number } | string>;

function parseTestOutput(testOutput: string | null): TestOutput | null {
  if (!testOutput) return null;
  try {
    const parsed = JSON.parse(testOutput);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as TestOutput;
    }
    return { raw: testOutput };
  } catch {
    return { raw: testOutput };
  }
}

function getRankBadge(rank: number | null) {
  if (!rank) return null;
  if (rank === 1) return { label: '🥇 1st', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' };
  if (rank === 2) return { label: '🥈 2nd', color: 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200' };
  if (rank === 3) return { label: '🥉 3rd', color: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300' };
  return { label: `#${rank}`, color: 'bg-muted text-muted-foreground' };
}

export default async function ResultPage({
  params,
}: {
  params: Promise<{ runId: string }>;
}) {
  const { runId } = await params;

  const run = await prisma.run.findUnique({
    where: { id: runId },
    include: {
      user: { select: { id: true, name: true, image: true } },
      challenge: true,
      verification: true,
      verificationJobs: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
  });

  if (!run) {
    notFound();
  }

  const verification = run.verification;
  const job = run.verificationJobs[0];
  const testOutput = parseTestOutput(verification?.testOutput ?? null);

  const isVerified = run.status === 'verified';
  const isFailed = run.status === 'failed';
  const isVerifying = run.status === 'verifying' || run.status === 'submitted';

  // Rank: count of verified runs on same challenge with lower elapsedMs
  let rank: number | null = null;
  if (isVerified && run.elapsedMs !== null && run.challengeId) {
    const lower = await prisma.run.count({
      where: {
        challengeId: run.challengeId,
        status: 'verified',
        elapsedMs: { not: null, lt: run.elapsedMs },
      },
    });
    rank = lower + 1;
  }

  const attemptsRemaining =
    job && job.maxAttempts != null
      ? Math.max(0, job.maxAttempts - job.attempts)
      : null;

  const rankBadge = getRankBadge(rank);

  return (
    <div className='min-h-screen bg-background py-12'>
      <div className='max-w-2xl mx-auto px-4 sm:px-6 lg:px-8'>
        <Link
          href='/challenges'
          className='inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 focus-ring rounded-lg px-3 py-2'
        >
          <svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
            <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M10 19l-7-7m0 0l7-7m-7 7h18' />
          </svg>
          <span>Back to challenges</span>
        </Link>

        {/* Loading state */}
        {isVerifying && (
          <div className='bg-card border border-border rounded-xl p-8 text-center animate-fade-in'>
            <div className='inline-flex items-center gap-3 mb-4'>
              <div className='relative'>
                <div className='h-8 w-8 rounded-full border-4 border-primary/20' />
                <div className='absolute inset-0 h-8 w-8 rounded-full border-4 border-primary border-t-transparent animate-spin' />
              </div>
              <span className='text-primary dark:text-primary font-medium text-sm'>Verification in progress…</span>
            </div>
            <p className='text-muted-foreground text-sm'>
              Your run is being verified. This page will update once verification completes.
            </p>
          </div>
        )}

        {/* Failed / error state */}
        {isFailed && (
          <div className='bg-card border border-border rounded-xl p-6 sm:p-8 animate-slide-up'>
            <div className='mb-4 inline-flex items-center gap-2 rounded-full bg-destructive/10 text-destructive dark:bg-destructive/20 px-3 py-1 text-xs font-medium'>
              <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M6 18L18 6M6 6l12 12' />
              </svg>
              <span>Verification Failed</span>
            </div>
            <h1 className='mb-2 text-2xl sm:text-3xl font-bold text-foreground'>
              Verification failed
            </h1>
            {testOutput && !('raw' in testOutput) ? null : (
              <p className='mb-6 text-muted-foreground text-sm'>
                {verification?.testOutput || 'No reason provided.'}
              </p>
            )}
            <div className='flex flex-wrap gap-3'>
              {run.challengeId && (
                <Link
                  href={`/challenges/${run.challenge.slug}`}
                  className='px-4 py-2 text-sm font-medium text-primary-foreground bg-primary rounded-lg hover:bg-primary/90 transition-colors focus-ring'
                >
                  <svg className='w-4 h-4 mr-2' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                    <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15' />
                  </svg>
                  Retry challenge
                </Link>
              )}
              <Link
                href='/leaderboard'
                className='px-4 py-2 text-sm font-medium text-foreground bg-muted hover:bg-muted/80 rounded-lg transition-colors focus-ring'
              >
                View leaderboard
              </Link>
            </div>
          </div>
        )}

        {/* Verified / success state */}
        {isVerified && (
          <div className='bg-card border border-border rounded-xl p-6 sm:p-8 animate-slide-up'>
            {/* Success Header */}
            <div className='text-center mb-8'>
              <div className='inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/20 mb-4'>
                <svg className='w-8 h-8 text-green-600 dark:text-green-400' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                  <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' />
                </svg>
              </div>
              <div className='inline-flex items-center gap-2 rounded-full bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400 px-4 py-1.5 text-sm font-medium mb-4'>
                <span className='w-2 h-2 rounded-full bg-green-500 animate-pulse' />
                Verified
              </div>
              <h1 className='mb-2 text-2xl sm:text-3xl font-bold text-foreground'>
                Great work — your solution is verified
              </h1>
              <p className='text-muted-foreground'>
                Your submission passed all verification checks and has been added to the leaderboard.
              </p>
            </div>

            {/* Rank Badge */}
            {rankBadge && (
              <div className='text-center mb-8'>
                <span className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold ${rankBadge.color}`}>
                  {rankBadge.label}
                </span>
              </div>
            )}

            {/* Stats Grid */}
            <div className='grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8'>
              <div className='bg-muted/50 dark:bg-muted/50 p-4 rounded-lg border border-border/50'>
                <p className='text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1'>Time</p>
                <p className='text-lg font-semibold text-foreground font-mono'>
                  {run.elapsedMs !== null ? `${(run.elapsedMs / 1000).toFixed(2)}s` : 'N/A'}
                </p>
              </div>
              <div className='bg-muted/50 dark:bg-muted/50 p-4 rounded-lg border border-border/50'>
                <p className='text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1'>Score</p>
                <p className='text-lg font-semibold text-foreground font-mono'>
                  {run.score !== null ? run.score : 'N/A'}
                </p>
              </div>
              <div className='bg-muted/50 dark:bg-muted/50 p-4 rounded-lg border border-border/50'>
                <p className='text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1'>Rank</p>
                <p className='text-lg font-semibold text-foreground font-mono'>
                  {rank !== null ? `#${rank}` : 'N/A'}
                </p>
              </div>
            </div>

            {/* Tests */}
            {testOutput && (
              <section className='mb-8 border border-border rounded-lg p-5 bg-muted/30 dark:bg-muted/30'>
                <h2 className='mb-4 text-sm font-semibold text-foreground flex items-center gap-2'>
                  <svg className='w-4 h-4 text-primary dark:text-primary' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                    <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' />
                  </svg>
                  Test results
                </h2>
                <div className='space-y-3'>
                  {Object.entries(testOutput).map(([key, value]) => {
                    if (key === 'raw') {
                      return (
                        <div key={key} className='text-sm text-muted-foreground whitespace-pre-wrap break-all bg-background p-3 rounded border border-border'>
                          {String(value)}
                        </div>
                      );
                    }
                    const cat = value as { passed?: number; failed?: number };
                    const passed = cat.passed ?? 0;
                    const failed = cat.failed ?? 0;
                    const total = passed + failed;
                    const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
                    return (
                      <div key={key} className='flex items-center justify-between text-sm p-3 bg-background rounded border border-border'>
                        <div className='flex items-center gap-3'>
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${failed > 0 ? 'bg-red-100 dark:bg-red-900/20' : 'bg-green-100 dark:bg-green-900/20'}`}>
                            <svg className={`w-5 h-5 ${failed > 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`} fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                              <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={failed > 0 ? '3' : '2'} d={failed > 0 ? 'M6 18L18 6M6 6l12 12' : 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z'} />
                            </svg>
                          </div>
                          <div>
                            <span className='text-foreground capitalize font-medium'>{key.replace(/[A-Z]/g, (m) => ` ${m}`).trim()}</span>
                            <div className='text-xs text-muted-foreground'>{passed}/{total} passed ({passRate}%)</div>
                          </div>
                        </div>
                        <div className={`flex items-center gap-1.5 font-medium ${failed > 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                          {passed}/{total} passed
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Action Buttons */}
            <div className='flex flex-wrap gap-3'>
              {run.challengeId && (
                <Link
                  href={`/challenges/${run.challenge.slug}`}
                  className='px-4 py-2 text-sm font-medium text-primary-foreground bg-primary rounded-lg hover:bg-primary/90 transition-colors focus-ring'
                >
                  <svg className='w-4 h-4 mr-2' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                    <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M12 6v6m0 0v6m0-6h6m-6 0H6' />
                  </svg>
                  Try another challenge
                </Link>
              )}
              {attemptsRemaining != null && attemptsRemaining > 0 && run.challengeId && (
                <Link
                  href={`/challenges/${run.challenge.slug}`}
                  className='px-4 py-2 text-sm font-medium text-primary bg-primary/10 dark:bg-primary/20 rounded-lg hover:bg-primary/20 dark:hover:bg-primary/30 transition-colors focus-ring'
                >
                  <svg className='w-4 h-4 mr-2' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                    <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15' />
                  </svg>
                  Retry challenge ({attemptsRemaining} left)
                </Link>
              )}
              <Link
                href='/leaderboard'
                className='px-4 py-2 text-sm font-medium text-foreground bg-muted hover:bg-muted/80 rounded-lg transition-colors focus-ring'
              >
                <svg className='w-4 h-4 mr-2' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                  <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' />
                </svg>
                View leaderboard
              </Link>
              <ShareButton runId={run.id} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

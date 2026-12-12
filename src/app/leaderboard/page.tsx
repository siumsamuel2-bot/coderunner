import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';

import { prisma } from '@/lib/prisma';
import { serverTrpc } from '@/utils/trpc';
import { auth } from '@/auth';
import { formatDuration } from '@/lib/format';
import {
  computeChallengeRanks,
  dedupeBestPerUser,
  groupByChallenge,
  type LeaderboardRun,
} from '@/lib/leaderboard';

import {
  VerificationNotice,
  VerificationTrustLine,
} from '@/components/challenges/VerificationNotice';
import { LeaderboardNav } from '@/components/challenges/LeaderboardNav';
import { EmptyState } from '@/components/challenges/EmptyState';
import { DifficultyBadge } from '@/components/challenges/DifficultyBadge';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Leaderboard',
  description:
    'Global speedrun leaderboard - fastest verified AI app-building times across all challenges.',
};

const RANK_BADGE_CLASSES: Record<number, string> = {
  1: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  2: 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200',
  3: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
};

function RankCell({ rank }: { rank: number }) {
  if (rank <= 3) {
    return (
      <span
        aria-label={`Rank ${rank}`}
        className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${RANK_BADGE_CLASSES[rank]}`}
      >
        {rank}
      </span>
    );
  }
  return <span className='text-sm font-medium text-muted-foreground'>#{rank}</span>;
}

function RecordBadge() {
  return (
    <span
      role='img'
      aria-label='World record: fastest verified time'
      title='World record — fastest verified time for this challenge'
      className='inline-flex items-center rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm animate-pulse-ring'
    >
      WR
    </span>
  );
}

function ScoreCell({ score }: { score: number | null }) {
  if (score === null) return <span className='text-muted-foreground'>—</span>;
  return (
    <span className='text-sm font-medium text-foreground font-mono' style={{ fontVariantNumeric: 'tabular-nums' }}>
      {score}
    </span>
  );
}

function SubmittedCell({ endedAt }: { endedAt: Date | null }) {
  if (!endedAt) return <span className='text-muted-foreground'>—</span>;
  const date = new Date(endedAt);
  const label = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date);
  return (
    <span title={date.toISOString()} className='text-sm text-muted-foreground'>
      {label}
    </span>
  );
}

function createLeaderboardUrl(period: string): string {
  return `/leaderboard?period=${period}`;
}

/**
 * Leaderboard (SPE-135, from the SPE-127 spec §2). One rank per player
 * (best-per-user dedup, dep D2), per-challenge anchored sections, top-3
 * medal badges, a world-record (WR) badge on each section's fastest verified
 * run, current-user highlight, YourRankStrip. Only real backend metrics: no
 * score column (scoring v1, dep D3, not implemented — the column is absent,
 * not dashed).
 */
export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams?: Promise<{ period?: string }>;
}) {
  const { period } = await searchParams ?? {};
  const [session, verifiedRuns] = await Promise.all([
    auth(),
    serverTrpc.runs.getLeaderboard({
      challengeId: undefined,
      period: (period ?? 'all-time') as
        | 'all-time'
        | '24h'
        | '7d'
        | '30d',
    }),
  ]);

  const currentUserId = session?.user?.id ?? null;

  const sections = groupByChallenge(
    dedupeBestPerUser(verifiedRuns as LeaderboardRun[])
  );

  // YourRankStrip (§2.4): the viewer's best result across challenges.
  // Fastest verified run per challenge, ranked by count of faster verified
  // runs (same method as the results page); the strip shows the single
  // best (lowest rank, ties by time).
  let bestResult: {
    challengeSlug: string;
    challengeTitle: string;
    elapsedMs: number;
    rank: number;
  } | null = null;
  const userBestMsPerChallenge = new Map<string, number>();
  if (currentUserId) {
    const myVerifiedRuns = await prisma.run.findMany({
      where: {
        userId: currentUserId,
        status: 'verified',
        elapsedMs: { not: null },
      },
      select: {
        challengeId: true,
        elapsedMs: true,
        challenge: { select: { slug: true, title: true } },
      },
    });
    for (const r of myVerifiedRuns) {
      const elapsedMs = r.elapsedMs as number;
      const current = userBestMsPerChallenge.get(r.challengeId);
      if (!current || elapsedMs < current) {
        userBestMsPerChallenge.set(r.challengeId, elapsedMs);
      }
    }
    const bestPerChallenge = new Map<
      string,
      { elapsedMs: number; slug: string; title: string }
    >();
    for (const r of myVerifiedRuns) {
      const elapsedMs = r.elapsedMs as number;
      const current = bestPerChallenge.get(r.challengeId);
      if (!current || elapsedMs < current.elapsedMs) {
        bestPerChallenge.set(r.challengeId, {
          elapsedMs,
          slug: r.challenge.slug,
          title: r.challenge.title,
        });
      }
    }
    // Single aggregated query instead of N+1 per-challenge count queries:
    // fetch every verified run for the user's attempted challenges, then
    // compute ranks in JS via computeChallengeRanks (O(1) DB queries).
    const challengeIds = [...bestPerChallenge.keys()];
    let allVerifiedForRanking: Array<{
      challengeId: string;
      elapsedMs: number;
    }> = [];
    if (challengeIds.length > 0) {
      const rows = await prisma.run.findMany({
        where: {
          challengeId: { in: challengeIds },
          status: 'verified',
          elapsedMs: { not: null },
        },
        select: {
          challengeId: true,
          elapsedMs: true,
        },
      });
      // where clause guarantees elapsedMs is not null
      allVerifiedForRanking = rows.map((r) => ({
        challengeId: r.challengeId,
        elapsedMs: r.elapsedMs!,
      }));
    }

    const ranks = computeChallengeRanks(
      bestPerChallenge,
      allVerifiedForRanking
    );

    for (const [challengeId, info] of bestPerChallenge) {
      const rank = ranks.get(challengeId) ?? 1;
      if (
        bestResult === null ||
        rank < bestResult.rank ||
        (rank === bestResult.rank && info.elapsedMs < bestResult.elapsedMs)
      ) {
        bestResult = {
          challengeSlug: info.slug,
          challengeTitle: info.title,
          elapsedMs: info.elapsedMs,
          rank,
        };
      }
    }
  }

  return (
    <div className='min-h-screen bg-background py-12'>
      <div className='mx-auto max-w-7xl px-4 sm:px-6 lg:px-8'>
        {/* Hero Section */}
        <div className='mb-10 text-center animate-fade-in'>
          <div className='inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 dark:bg-primary/20 border border-primary/20 dark:border-primary/30 mb-6'>
            <svg className='w-4 h-4 text-primary dark:text-primary' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
              <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' />
            </svg>
            <span className='text-sm font-medium text-primary dark:text-primary'>
              Verified times only · One rank per player
            </span>
          </div>
          <h1 className='mb-4 text-4xl sm:text-5xl font-bold text-foreground tracking-tight'>
            Coderunner Leaderboard
          </h1>
          <p className='mb-8 text-lg text-muted-foreground max-w-2xl mx-auto text-balance'>
            Fastest verified times for each challenge — one rank per player.
          </p>
          
           <VerificationTrustLine href='#how-verification-works' />
        </div>

        {/* Period Tabs */}
        <div className='mb-8 flex justify-center gap-2 animate-slide-up'>
          {['all-time', '24h', '7d', '30d'].map((p) => (
            <Link
              key={p}
              href={createLeaderboardUrl(p)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                (period ?? 'all-time') === p
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-card text-foreground border border-border hover:bg-accent dark:hover:bg-accent'
              }`}
            >
              {p === 'all-time' ? 'All time' : p === '24h' ? 'Past 24h' : p === '7d' ? 'Past 7 days' : 'Past 30 days'}
            </Link>
          ))}
        </div>

        {/* User's Best Result Strip */}
        {bestResult && (
          <div className='mx-auto mb-10 max-w-xl animate-slide-up'>
            <div className='rounded-xl border border-primary/20 dark:border-primary/30 bg-primary/5 dark:bg-primary/10 p-4 sm:p-6 text-center'>
              <p className='text-sm text-muted-foreground mb-2'>Your best result</p>
              <div className='flex items-center justify-center gap-4 flex-wrap'>
                <div className='text-center'>
                  <div className='text-3xl font-bold text-primary dark:text-primary'>#{bestResult.rank}</div>
                  <div className='text-xs text-muted-foreground uppercase tracking-wide'>Rank</div>
                </div>
                <div className='w-px h-8 bg-border dark:bg-border' />
                <div className='text-center'>
                  <div className='text-3xl font-bold text-foreground font-mono'>{formatDuration(bestResult.elapsedMs)}</div>
                  <div className='text-xs text-muted-foreground uppercase tracking-wide'>Time</div>
                </div>
                <div className='w-px h-8 bg-border dark:bg-border' />
                <div className='text-center'>
                  <div className='text-base font-medium text-foreground'>{bestResult.challengeTitle}</div>
                  <div className='text-xs text-muted-foreground uppercase tracking-wide'>Challenge</div>
                </div>
              </div>
              <Link
                href={`/challenges/${bestResult.challengeSlug}`}
                className='mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary hover:text-primary/80 dark:text-primary dark:hover:text-primary/80 transition-colors'
              >
                View challenge →
              </Link>
            </div>
          </div>
        )}

        {sections.length === 0 ? (
          <EmptyState variant='no-verified-runs' />
        ) : (
          <>
            <LeaderboardNav
              sections={sections.map(({ slug, challenge }) => ({
                slug,
                title: challenge.title,
              }))}
            />

            {sections.map(({ slug, challenge, runs }, sectionIndex) => (
              <section key={slug} id={slug} className='mb-12 scroll-mt-6 animate-slide-up' style={{ animationDelay: `${sectionIndex * 50}ms` }}>
                <div className='mb-6 flex flex-wrap items-center justify-between gap-4'>
                  <div className='flex items-center gap-3'>
                    <div className='inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 dark:bg-primary/20'>
                      <svg className='w-5 h-5 text-primary dark:text-primary' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                        <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' />
                      </svg>
                    </div>
                    <div>
                      <h2 className='text-2xl font-semibold text-foreground'>{challenge.title} Leaderboard</h2>
                      <p className='text-sm text-muted-foreground'>{runs.length} verified {runs.length === 1 ? 'run' : 'runs'}</p>
                    </div>
                  </div>
                  <div className='flex items-center gap-2'>
                    <DifficultyBadge difficulty={challenge.difficulty} />
                    <Link
                      href={`/challenges/${slug}`}
                      className='text-sm font-medium text-primary hover:text-primary/80 dark:text-primary dark:hover:text-primary/80 transition-colors focus-ring px-3 py-1.5 rounded-lg'
                    >
                      View challenge →
                    </Link>
                  </div>
                </div>

                <div className='rounded-xl border border-border bg-card dark:bg-card overflow-hidden'>
                  <div className='overflow-x-auto'>
                    <table className='min-w-full divide-y divide-border'>
                      <thead className='bg-muted/50 dark:bg-muted/50'>
                        <tr>
                          <th scope='col' className='px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider'>
                            Rank
                          </th>
                          <th scope='col' className='px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider'>
                            Player
                          </th>
                          <th scope='col' aria-sort='ascending' className='px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider'>
                            Time
                          </th>
                          <th scope='col' className='px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider'>
                            Score
                          </th>
                          <th scope='col' className='px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider'>
                            Submitted
                          </th>
                        </tr>
                      </thead>
                      <tbody className='divide-y divide-border'>
                        {runs.map((run, idx) => {
                          const isMe = currentUserId === run.user.id;
                          const isWR = idx === 0;
                          const rowClass = [
                            'group transition-colors',
                            idx % 2 === 1 ? 'bg-muted/30 dark:bg-muted/30' : '',
                            isMe ? 'bg-primary/5 dark:bg-primary/10' : '',
                            isWR ? 'bg-amber-50/50 dark:bg-amber-900/10' : '',
                          ].filter(Boolean).join(' ');

                          return (
                            <tr key={run.id} className={rowClass}>
                              <td className='px-6 py-4 whitespace-nowrap'>
                                <div className='flex items-center gap-2'>
                                  <RankCell rank={idx + 1} />
                                  {isWR && <RecordBadge />}
                                </div>
                              </td>
                              <td className='px-6 py-4 whitespace-nowrap'>
                                <div className='flex items-center gap-3'>
                                  {run.user.image ? (
                                    <Image
                                      src={run.user.image}
                                      alt={`${run.user.name ?? 'user'}'s avatar`}
                                      width={32}
                                      height={32}
                                      className='h-8 w-8 rounded-full ring-2 ring-background dark:ring-background'
                                    />
                                  ) : (
                                    <div className='flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground'>
                                      {run.user.name?.[0]?.toUpperCase() ?? '?'}
                                    </div>
                                  )}
                                  <div>
                                    <span className={`text-sm font-medium ${isMe ? 'text-primary dark:text-primary' : 'text-foreground'}`}>
                                      {run.user.name || 'Anonymous'}
                                    </span>
                                    {isMe && (
                                      <span className='ml-1 inline-flex items-center rounded-full bg-primary/10 dark:bg-primary/20 px-2 py-0.5 text-[10px] font-semibold text-primary dark:text-primary uppercase tracking-tighter'>
                                        You
                                      </span>
                                    )}
                                  </div>
                                  <span
                                    role='img'
                                    aria-label='Verified run'
                                    title='Verified run'
                                    className='inline-flex text-green-600 dark:text-green-400'
                                  >
                                    <svg aria-hidden='true' className='h-4 w-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                                      <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' />
                                    </svg>
                                  </span>
                                </div>
                              </td>
                              <td title={run.elapsedMs !== null ? `${run.elapsedMs} ms` : undefined} className='px-6 py-4 whitespace-nowrap text-sm font-medium text-foreground font-mono' style={{ fontVariantNumeric: 'tabular-nums' }}>
                                {run.elapsedMs !== null ? formatDuration(run.elapsedMs) : '—'}
                                {isMe && userBestMsPerChallenge.get(run.challengeId) === run.elapsedMs && (
                                  <span className='ml-1 inline-flex items-center rounded-full bg-primary/10 dark:bg-primary/20 px-2 py-0.5 text-[10px] font-semibold text-primary dark:text-primary uppercase tracking-tighter'>
                                    PB
                                  </span>
                                )}
                              </td>
                              <td className='px-6 py-4 whitespace-nowrap'>
                                <ScoreCell score={run.score} />
                              </td>
                              <td className='px-6 py-4 whitespace-nowrap'>
                                <SubmittedCell endedAt={run.endedAt} />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            ))}
          </>
        )}

        {/* Full transparency notice (SPE-139): target of the trust line anchor; every row on these boards is verified by construction. */}
        <div className='mx-auto mt-12 max-w-3xl animate-fade-in'>
          <VerificationNotice id='how-verification-works' />
        </div>
      </div>
    </div>
  );
}

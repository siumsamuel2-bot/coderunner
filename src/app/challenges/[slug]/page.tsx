import Link from 'next/link';
import { notFound } from 'next/navigation';

import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import { capitalizeLabel } from '@/lib/format';
import type { CheckManifest } from '@/lib/check-manifest';
import { ACTIVE_RUN_STATUSES } from '@/lib/runs/lifecycle';

import { AiBadge } from '@/components/challenges/AiBadge';
import { CheckManifestList } from '@/components/challenges/CheckManifestList';
import { RunPanel, type ActiveRunInfo } from '@/components/challenges/RunPanel';
import { VerificationNotice } from '@/components/challenges/VerificationNotice';
import { Badge } from '@/components/ui/badge';

export const dynamic = 'force-dynamic';

/**
 * Challenge detail page (SPE-132). Header with real metadata + attempt
 * stats, "What you'll build", requirements checklist from the stored
 * acceptance criteria, evaluation section from the real check manifest
 * (dep D5) with the process-level notice as fallback, prominent Start
 * CTA anchoring to the run form. No invented content (SPE-114 §10).
 */
export default async function ChallengeDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const challenge = await prisma.challenge.findUnique({
    where: { slug },
  });

  if (!challenge) {
    notFound();
  }

  const session = await auth();

  const [attemptCount, myAttemptCount] = await Promise.all([
    prisma.run.count({ where: { challengeId: challenge.id } }),
    session?.user?.id
      ? prisma.run.count({
          where: { challengeId: challenge.id, userId: session.user.id },
        })
      : Promise.resolve(0),
  ]);

  // RunPanel initial state (SPE-127 §1.2): a returning user with an active
  // run lands straight in the active/resume view, never in the start form.
  const activeRunRow = session?.user?.id
    ? await prisma.run.findFirst({
        where: {
          userId: session.user.id,
          challengeId: challenge.id,
          status: { in: [...ACTIVE_RUN_STATUSES] },
        },
        orderBy: { createdAt: 'desc' },
      })
    : null;
  const activeRun: ActiveRunInfo | null = activeRunRow
    ? {
        runId: activeRunRow.id,
        status: activeRunRow.status,
        startedAt: activeRunRow.startedAt.toISOString(),
        attempt: activeRunRow.attempt,
      }
    : null;

  // Requirements checklist: split the stored acceptance criteria into
  // sentence-level items. Static prose, real data, no pass/fail implied.
  const requirements = challenge.acceptanceCriteria
    .split(/(?<=[.;])\s+(?=[A-Z(])/)
    .map((s) => s.trim())
    .filter(Boolean);

  const manifest =
    (challenge.testSpec as { checkManifest?: CheckManifest } | null)
      ?.checkManifest ?? null;

  function getDifficultyIcon(difficulty: string) {
    switch (difficulty.toLowerCase()) {
      case 'easy':
        return (
          <svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
            <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' />
          </svg>
        );
      case 'medium':
        return (
          <svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
            <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z' />
          </svg>
        );
      case 'hard':
        return (
          <svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
            <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z' />
          </svg>
        );
      default:
        return (
          <svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
            <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' />
          </svg>
        );
    }
  }

  function getCategoryIcon(category: string) {
    const icons: Record<string, React.ReactNode> = {
      'fullstack': (
        <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
          <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4' />
        </svg>
      ),
      'frontend': (
        <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
          <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z' />
        </svg>
      ),
      'backend': (
        <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
          <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4' />
        </svg>
      ),
      'algorithm': (
        <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
          <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' />
        </svg>
      ),
      'ai': (
        <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
          <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M13 10V3L4 14h7v7l9-11h-7z' />
        </svg>
      ),
    };
    return icons[category.toLowerCase()] || (
      <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
        <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z' />
      </svg>
    );
  }

  return (
    <div className='min-h-screen bg-background py-12'>
      <div className='mx-auto max-w-4xl px-4 sm:px-6 lg:px-8'>
        {/* Back Link */}
        <Link
          href='/challenges'
          className='mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors focus-ring rounded-lg px-3 py-2'
        >
          <svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
            <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M10 19l-7-7m0 0l7-7m-7 7h18' />
          </svg>
          <span>Back to challenges</span>
        </Link>

        {/* Challenge Header */}
        <header className='mb-10 animate-fade-in'>
          <div className='mb-4 flex flex-wrap items-center gap-2'>
            <Badge variant='category' value={challenge.category} icon={getCategoryIcon(challenge.category)} className='gap-1.5' />
            <AiBadge aiAllowed={challenge.aiAllowed} />
          </div>
          <h1 className='mb-4 text-3xl sm:text-4xl font-bold text-foreground tracking-tight'>
            {challenge.title}
          </h1>
          <div className='flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground'>
            <Badge variant='difficulty' value={challenge.difficulty} icon={getDifficultyIcon(challenge.difficulty)} className='gap-1.5' />
            <span className='inline-flex items-center gap-1'>
              <svg aria-hidden='true' className='h-4 w-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4' />
              </svg>
              {capitalizeLabel(challenge.language)}
            </span>
            {challenge.timeLimitMinutes !== null ? (
              <span className='inline-flex items-center gap-1'>
                <svg aria-hidden='true' className='h-4 w-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                  <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M12 8v4l3 3' />
                </svg>
                {challenge.timeLimitMinutes} min time limit
              </span>
            ) : (
              <span className='inline-flex items-center gap-1'>
                <svg aria-hidden='true' className='h-4 w-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                  <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M12 8v4l3 3' />
                </svg>
                ~{challenge.estimatedMinutes} min estimate
              </span>
            )}
            {attemptCount > 0 && (
              <span className='inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-muted text-muted-foreground'>
                <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                  <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' />
                </svg>
                {attemptCount.toLocaleString()} attempts
              </span>
            )}
            {myAttemptCount > 0 && (
              <span className='inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 dark:bg-primary/20 text-primary dark:text-primary border border-primary/20 dark:border-primary/30'>
                <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                  <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' />
                </svg>
                You: {myAttemptCount} {myAttemptCount === 1 ? 'attempt' : 'attempts'}
              </span>
            )}
          </div>
          <div className='mt-6'>
            <a
              href='#start'
              className='inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-base font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 focus-ring transition-all duration-200'
            >
              Start Challenge
              <svg aria-hidden='true' className='h-5 w-5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M19 14l-7 7m0 0l-7-7m7 7V3' />
              </svg>
            </a>
          </div>
        </header>

        {/* What you'll build */}
        <section className='mb-10 animate-slide-up'>
          <div className='rounded-xl bg-card border border-border p-6 sm:p-8'>
            <div className='flex items-center gap-3 mb-4'>
              <div className='inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 dark:bg-primary/20'>
                <svg className='w-5 h-5 text-primary dark:text-primary' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                  <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4' />
                </svg>
              </div>
              <h2 className='text-xl font-semibold text-foreground'>What you&apos;ll build</h2>
            </div>
            <div className='prose prose-sm dark:prose-invert max-w-none text-muted-foreground'>
              <p className='leading-relaxed'>{challenge.description}</p>
            </div>
          </div>
        </section>

        {/* Requirements */}
        <section className='mb-10 animate-slide-up'>
          <div className='rounded-xl bg-card border border-border p-6 sm:p-8'>
            <div className='flex items-center gap-3 mb-4'>
              <div className='inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 dark:bg-primary/20'>
                <svg className='w-5 h-5 text-primary dark:text-primary' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                  <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' />
                </svg>
              </div>
              <h2 className='text-xl font-semibold text-foreground'>Requirements</h2>
            </div>
            <ul className='space-y-3'>
              {requirements.map((requirement, index) => (
                <li
                  key={index}
                  className='flex items-start gap-3 text-sm text-muted-foreground group'
                >
                  <div className='flex-shrink-0 mt-0.5'>
                    <svg
                      aria-hidden='true'
                      className='h-5 w-5 text-primary/50 dark:text-primary/50 group-hover:text-primary dark:group-hover:text-primary transition-colors'
                      fill='none'
                      stroke='currentColor'
                      viewBox='0 0 24 24'
                    >
                      <path
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        strokeWidth='2'
                        d='M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z'
                      />
                    </svg>
                  </div>
                  <span className='leading-relaxed'>{requirement}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Evaluation */}
        <section className='mb-10 animate-slide-up'>
          <div className='rounded-xl bg-card border border-border p-6 sm:p-8'>
            <div className='flex items-center gap-3 mb-4'>
              <div className='inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 dark:bg-primary/20'>
                <svg className='w-5 h-5 text-primary dark:text-primary' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                  <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' />
                </svg>
              </div>
              <h2 className='text-xl font-semibold text-foreground'>How you&apos;ll be verified</h2>
            </div>
            {manifest && manifest.checks.length > 0 ? (
              <div className='mb-4'>
                <CheckManifestList manifest={manifest} />
              </div>
            ) : null}
            <VerificationNotice />
          </div>
        </section>

        {/* Run panel (states A-E, SPE-133) */}
        <section id='start' className='scroll-mt-6 animate-slide-up'>
          <RunPanel
            challengeId={challenge.id}
            slug={challenge.slug}
            challengeTitle={challenge.title}
            signedIn={Boolean(session?.user?.id)}
            aiAllowed={challenge.aiAllowed}
            activeRun={activeRun}
          />
        </section>
      </div>
    </div>
  );
}

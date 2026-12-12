'use client';

import Link from 'next/link';

import { Badge } from '@/components/ui/badge';

type ChallengeCardProps = {
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  estimatedMinutes: number;
  category: string;
  language: string;
  aiAllowed: boolean;
  attemptCount: number;
  fastestTimeMs: number | null;
};

function formatTime(elapsedMs: number | null) {
  if (elapsedMs === null) return '—';
  return `${(elapsedMs / 1000).toFixed(2)}s`;
}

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

export function ChallengeCard({
  slug,
  title,
  description,
  difficulty,
  estimatedMinutes,
  category,
  language,
  aiAllowed,
  attemptCount,
  fastestTimeMs,
}: ChallengeCardProps) {
  return (
    <Link
      href={`/challenges/${slug}`}
      className='group block bg-card dark:bg-card border border-border dark:border-border rounded-xl shadow-sm hover:shadow-lg hover:border-primary/50 dark:hover:border-primary/50 transition-all duration-300 focus-ring overflow-hidden'
    >
      <div className='relative overflow-hidden'>
        <div className='absolute inset-0 bg-gradient-to-br from-indigo-500/5 via-transparent to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300' />
        <div className='relative p-6'>
          <div className='flex items-start justify-between gap-4 mb-3'>
            <h3 className='text-lg font-semibold text-foreground group-hover:text-primary dark:group-hover:text-primary transition-colors flex-1 min-w-0'>
              {title}
            </h3>
            <Badge variant='difficulty' value={difficulty} className='shrink-0' icon={getDifficultyIcon(difficulty)} />
          </div>
          <p className='mb-4 text-muted-foreground line-clamp-2 leading-relaxed'>
            {description}
          </p>
          <div className='flex flex-wrap items-center gap-2 mb-5'>
            <Badge variant='category' value={category} className='gap-1' icon={getCategoryIcon(category)} />
            <Badge variant='language' value={language} />
            <Badge variant='time' value={`${estimatedMinutes} min`} />
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
              aiAllowed
                ? 'bg-primary/10 border-primary/20 text-primary dark:bg-primary/20 dark:border-primary/30 dark:text-primary'
                : 'bg-muted border-border text-muted-foreground'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${aiAllowed ? 'bg-primary' : 'bg-muted-foreground'}`}></span>
              {aiAllowed ? 'AI allowed' : 'No AI'}
            </span>
          </div>
          <div className='grid grid-cols-2 gap-3 mb-6'>
            <div className='bg-muted/50 dark:bg-muted/50 rounded-lg p-3 border border-border/50'>
              <p className='text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1'>
                Attempts
              </p>
              <p className='text-base font-semibold text-foreground'>
                {attemptCount.toLocaleString()}
              </p>
            </div>
            <div className='bg-primary/10 dark:bg-primary/20 rounded-lg p-3 border border-primary/20 dark:border-primary/30'>
              <p className='text-xs font-medium text-primary dark:text-primary uppercase tracking-wide mb-1'>
                Best verified time
              </p>
              <p className='text-base font-semibold text-foreground font-mono'>
                {fastestTimeMs === null ? '—' : formatTime(fastestTimeMs)}
              </p>
            </div>
          </div>
          <div className='w-full inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary text-primary-foreground font-medium transition-all duration-200 hover:bg-primary/90 focus-ring group-hover:gap-3'>
            Start Challenge
            <svg className='w-4 h-4 transition-transform group-hover:translate-x-1' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
              <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M13 7l5 5m0 0l-5 5m5-5H6' />
            </svg>
          </div>
        </div>
      </div>
    </Link>
  );
}

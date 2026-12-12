'use client';

import { useMemo, useState, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import {
  AI_FILTER_OPTIONS,
  applyFilters,
  countActiveFilters,
  distinctValues,
  EMPTY_FILTERS,
  hasActiveFilters,
  parseFiltersFromParams,
  serializeFiltersToParams,
  sortChallenges,
  TIME_BUCKETS,
  type ChallengeListItem,
  type FilterState,
} from '@/lib/challenge-filters';
import { capitalizeLabel } from '@/lib/format';

import { ChallengeCard } from './ChallengeCard';
import { EmptyState } from './EmptyState';

const LANGUAGE_LABELS: Record<string, string> = {
  typescript: 'TypeScript',
  python: 'Python',
};

function getDifficultyIcon(difficulty: string) {
  switch (difficulty.toLowerCase()) {
    case 'easy':
      return <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' /></svg>;
    case 'medium':
      return <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z' /></svg>;
    case 'hard':
      return <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z' /></svg>;
    default:
      return <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' /></svg>;
  }
}

function getCategoryIcon(category: string) {
  const icons: Record<string, React.ReactNode> = {
    'fullstack': <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4' /></svg>,
    'frontend': <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z' /></svg>,
    'backend': <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4' /></svg>,
    'algorithm': <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' /></svg>,
    'ai': <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M13 10V3L4 14h7v7l9-11h-7z' /></svg>,
  };
  return icons[category.toLowerCase()] || <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z' /></svg>;
}

function FilterChip({
  label,
  selected,
  onClick,
  icon,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type='button'
      aria-pressed={selected}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-200 focus-ring ${
        selected
          ? 'bg-primary text-primary-foreground shadow-sm'
          : 'bg-card text-foreground border border-border hover:bg-accent dark:hover:bg-accent'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function FilterSection({
  title,
  children,
  icon,
}: {
  title: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className='space-y-2'>
      <label className='flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground'>
        {icon}
        {title}
      </label>
      <div className='flex flex-wrap gap-2'>{children}</div>
    </div>
  );
}

/**
 * Client-side challenge browser (SPE-131, SPE-126 filter spec §2): filter
 * bar + language sections + cards. Receives the full server-fetched list;
 * no API change. Active filters sync to URL query params.
 */
export function ChallengeBrowser({
  challenges,
}: {
  challenges: ChallengeListItem[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [filters, setFilters] = useState<FilterState>(() =>
    parseFiltersFromParams(new URLSearchParams(searchParams.toString()))
  );
  const [filtersOpen, setFiltersOpen] = useState(false);

  const updateFilters = (next: FilterState) => {
    setFilters(next);
    const query = serializeFiltersToParams(next);
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    });
  };

  const toggleValue = (key: 'languages' | 'categories' | 'difficulties', value: string) => {
    const current = filters[key];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    updateFilters({ ...filters, [key]: next });
  };

  const clearAll = () => updateFilters(EMPTY_FILTERS);

  const activeCount = countActiveFilters(filters);
  const anyActive = hasActiveFilters(filters);

  const languages = useMemo(
    () => distinctValues(challenges, 'language'),
    [challenges]
  );
  const categories = useMemo(
    () => distinctValues(challenges, 'category'),
    [challenges]
  );

  const visible = useMemo(
    () => sortChallenges(applyFilters(challenges, filters)),
    [challenges, filters]
  );

  const sections = useMemo(() => {
    const byLanguage = new Map<string, ChallengeListItem[]>();
    for (const challenge of visible) {
      const list = byLanguage.get(challenge.language) ?? [];
      list.push(challenge);
      byLanguage.set(challenge.language, list);
    }
    return [...byLanguage.entries()].sort(([a], [b]) =>
      (LANGUAGE_LABELS[a] ?? capitalizeLabel(a)).localeCompare(
        LANGUAGE_LABELS[b] ?? capitalizeLabel(b)
      )
    );
  }, [visible]);

  if (challenges.length === 0) {
    return <EmptyState variant='no-catalog' />;
  }

  return (
    <section aria-label='Challenge filters and results' className='animate-fade-in'>
      {/* Filter Bar */}
      <div className='lg:sticky lg:top-4 lg:z-10'>
        <div className='bg-card/80 dark:bg-card/80 backdrop-blur-sm border border-border rounded-xl p-4 mb-6'>
          <div className='flex items-center justify-between mb-4'>
            <button
              type='button'
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}
              className='inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground focus-ring lg:hidden'
            >
              <svg aria-hidden='true' className='h-4 w-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M3 4h18M6 12h12m-6 8h6' />
              </svg>
              Filters
              {activeCount > 0 && (
                <span className='inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground'>
                  {activeCount}
                </span>
              )}
            </button>
            {anyActive && (
              <button
                type='button'
                onClick={clearAll}
                className='text-sm font-medium text-primary hover:text-primary/80 dark:text-primary dark:hover:text-primary/80 transition-colors focus-ring'
              >
                Clear all
              </button>
            )}
          </div>
          
          <div className={`${filtersOpen ? 'block' : 'hidden'} lg:block space-y-4`}>
            <div className='grid gap-4 md:grid-cols-2 lg:grid-cols-3'>
              <div className='md:col-span-2 lg:col-span-2'>
                <label htmlFor='challenge-search' className='mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted-foreground'>
                  Search
                </label>
                <input
                  id='challenge-search'
                  type='search'
                  value={filters.search}
                  onChange={(e) => updateFilters({ ...filters, search: e.target.value })}
                  placeholder='Search name or description…'
                  aria-label='Search challenges by name or description'
                  className='w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder-muted-foreground focus-ring sm:max-w-sm'
                />
              </div>
              <div>
                <label className='mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted-foreground'>
                  Time
                </label>
                <select
                  aria-label='Filter by estimated time'
                  value={filters.time ?? ''}
                  onChange={(e) =>
                    updateFilters({
                      ...filters,
                      time: (e.target.value || null) as FilterState['time'],
                    })
                  }
                  className='w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus-ring'
                >
                  <option value=''>Any duration</option>
                  {TIME_BUCKETS.map((bucket) => (
                    <option key={bucket.value} value={bucket.value}>
                      {bucket.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <FilterSection
              title='Language'
              icon={<svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4' /></svg>}
            >
              {languages.map((language) => (
                <FilterChip
                  key={language}
                  label={LANGUAGE_LABELS[language] ?? capitalizeLabel(language)}
                  selected={filters.languages.includes(language)}
                  onClick={() => toggleValue('languages', language)}
                />
              ))}
            </FilterSection>

            <FilterSection
              title='Category'
              icon={<svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z' /></svg>}
            >
              {categories.map((category) => (
                <FilterChip
                  key={category}
                  label={capitalizeLabel(category)}
                  selected={filters.categories.includes(category)}
                  onClick={() => toggleValue('categories', category)}
                  icon={getCategoryIcon(category)}
                />
              ))}
            </FilterSection>

            <FilterSection
              title='Difficulty'
              icon={<svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z' /></svg>}
            >
              {['easy', 'medium', 'hard'].map((difficulty) => (
                <FilterChip
                  key={difficulty}
                  label={capitalizeLabel(difficulty)}
                  selected={filters.difficulties.includes(difficulty)}
                  onClick={() => toggleValue('difficulties', difficulty)}
                  icon={getDifficultyIcon(difficulty)}
                />
              ))}
            </FilterSection>

            <FilterSection
              title='AI'
              icon={<svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M13 10V3L4 14h7v7l9-11h-7z' /></svg>}
            >
              <FilterChip
                label='All'
                selected={filters.ai === null}
                onClick={() => updateFilters({ ...filters, ai: null })}
              />
              {AI_FILTER_OPTIONS.map((option) => (
                <FilterChip
                  key={option.value}
                  label={option.label}
                  selected={filters.ai === option.value}
                  onClick={() => updateFilters({ ...filters, ai: option.value })}
                />
              ))}
            </FilterSection>
          </div>
        </div>
      </div>

      {/* Results Count */}
      <p aria-live='polite' className='mb-6 text-sm text-muted-foreground'>
        {anyActive || visible.length !== challenges.length
          ? `Showing ${visible.length} of ${challenges.length} challenges`
          : `${challenges.length} challenges`}
      </p>

      {/* Challenge Grid */}
      <div className={isPending ? 'pointer-events-none opacity-50 transition-opacity' : 'transition-opacity'}>
        {visible.length === 0 ? (
          <EmptyState variant='no-results' onClearFilters={clearAll} />
        ) : (
          sections.map(([language, list], sectionIndex) => (
            <section key={language} className='mb-12 animate-slide-up' style={{ animationDelay: `${sectionIndex * 50}ms` }}>
              <div className='flex items-center gap-3 mb-6'>
                <div className='inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 dark:bg-primary/20'>
                  <svg className='w-5 h-5 text-primary dark:text-primary' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                    <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4' />
                  </svg>
                </div>
                <h2 className='text-2xl font-semibold text-foreground'>{LANGUAGE_LABELS[language] ?? capitalizeLabel(language)} track</h2>
              </div>
              <div className='grid gap-6 sm:grid-cols-2 lg:grid-cols-3'>
                {list.map((challenge) => (
                  <ChallengeCard key={challenge.id} challenge={challenge} />
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </section>
  );
}

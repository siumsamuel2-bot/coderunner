'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_LINKS = [
  { href: '/challenges', label: 'Challenges' },
  { href: '/leaderboard', label: 'Leaderboard' },
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/faq', label: 'FAQ' },
  { href: '/feedback', label: 'Feedback' },
];

/**
 * Shared top navigation (SPE-137): one consistent bar on every page —
 * wordmark + primary destinations, active-link state, dark-mode parity.
 * Developer-tool slim, not a marketing mega-header.
 */
export function SiteNav() {
  const pathname = usePathname();

  return (
    <header className='border-b border-border bg-background/80 dark:bg-background/80 backdrop-blur-sm sticky top-0 z-50'>
      <div className='mx-auto max-w-7xl px-4 sm:px-6 lg:px-8'>
        <nav
          aria-label='Main navigation'
          className='flex h-14 items-center justify-between'
        >
          <Link
            href='/'
            className='flex items-center gap-2 text-sm font-semibold text-foreground focus-ring'
          >
            <svg
              aria-hidden='true'
              className='h-4 w-4 text-primary dark:text-primary'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth='2'
                d='M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z'
              />
            </svg>
            Coderunner
          </Link>
          <div className='flex items-center gap-1'>
            {NAV_LINKS.map(({ href, label }) => {
              const active =
                pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium focus-ring transition-colors ${
                    active
                      ? 'bg-primary/10 dark:bg-primary/20 text-primary dark:text-primary'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground dark:hover:bg-accent'
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </header>
  );
}

import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'FAQ',
  description: 'Frequently asked questions about Coderunner — pricing, challenges, leaderboard, and verification.',
};

const faqs = [
  {
    id: 'pricing',
    question: 'How much does Coderunner cost?',
    answer:
      'Coderunner is free to use during the launch period. Create an account, pick a challenge, and start racing. Future paid plans may be introduced as new features launch.',
  },
  {
    id: 'challenges',
    question: 'What challenges are available?',
    answer:
      'Coderunner offers identical prompts for every runner — calculator, todo app with auth, PDF analyzer, landing page, chatbot, and more. Build with any AI (ChatGPT, Claude, Cursor, Copilot, local models, or none at all) and submit your working app for verification.',
  },
  {
    id: 'leaderboard',
    question: 'How does the leaderboard work?',
    answer:
      'Verified completion times are ranked per challenge. One rank per player — your fastest verified run per challenge is what counts. Times are grouped by challenge with period filters (all time, 24h, 7d, 30d).',
  },
  {
    id: 'verification',
    question: 'How does verification work?',
    answer:
      'Every submission is functionally tested by an automated verification pipeline — the app is actually exercised (features, auth flow, edge cases), not just linted. Only verified runs appear on the leaderboard. Times are computed server-side (submit − start), so they cannot be forged by the client.',
  },
  {
    id: 'support',
    question: 'How do I contact support?',
    answer:
      'Use the feedback form at /feedback to report bugs, suggest challenges, or ask questions. Include your email if you would like a reply. We triage feedback weekly.',
  },
];

function FAQItem({ question, answer }: { question: string; answer: string }) {
  return (
    <div key={question} className='border-b border-border last:border-0'>
      <h3 className='mb-2 text-sm font-semibold text-foreground'>
        {question}
      </h3>
      <p className='text-sm text-muted-foreground leading-relaxed'>
        {answer}
      </p>
    </div>
  );
}

export default function FAQPage() {
  return (
    <div className='min-h-screen bg-zinc-50 dark:bg-black py-12'>
      <div className='max-w-3xl mx-auto px-4 sm:px-6 lg:px-8'>
        <nav className='mb-8'>
          <Link
            href='/'
            className='text-sm text-muted-foreground hover:text-foreground dark:hover:text-gray-300'
          >
            ← Back to Coderunner
          </Link>
        </nav>

        <h1 className='mb-2 text-3xl font-bold text-center text-gray-900 dark:text-gray-100'>
          Frequently Asked Questions
        </h1>
        <p className='mb-12 text-center text-gray-600 dark:text-gray-400'>
          Everything you need to know about racing on Coderunner.
        </p>

        <div className='space-y-4'>
          {faqs.map((faq) => (
            <FAQItem key={faq.id} question={faq.question} answer={faq.answer} />
          ))}
        </div>

        <div className='mt-12 p-6 rounded-xl border border-border bg-muted/50 dark:bg-muted/50'>
          <h2 className='mb-4 text-lg font-semibold text-gray-900 dark:text-gray-100'>
            Need more help?
          </h2>
          <p className='mb-4 text-sm text-gray-600 dark:text-gray-400'>
            Can&apos;t find what you&apos;re looking for? Send us feedback and we&apos;ll get back to you.
          </p>
          <a
            href='/feedback'
            className='inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2'
          >
            Go to feedback form →
          </a>
        </div>
      </div>
    </div>
  );
}

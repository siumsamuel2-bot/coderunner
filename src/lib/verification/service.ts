import { prisma } from '@/lib/prisma-node';
import type { PrismaClient as NodePrismaClient } from '@/generated/prisma-node/client';

// DB-only verification result processing. Runs on the Node verification
// worker (imported by runner.ts); uses the nodejs-runtime Prisma client since
// the app's workerd client cannot load its WASM compiler under plain Node.

// The two generated clients share the same schema, so the nodejs client type
// is structurally satisfied by the app client.
type Db = NodePrismaClient;
const appDb = prisma as unknown as Db;

export async function processVerificationResults(
  runId: string,
  report: {
    verdict: string;
    finishedAt: string | Date;
    durationMs?: number | null;
    summary?: {
      passed: number;
      failed: number;
      skipped: number;
      requiredFailed?: number;
    };
    checks?: Array<{
      id: string;
      name: string;
      severity: string;
      status: string;
      durationMs: number;
      error: string | null;
      evidence: string[];
    }>;
  }
): Promise<void> {
  try {
    // Find the run
    const run = await prisma.run.findUnique({
      where: { id: runId },
      include: {
        challenge: true,
      },
    });

    if (!run) {
      console.error('Run not found when processing verification results');
      return;
    }

    // Determine if verification passed
    const passed = report.verdict === 'pass';

    // Build per-check breakdown for the results page
    const checksBreakdown = report.checks?.map((c) => ({
      id: c.id,
      name: c.name,
      severity: c.severity,
      status: c.status,
      error: c.error,
      evidence: c.evidence,
    }));

    // Compute verification score (v1): base 1000, -50 per failed required
    // check, +10 per passed bonus check (max +100), cap 0-1000.
    const requiredFailed = report.checks?.filter(
      (c) => c.severity === 'required' && c.status !== 'pass'
    ).length ?? 0;
    const bonusPassed = report.checks?.filter(
      (c) => c.severity === 'bonus' && c.status === 'pass'
    ).length ?? 0;
    const rawScore = 1000 - requiredFailed * 50 + Math.min(bonusPassed * 10, 100);
    const score = Math.max(0, Math.min(1000, rawScore));

    // baseScore from elapsed time (SPE-114 Phase 1): 1000 - elapsed seconds.
    const elapsedSeconds = Math.floor((report.durationMs ?? 0) / 1000);
    const baseScore = Math.max(0, 1000 - elapsedSeconds);

    // Update the run with verification results
    // elapsedMs is computed server-side at submit (now - startedAt) and must
    // not be overwritten by the harness Playwright runtime (SPE-119).
    await prisma.run.update({
      where: { id: runId },
      data: {
        status: passed ? 'verified' : 'failed',
        endedAt: new Date(report.finishedAt),
        score,
        baseScore,
        ...(run.elapsedMs == null ? { elapsedMs: report.durationMs ?? null } : {}),
      },
    });

    // Create enhanced test output with more details
    let testOutput = '';
    if (report.summary) {
      testOutput = `Verification completed: ${report.summary.passed} passed, ${report.summary.failed} failed, ${report.summary.skipped} skipped`;
      if ((report.summary.requiredFailed ?? 0) > 0) {
        testOutput += ` (${report.summary.requiredFailed} required checks failed)`;
      }
    } else {
      testOutput = 'Verification completed';
    }

    // Create or update verification record with full check data
    const verificationData = {
      status: passed ? 'passed' : 'failed',
      testOutput: testOutput,
      ...(checksBreakdown ? { reportData: checksBreakdown } : {}),
      verifiedAt: new Date(),
    };

    await prisma.verification.upsert({
      where: { runId },
      update: verificationData,
      create: { runId, ...verificationData },
    });
  } catch (error) {
    console.error(`Error processing verification results for run ${runId}:`, error);
    // Update run status to failed if there was an error processing results
    try {
      await prisma.run.update({
        where: { id: runId },
        data: {
          status: 'failed',
          endedAt: new Date(),
        },
      });
    } catch (updateError) {
      console.error(`Failed to update run status to failed for run ${runId}:`, updateError);
    }
  }
}

/**
 * Reset runs stuck in 'verifying' status older than `staleThresholdMs` back to
 * 'submitted' so they can be re-queued for verification.
 *
 * Protects against a worker dying after flipping a run to 'verifying' but
 * before reaching a terminal state, which would leave the run stuck and block
 * the user from starting a new run (verifying is an active status).
 *
 * Returns the number of runs recovered.
 */
export async function recoverStaleRuns(
  staleThresholdMs: number = 30 * 60 * 1000,
  db: Db = appDb
): Promise<number> {
  const cutoff = new Date(Date.now() - staleThresholdMs);

  const staleRuns = await db.run.findMany({
    where: {
      status: 'verifying',
      updatedAt: { lt: cutoff },
    },
    select: { id: true },
  });

  if (staleRuns.length === 0) return 0;

  await db.run.updateMany({
    where: {
      id: { in: staleRuns.map((r) => r.id) },
    },
    data: {
      status: 'submitted',
    },
  });

  return staleRuns.length;
}

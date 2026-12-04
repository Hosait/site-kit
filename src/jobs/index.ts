/**
 * Payload jobs. autoRun's timer starts only where Payload is loaded with `cron: true`: the
 * health route (src/app/(payload)/api/health) and Payload's own REST and admin requests. Kit
 * scripts and tests load it without, and Payload skips it during next build, so they exit.
 */
import type { Config } from 'payload'
import { createLocalReq } from 'payload'

import { publishRelease } from '../collections/releases/publish'
import { RELEASE_TASK } from '../lib/releases'
import { FORMS } from '../lib/sites'
import { pruneAuditLog } from './pruneAuditLog'
import { pruneFormSubmissions } from './pruneFormSubmissions'

export const PRUNE_TASK = 'prune-form-submissions'
export const PRUNE_AUDIT_TASK = 'prune-audit-log'

export const jobs: NonNullable<Config['jobs']> = {
  tasks: [
    {
      slug: PRUNE_TASK,
      // Server time: UTC on Hosait, so 03:15 or 04:15 in Norway.
      schedule: [{ cron: '0 15 2 * * *', queue: 'nightly' }],
      outputSchema: [{ name: 'deleted', type: 'number' }],
      handler: async ({ req }) => {
        const result = await pruneFormSubmissions(req.payload, { siteDefault: FORMS.retentionDays })
        return { output: { deleted: result.reduce((n, r) => n + r.deleted, 0) } }
      },
    },
    {
      slug: PRUNE_AUDIT_TASK,
      // Fifteen minutes after the form submissions, in the same queue.
      schedule: [{ cron: '0 30 2 * * *', queue: 'nightly' }],
      outputSchema: [{ name: 'deleted', type: 'number' }],
      handler: async ({ req }) => ({ output: { deleted: (await pruneAuditLog(req.payload)).deleted } }),
    },
    {
      // «Utgivelser» with a time (src/collections/Releases.ts), queued for that time.
      slug: RELEASE_TASK,
      inputSchema: [
        { name: 'release', type: 'number', required: true },
        { name: 'at', type: 'text' },
      ],
      outputSchema: [{ name: 'result', type: 'text' }],
      handler: async ({ input, req }) => {
        const release = await req.payload.findByID({ collection: 'releases', id: input.release, depth: 0, overrideAccess: true, req }).catch(() => null)
        // Moved, cancelled or already published since this was queued: a newer job, or none, publishes it.
        const due = release?.status === 'scheduled' && release.publishAt && new Date(release.publishAt).getTime() === new Date(String(input.at)).getTime()
        if (!release || !due) return { output: { result: 'skipped' } }
        // A request of its own, so the release is published in its own transaction, all or nothing.
        const own = await createLocalReq({}, req.payload)
        return { output: { result: (await publishRelease(own, release.id, 'nb')).message } }
      },
    },
  ],
  // «default» is the queue of scheduled publishing: Payload's own «Planlegg publisering» and releases.
  autoRun: [
    { cron: '0 */5 * * * *', queue: 'nightly' },
    { cron: '0 * * * * *', queue: 'default' },
  ],
}

# ENG-20261205 Keep Next.js CI cache uploads on branch pushes

PR 281 spent 8 minutes 32 seconds saving its Next.js cache after the audit.
A cache listing included 22 pull-request Next.js entries totalling 7.19 GB.
PR CI should restore the existing lockfile-matched cache and finish after its
checks. A successful main or master push should save a fresh cache when its
exact key is missing. Keep the standalone deployment cache workflow independent.
Check the PR and push job steps on GitHub. Revert the workflow change to restore
per-PR cache writes.

# AGENTS.md

This is a StartOS service-package repository — it builds a `.s9pk` for StartOS.

Develop it inside a StartOS packaging workspace created by `start-cli s9pk init-workspace`,
which provides the packaging guide and agent context one level up. If you're reading this in a
bare clone with no workspace, the full guide is at <https://docs.start9.com/packaging>.

## This repo

- **Don't drop `git` from the image.** The runner fetches `uses:` actions with the git CLI, and without it every such step fails with an exec error that never names the cause.
- **Don't recursively chown the data mount.** `store.json` must retain its ownership, and engine layers contain meaningful UID/GID ownership.
- **Every execution health check must observe its own process.** `ready.fn` overwrites the SDK's crash status, so a configuration-only check paints a crash loop green.
- **Do not make VM workers require the memory-pool daemon.** SDK dependency restarts terminate their jobs; workers perform their own broker-readiness handshake.

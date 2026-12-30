# 0001 — Toolshop 2.0 as the shop under test, plus our own fixture lab

**Status:** accepted (2026-12-29)

## Context

Accessibility checks need two things a real product does not give for free: a realistic
checkout with enough states to fail in interesting ways, and a set of pages whose ground truth
we know exactly (what is wrong and which criterion it breaks). Using a real client's site
would make the result hard to compare and impossible to publish. Using only our own fixture
pages would never show whether a tool misses defects in real markup.

## Decision

Two subjects, both pinned:

- **Toolshop 2.0** from testsmith-io/practice-software-testing, tag 2.0 (MIT), commit
  `fbe6d41`, cloned at run time by `scripts/toolshop.mjs` and started with Docker Compose. It
  is never copied into the repository and never patched: defects found there are reported,
  triaged and waived, not fixed.
- **Our fixture lab** (`fixtures/lab/`): static HTML pages built only for this project, one
  conformant control and one planted violation per criterion.

## Consequences

- The published numbers are reproducible by anyone: the shop is public and pinned.
- Upstream defects are permanent until upstream changes; the waivers carry the weight.
- The repo must obey the upstream license: MIT, tag 2.0 only (later tags are "all rights
  reserved").

## Rejected alternatives

- **Only our own demo application.** Every finding would be self-inflicted and the lab would
  be the whole world.
- **A live commercial site.** Not reproducible, changing under our feet, not publishable.
- **Cloning Toolshop's tip.** The tip is not MIT; the tag is the boundary of what we may use.

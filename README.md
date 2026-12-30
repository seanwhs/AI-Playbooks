# AI Playbooks

**See the tokens & agents move.** A free, zero-login learning hub where every AI engineering
concept is taught by watching prompts, context windows, retrievers, routers, tool executors, and
evaluators execute **step by step, deterministically, and reproducibly** — as pure-SVG animated
diagrams driven by a typed `SceneSpec` state machine.

- **No backend, no API keys, no tracking.** The whole site is static and ships to GitHub Pages.
- **Deterministic scenes.** For a given `(lessonId, stepIndex)` the `SceneSpec` is byte-identical
  across machines — snapshot-tested in CI (Gate V6).
- **Five-beat pedagogical arc** in every lesson: Problem → Technique → Insight → Case → Recap.
- **Runtime Lens** — compare Hosted APIs / Open-Weights serving / Agent runtimes at every step.
- **Source-grounded** — every runtime claim cites a primary source (Gate V7).

## Quickstart

```bash
npm install
npm run dev        # local dev server
npm run verify     # typecheck → lint → tests → build → bundle-size (all 10 gates)
```

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Production build to `dist/` |
| `npm run typecheck` | Gate V1 — `tsc --noEmit` (strict + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`) |
| `npm run lint` | Gate V2 — `eslint . --max-warnings 0` |
| `npm run test` | Gates V3–V7, V10–V11 — Vitest (invariants, beats, sources, snapshots, axe, reduced-motion, curriculum) |
| `npm run test:update` | Re-record Gate V6 snapshots after an *intentional* scene change |
| `npm run size` | Gate V8 — bundle budgets via `scripts/check-bundle-size.mjs` |
| `npm run verify` | All gates in CI order |

## Verification Gates (§8)

| Gate | Name | Local command |
| --- | --- | --- |
| V1 | Typecheck | `npm run typecheck` |
| V2 | Lint | `npm run lint` |
| V3 | Scene invariants (I1–I7) | `npx vitest run tests/scene-invariants.test.ts` |
| V4 | Beat coverage & structure | `npx vitest run tests/beat-coverage.test.ts` |
| V5 | Accessibility (axe) | `npx vitest run tests/a11y.test.tsx` |
| V6 | Determinism snapshots | `npx vitest run tests/scene-snapshots.test.tsx` |
| V7 | Source grounding | `npx vitest run tests/source-grounding.test.ts` |
| V8 | Bundle budgets | `npm run size` |
| V9 | Build | `npm run build` |
| V10 | Reduced-motion collapse | `npx vitest run tests/reduced-motion.test.tsx` |
| V11 | Curriculum completeness & content hygiene | `npx vitest run tests/curriculum.test.ts` |

CI (`.github/workflows/deploy.yml`) runs V1→V11 on `main` and deploys `dist/` to GitHub Pages
only when every gate passes.

## Content Model & Catalog

- **20 full lessons** (every arc ≥10 steps; no stubs shipped since v1.1):
  - Context & knowledge: `context-compaction`, `prompt-cache-economy`, `rag-hybrid-drift`,
    `chunking-strategy-drift`, `grounding-citation-contracts`, `guardrail-layered-defense`
  - Agents & routing: `structured-tool-contracts`, `tool-loop-deadlock`,
    `breaker-half-open-recovery`, `planner-executor-loops`, `graceful-degradation`,
    `model-router-cascade`, `semantic-cache-hit`
  - Evals & observability: `eval-regression-gate`, `judge-bias-calibration`,
    `agentic-eval-outcome-trajectory`, `failure-triage-observability`
  - Safety & oversight (new in v1.1): `prompt-injection-defense`, `sandbox-least-privilege`,
    `human-in-loop-break-glass`
- **4 tracks**: Context, Prompting & Knowledge Systems · Tool Use, Routing & Agent Playbooks ·
  Evals, Reliability & Observability · Safety, Sandboxes & Human Oversight.
- **Reference pages** (new in v1.1): `/glossary` (42 cross-linked engineering terms),
  `/triage` (20 incident patterns with first-5-minutes checklist), `/modes`
  (hosted / open-weights / agent-runtime decision guide + 10 workflow patterns).
- **16 industry playbooks** on `/playbooks` (added: government, energy, hospitality, logistics),
  76 use cases on `/use-cases`.

Catalog metadata hydrates lazily: routes are code-split with `React.lazy`, and each lesson's
data (scenes, snippets, sources, quiz) lives in its own chunk loaded via `lessonLoaders`
(`src/data/tracks/index.ts`).

### Player contract

- Controls: Play / Pause / Step Forward / Step Back / Restart, speed `0.5× / 1× / 2×`.
- Keyboard: `Space` play-pause · `←`/`→` step · `R` restart · `Esc` close drawer.
- Timeline scrubber with beat-grouped, labeled segments.
- Telemetry strip: cumulative metrics with per-step deltas —
  `Tokens In 12,400 (+2,100) · Tool Calls 3 (+1) · Cache Hits 1 (+0) · Retries 0 (+0) ·
  Est. Cost $0.042 (+$0.008) · Latency 1.4s (+0.4s)`. Latency shows the current step's value;
  negative deltas occur only on compaction / cache-save / breaker-save events and are
  documented in the step description (§9.4).
- `aria-live="polite"` region announces every step's label, description, and metric deltas.

### Deep linking & persistence

- Canonical hash routes: `/#/lessons/context-compaction?step=4` (`step` is **1-based**).
- The spec-form `?lesson=context-compaction&step=4` is rewritten into the hash router by an
  inline script in `index.html`, so both forms work.
- URL `step` wins over `localStorage` on load; out-of-range steps clamp to the final step with
  the toast *"Step out of range — showing final step"* (§10).
- Progress, Runtime Lens preference, and bookmarks persist under the schema-versioned key
  `aiplaybooks:v1:progress`. If `localStorage` is unavailable the app degrades to in-memory
  state with the one-time toast *"Progress won't persist in this browser."* Quota pressure
  evicts the oldest non-bookmarked entry and retries once.
- Lesson completion unlocks via the recap checkpoint quiz and stamps an ISO `completedAt`.

## Dependency & License Table

Runtime dependencies (all FOSS per §2 policy):

| Package | License | Role |
| --- | --- | --- |
| `react@19`, `react-dom@19` | MIT | UI runtime |
| `react-router-dom@7` | MIT | HashRouter routing |
| `shiki` | MIT | Syntax highlighting (lazy-loaded, plain-`<pre>` fallback) |
| `lucide-react` | ISC | Icons |
| `clsx`, `tailwind-merge` | MIT | Class utilities |
| `tailwindcss@4` | MIT | Styling (via `@tailwindcss/vite`) |

Dev dependencies: `vite` (MIT), `typescript` (Apache-2.0), `vitest` (MIT), `jsdom` (MIT),
`@testing-library/*` (MIT), `eslint` + `typescript-eslint` + plugins (MIT),
`@types/*` (MIT), `@eslint/js` (MIT), `globals` (MIT), `@vitejs/plugin-react` (MIT).

**Documented license exception (dev-only):** `axe-core` is **MPL-2.0**. It is required by the
spec's own accessibility gate (V5 mandates axe), is a **devDependency only**, and never ships in
the runtime bundle. Recorded here as the sole non-MIT/Apache/BSD package.

## How to Add a Lesson (§9 pipeline)

1. **Draft the 5 beats** as prose; each becomes one or more `DiagramStep`s.
2. **Pick stable node ids** (`ctx-main`, `router-1`, …). Ids never change once published.
3. **Build scenes** as pure functions in `src/data/tracks/lessons/<id>.ts`:
   export `buildScene(stepIndex)` (a `SceneBuilder`), plus `removedNodeIdsByStep` (empty unless
   a step intentionally removes nodes — invariant I6).
4. **Attach `metrics` deltas** per step. Non-negative and monotonic within a beat unless the
   event is compaction/eviction/cache-save — then use a negative delta and document it in the
   step description. `toolCalls`/`cacheHits` are never negative (tested).
5. **Attach `runtimeNotes`** where runtimes materially diverge; each note must cite
   `sourceId` from `lesson.sources`, whose `scope` covers `note.runtime` (Gate V7). If a step
   has no divergence, omit the notes — the UI shows the explicit placeholder.
6. **Wire `codeRef`** → `{ snippetId, highlightLines }` into `lesson.snippets`; add ≥2 sources
   from `src/data/sources.ts` and a checkpoint question.
7. **Register the lesson** in `lessonLoaders` + catalog metadata tables in
   `src/data/tracks/index.ts` (titles/minutes/difficulty are cross-checked by Gate V4).
8. **Freeze snapshots**: `npm run test:update` and commit `tests/__snapshots__/` in the same PR.

## v1.1 Enrichment (Dec 2026)

- All five stub arcs were completed to full lessons (11-12 steps, 3-4 snippets, per-beat runtime
  notes with scoped citations) and twelve new lessons were authored, including the new
  **Safety, Sandboxes & Human Oversight** track mapped to OWASP LLM Top 10 / Agentic AI,
  MITRE ATLAS, NIST AI RMF, Greshake et al. (indirect prompt injection), AgentDojo and tau-bench.
- Source registry grew 20 → 41 entries; Gate V11 now fails on dead registry entries,
  stub shipments, broken prereqs, non-ASCII business data, and cross-reference drift.
- Business layer: +4 industries × (playbook, use cases, depth rows, practice sets) = 16 total;
  new reference pages (glossary, triage, modes) are data-driven and indexed in Cmd/Ctrl+K search.

## Content Enrichment Log

The attached foundation archive (`AI Playbooks.zip`, 37 markdown playbooks, ~8.1k lines) is a
library of **role-first adoption tutorials** — industry and function playbooks (support, HR,
finance, logistics, manufacturing…) built around a shared pedagogy. This site re-anchors that
material from "adopt AI in your business function" to **AI engineering reliability**, per the
master prompt. Every element below is tagged by origin.

### [Attached Foundation]

- **"Playbook" framing and the five-beat shape.** The playbooks' recurring structure —
  *Understand where AI helps → Map the core stack → Pick your first workflow → Deep dive →
  Recap/checklist* — is the direct ancestor of the Problem → Technique → Insight → Case → Recap
  beat arc, including the per-lesson checklist in the Recap beat.
- **Support-ticket scenario grounding.** `Adopting AI in Customer Service & Support.md`
  (omnichannel deep dive, escalation patterns) seeds the `context-compaction` exemplar's
  refund-ticket narrative and the human-queue escalation in `tool-loop-deadlock` step 9.
- **"Turn a prompt into a skill" progression** (recurring Part 3/4 in the playbooks) informed
  the technique beats: single prompts → typed, reusable contracts (tool schemas, budget
  policies, citation contracts).
- **FOSS-first bias** (`AI for Social Media.md`, `A Practical FOSS Guide…`, `Ad Copy and Landing
  Pages.md` — Ollama/local-model setups) maps onto the **Open-Weights runtime lens** and its
  vLLM/PagedAttention/guided-decoding notes; the site ships FOSS-only runtime deps.
- **"Read-only first" / human-in-the-loop rollout patterns** (logistics, manufacturing, ERP
  playbooks) became the containment vocabulary: read-only steps, escalation paths, breaker
  states, and OWASP excessive-agency framing in `tool-loop-deadlock`.
- **Workflow-mapping exercises** (`Building an AI-Powered CRM Workflow.md`, `AI for Accounting
  Teams.md` — reconciliation/tolerance examples) seed `planner-executor-loops` (invoice
  reconciliation with `tolerance_cents`) and the budget/step-cap patterns.
- **Compliance guardrails** (healthcare/pharma/education playbooks' "don't expose data"
  sections) inform the citation-contract and verifier language in
  `grounding-citation-contracts`.

### [Researched Expansion]

- **Deterministic `SceneSpec` DSL + pure-SVG renderer** with invariants I1–I7, snapshot gates,
  motion tokens, pan/zoom, and a11y contracts — no equivalent existed in the foundation.
- **Context compaction mechanics**: pinned prefixes, rolling windows, 80% triggers, prefix-cache
  economics, mid-eviction invalidation — grounded in Anthropic prompt-caching / context-window
  docs, Gemini context caching, vLLM automatic prefix caching, and PagedAttention (Kwon et al.,
  SOSP 2023).
- **Hybrid retrieval engineering**: dense+lexical channels, RRF fusion, cross-encoder reranking
  with k-cuts and score floors, chunk overlap, freshness filters — grounded in Lewis et al.
  (NeurIPS 2020), Weaviate hybrid-search docs, Qdrant hybrid search.
- **Tool-loop containment**: client-side schema validation (OpenAI structured outputs; vLLM
  guided decoding), typed error contracts (MCP tools spec), idempotency keys, backoff + deadline
  budgets, circuit breakers — grounded in Anthropic/OpenAI tool docs, Temporal activities, and
  OWASP LLM Top 10.
- **Model cascades & semantic caching**: classifier routing, confidence-threshold escalation,
  version-stamped cache invalidation — grounded in the same serving/caching sources plus
  LangGraph state docs.
- **Eval regression gates**: golden suites, deterministic asserts + rubric-graded LLM judges,
  pass-rate floors, cost-per-run receipts — grounded in HELM and SWE-bench methodology.
- **All telemetry, sources registry, checkpoint quizzes, and the CI gate suite** — new in this
  build.

## Deviations from the Master Prompt (§ "single source of truth")

Recorded here with justification, per the spec's closing instruction:

1. **CI uses `npm ci`, not pnpm** (§8 sketch). A committed `package-lock.json` gives
   reproducible installs with the same gate order; swapping to pnpm is a one-line workflow
   change.
2. **`shadcn/ui` / Radix primitives / `cmdk` are not installed** (§2). The handful of primitives
   used (buttons, chips, dialog-style palette, toasts) are implemented in-house in
   `src/components/ui`-equivalent modules; this keeps the initial bundle far under the 250 KB
   budget and adds **zero** dependencies beyond the §2.2 allowlist. Behavior (dialog semantics,
   keyboard nav, `useTransition` filtering) matches the spec.
3. **`axe-core` (MPL-2.0) is added as a devDependency** to satisfy Gate V5, which itself
   mandates axe. Dev-only; see the license table above.
4. **Type-model additions** (all widenings, not breaks): `SourceLink.scope` + `RuntimeNote.sourceId`
   (required to make Gate V7's "claim → source" mapping testable), `Lesson.stub`/`Lesson.blurb`
   (§7.2 explicitly-marked stubs), `Chapter.lessons: LessonMeta[]` instead of full `Lesson[]`
   (required by §2.1 lazy catalog hydration), and `RemovedNodeIdsByStep` builder metadata (§3.1
   I6).
5. **Deep links are hash-based** (`/#/lessons/<id>?step=N`, 1-based) since §2 mandates
   HashRouter for GitHub Pages safety; the spec's `?lesson=&step=` form is preserved via the
   `index.html` rewrite. No `BrowserRouter`/`404.html` SPA redirect is needed, but a
   `public/404.html` shim still routes raw path hits into the app.
6. **Track placement of exemplars**: §0.4 assigns each exemplar to its domain track (compaction
   + RAG → Track 1; tool loops → Track 2), while the acceptance criteria ask Track 2 to carry
   ≥4 lessons. Resolution: exemplars live in their §0.4 tracks; **Track 2 ships 4 lessons**
   (1 exemplar + 3 stubs), Track 1 carries 2 exemplars + 1 stub, Track 3 carries 1 stub. All
   three exemplars ship catalog-wide, and every stub renders a valid 5-beat arc.
7. **Latency metric semantics**: the strip renders cumulative totals for additive channels and
   the current step's absolute latency for `latencyMs` (latency is not additive); deltas in
   parentheses follow the spec format either way.
8. **§10 "Offline (PWA-cached)"** row is explicitly marked "if ever added" in the spec — no PWA
   is shipped.

## Project Structure

```
├── public/                    # favicon + GitHub Pages 404 shim
├── .github/workflows/deploy.yml
├── scripts/check-bundle-size.mjs
├── src/
│   ├── components/
│   │   ├── diagram/           # SceneRenderer, DiagramPlayer, TelemetryStrip, BeatBadge, RuntimeLens
│   │   ├── features/          # LessonView, CodeSyncPane, CheckpointCard, SearchPalette, CourseCatalog, ErrorBoundary
│   │   └── layout/            # AppShell (header/footer/theme/toasts/palette host)
│   ├── data/
│   │   ├── types.ts           # SceneSpec DSL & curriculum model
│   │   ├── designTokens.ts    # §1.1 visual/motion tokens
│   │   ├── sources.ts         # canonical source registry (V7)
│   │   ├── scenes/common.ts   # scene builder helpers
│   │   └── tracks/            # catalog + per-lesson data chunks
│   ├── hooks/                 # useStepPlayer, useProgress, useUrlSync
│   ├── lib/                   # storage, sceneValidate, motion, env, toast, utils
│   ├── pages/                 # Home, Track, Course, Lesson, Sources, NotFound
│   ├── App.tsx
│   └── main.tsx
└── tests/                     # Gates V3–V7, V10–V11 + snapshot files
```

## License

MIT — see `LICENSE`.

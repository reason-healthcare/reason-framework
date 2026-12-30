# OperationOutcome display in cpg-review

Branch: `feat/operation-outcome-display`
Fixtures: `tests/fixtures/operation-outcome/` (see its README for shapes and sources)

## Background

Engines (cqframework/clinical-reasoning → HAPI / cqf-ruler) report problems two ways:

1. **Captured errors, HTTP 200.** One OperationOutcome per owning resource, in that
   resource's `contained`, referenced from the resource root by
   `extension[url=http://hl7.org/fhir/StructureDefinition/cqf-messages].valueReference = "#<id>"`.
   Owners: top-level RequestGroup, nested RequestGroups, request resources (ServiceRequest, Task…),
   QuestionnaireResponse (`$populate`). R4 `$apply` CarePlans flatten everything into
   `CarePlan.contained` and reference the same OperationOutcome twice.
2. **Uncaught errors, HTTP 4xx/5xx.** The response body is an OperationOutcome.

clinical-reasoning issues are always `severity: error`, `code: exception`, free-text `diagnostics`,
with no `expression`/`location`. So the UI maps issues to the **owning resource**, not to individual actions.

The Reason engine (`packages/cds-service`, `POST /PlanDefinition/$apply`) never returns an
OperationOutcome (checked 2026-12-30, plain HAPI as the content/data store):

- Success is a plain Bundle (not wrapped in Parameters), HTTP 200, with no `cqf-messages`.
- Thrown errors are HTTP 500 with Fastify's `{ statusCode, error, message }`. A CQL runtime error
  anywhere in the library reports "Cannot convert undefined or null to object"; a FHIRPath syntax
  error reports the parser message.
- Some failures are silent 200s: an unknown CQL identifier or a missing Library drops the action,
  and an unappliable or missing definition returns the action without a `resource`.
- Its JS CQL engine does not throw on CQL `Message(…, 'Error', …)`, so HAPI error content can't
  reproduce errors there. Libraries need `application/elm+json` content.

Scope: OperationOutcome only (no SDC `issues`/`outcome` parameters, `Library/$evaluate`,
batch `entry.response.outcome`, GuidanceResponse, `Bundle.issues`).

## Checklist

Test-driven: write/extend the Jest test first, then implement.
Run: `npm test --workspace @reason-framework/cpg-review -- --no-coverage` (from repo root).

### 1. Collect outcomes (pure helper)

- [x] `is.OperationOutcome` guard in `helpers.tsx`
- [x] `collectOperationOutcomes(resource | bundle)` → `{ owner, outcome }[]` (`utils/operationOutcome.ts`)
  - [x] resolves `cqf-messages` `#id` references against the owner's `contained`, then enclosing containers
  - [x] covers top-level RequestGroup, nested RequestGroups, request resources, QuestionnaireResponse
  - [x] removes duplicate OperationOutcomes (the innermost owner wins, e.g. RequestGroup over CarePlan)
  - [x] ignores unresolvable references / non-OperationOutcome targets
  - [x] includes contained OperationOutcomes with no `cqf-messages` reference
  - [x] returns `[]` for bundles without outcomes
- [x] `formatOperationOutcomeMessage(outcome)` (diagnostics → details.text → code, joined by `; `)
- [x] `highestSeverity(issues)` helper (fatal > error > warning > information)

### 2. Results-level issue summary

- [x] Shared `<IssueList>` (`components/IssueList.tsx`) component (severity tag with icon + text, diagnostics)
- [x] Badge in `ContentHeader` (`IssuesSummaryBadge`) ("⚠ N issues", coloured by worst severity) when outcomes exist
- [x] New `'issues'` side-panel view, grouped by owner (`IssuesPanel`), with an "incomplete recommendations" note
- [x] "Show in graph" link selects the owning node (request resources only; see notes)
- [x] Post-apply toast: warning "Applied with N issues" instead of a plain success

### 3. Error responses

- [x] `api/apply/route.tsx`: detect an OperationOutcome body → return `{ message, outcome }`
      where `message` is a readable summary built from diagnostics (not stringified JSON)
- [x] `ApplyForm`: short toast (`$apply failed: <first> (+N more)`) plus a persistent, dismissible `Alert` listing the issues

### 4. Graph node markers

- [x] Nodes read issues from the OperationOutcomes contained in their own resource (`getIssuesInResource`)
- [x] Warning icon + tooltip on nodes whose resource holds outcomes (`NodeIssueMarker`). Actions hold
      none, so an action pointing to a nested plan has no marker; that plan's issues show when you open
      its RequestGroup, and in the Issues panel
- [x] Top-level RequestGroup issues appear only in the header badge

### 5. Narrative panel

- [x] `Alert` at the top of `NarrativeDisplay` when the resource being shown contains outcomes (`ResourceIssuesAlert`)
  - read only from that resource's JSON, like every other field. An action shows none, even if its
    plan has some; the issues show when you open the RequestGroup, request or QuestionnaireResponse
    that holds them

### 6. Questionnaire step

- [x] `Alert` above the questionnaire when the QuestionnaireResponse has a populate outcome ("Some answers couldn't be prefilled")

### 7. Graph: show the ActivityDefinition when apply created nothing

- [x] An action returned without a request (its definition couldn't be applied, as in fixture 02's
      "Order lab") shows the ActivityDefinition the plan expected, inactive, the same as a
      not-applicable action. A returned request is shown as before.

### Wrap-up

- [x] `npx tsc --noEmit` in `packages/cpg-review`
- [x] Prettier on all files changed on the branch (not a repo-wide `npm run fmt`, to avoid unrelated churn)
- [ ] Manual check against a HAPI server with a failing dynamicValue

## Deferred

- Per-item questionnaire markers (relies on message wording)
- Node markers by impact rather than by owner (decided 2026-12-30: keep owner-based markers for now,
  for simplicity). Known limits of the current design: issues on the top-level RequestGroup (most
  condition and definition failures) never mark a node, and condition nodes never get a marker.
  Options considered:
  - Mark the node a message names, matched on clinical-reasoning's formats (`Condition expression 'X'
encountered exception`, `ERROR: <type> <url> could not be applied`, `DynamicValue resolution for
path P…`; the "could not be applied" URL is the server URL with `_history`, not the canonical), and fall back to the start node or the nested plan's action when nothing matches.
  - Mark every node below it too, or show a "Not evaluated" state on children of failed conditions
    and definitions. DynamicValue failures don't affect children.
  - Collapsed nodes would need to show issues hidden inside them.
- HAPI 9.0.0 keeps an action whose condition threw and marks it with `cpg-action-condition-result`
  (`data-absent-reason = asked-unknown`). The graph shows it as recommended.
- Reason engine: silent failures (dropped actions, hidden CQL errors) can only be surfaced once the
  engine reports them, e.g. as OperationOutcomes. That is engine work in `cds-service`/`cpg-execution`.

## Notes / decisions

- Fixed a pre-existing break: `tests/api/applyRoute.test.ts` failed on main (`Request is not defined` under jsdom).
  It now uses `@jest-environment node`, and `jest.setup.ts` guards its DOM shims with `typeof window !== 'undefined'`.
- The route rewrites Docker-internal hosts inside the returned OperationOutcome as well as the message.
- Non-OperationOutcome error bodies with a string `message` (the Reason engine's Fastify errors) show
  that message. Other bodies keep the previous behaviour (stringified JSON in `message`).
- The step 2 "Applied" alert becomes a warning ("Applied with N issues") with a "View issues" button.
- "Show in graph" is offered only for request-resource owners: their node ids are deterministic
  (`getNodeIdFromResource`). Sub-plan action nodes use random ids, so selecting them waits on step 4.
- The `ApplyForm` test's `helpers` mock now includes `QuestionnaireResponse`/`Questionnaire`; no earlier test covered a successful apply.
- Issues are read from the resource being shown (graph node, narrative, questionnaire), like any other field.
  Only the header badge, Issues panel and "Applied with N issues" use every outcome in the apply result.
- "Show in graph" no longer forces the narrative view. `FlowDisplay` switches to it once it finds the node,
  so the issues panel stays open when the node isn't visible.

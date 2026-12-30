# OperationOutcome fixtures

Real responses from HAPI FHIR 9.0.0 (`hapiproject/hapi`, clinical reasoning enabled), requested the
same way cpg-review's `/api/apply` route does. The content used CQL `Message(…, 'Error', …)` to make
expressions throw. Tests load the fixtures through `index.ts`.

| File                                        | Request                   | What it shows                                                                                                                                                                                              |
| ------------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `01-r5apply-plan-level-oo.json`             | `$r5.apply`               | Top-level RequestGroup holds the OperationOutcome: a condition that threw and an action dynamicValue that threw. The action whose condition threw is still returned, its condition marked `asked-unknown`. |
| `02-r5apply-nested-oo.json`                 | `$r5.apply`               | Parent RequestGroup: an ActivityDefinition that couldn't be applied, and a definition that couldn't be found. Nested RequestGroup: a dynamicValue that threw.                                              |
| `03-r5apply-request-oo.json`                | `$r5.apply`               | ServiceRequest holds the OperationOutcome (ActivityDefinition dynamicValue), referenced twice. A Questionnaire definition comes back as a `Questionnaire/<id>` reference, with no QuestionnaireResponse.   |
| `04-r4apply-careplan-oo.json`               | `$apply` (R4)             | CarePlan containing the RequestGroup and OperationOutcome; both reference it.                                                                                                                              |
| `05-populate-questionnaireresponse-oo.json` | `Questionnaire/$populate` | QuestionnaireResponse holds a `populate-outcome-…` OperationOutcome for an initialExpression that threw. `05-populate-questionnaire.json` is the Questionnaire it was run against.                         |
| `06-http-500-operationoutcome.json`         | `$r5.apply`               | HTTP 500 body: two ActivityDefinitions share a canonical.                                                                                                                                                  |
| `10-spec-allowed-severity-mix-oo.json`      | none (hand-written)       | **Not engine output.** Every severity plus `details`/`expression`, for rendering tests only. clinical-reasoning only emits `severity: error`, `code: exception`.                                           |

Reason engine responses (`packages/cds-service` `POST /PlanDefinition/$apply`, content and data from
a plain HAPI store) are not OperationOutcomes: errors use Fastify's `{ statusCode, error, message }`.

| File                                        | What it shows                                                                     |
| ------------------------------------------- | --------------------------------------------------------------------------------- |
| `20-reason-http-500-cql-runtime-error.json` | HTTP 500 body: a CQL define threw at runtime (`singleton from { 'a', 'b' }`).     |
| `21-reason-http-500-fhirpath-syntax.json`   | HTTP 500 body: an action condition with invalid FHIRPath (`Patient.name.where(`). |

## What real responses look like

- `$r5.apply` returns `Parameters` with the Bundle in `parameter[name=return]`.
- Each OperationOutcome is contained in the resource that owns it and referenced from its root by
  `extension[url=http://hl7.org/fhir/StructureDefinition/cqf-messages]`. Ids are
  `apply-outcome-<id>` or `populate-outcome-<id>`.
- Issues are `severity: error`, `code: exception`, free-text `diagnostics`, for example
  `Condition expression 'Is Eligible' encountered exception: OO-1: Eligibility check failed\ntrue`
  (the expression's value follows a newline). "Could not be applied" messages name the server URL with
  `_history`, not the canonical.
- Uncaught errors come back as HTTP 4xx/5xx with an OperationOutcome body.

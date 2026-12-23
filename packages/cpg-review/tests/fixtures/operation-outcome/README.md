# OperationOutcome mock responses

Synthetic fixtures for building and testing OperationOutcome handling in cpg-review.
Shapes follow cqframework/clinical-reasoning (the engine behind HAPI FHIR / cqf-ruler)
as of commit `ac6f6e82`. Diagnostic strings mimic real engine messages but are invented.

## How the engine reports problems

- Caught evaluation errors -> HTTP 200. One OperationOutcome per owning resource,
  placed in that resource's `contained`, and referenced from the resource root via
  `extension[url=http://hl7.org/fhir/StructureDefinition/cqf-messages].valueReference = "#<ooId>"`.
- OperationOutcome ids follow `<op>-outcome-<resourceId>` (`apply-outcome-…`, `populate-outcome-…`).
- clinical-reasoning issues are always `severity: error`, `code: exception`, free-text `diagnostics`
  (no `expression`, `location`, or `details`).
- Uncaught exceptions -> HTTP 4xx/5xx with a top-level OperationOutcome body (HAPI interceptor).

## Files

| File                                        | Scenario                                                                                                  | Where the OO lives                                                                  |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `01-r5apply-bundle-plan-level-oo.json`      | `$r5.apply`, dynamicValue + condition expression failures                                                 | Contained in top-level RequestGroup                                                 |
| `02-r5apply-bundle-nested-oo.json`          | Nested PlanDefinition; child dynamicValue failure, parent definition failures                             | Contained separately in parent and child RequestGroups                              |
| `03-r5apply-bundle-request-and-qr-oo.json`  | ActivityDefinition dynamicValue failure; `$populate` initialExpression failure                            | Contained in ServiceRequest and QuestionnaireResponse                               |
| `04-r4apply-careplan-flattened-oo.json`     | R4 `$apply` returning CarePlan                                                                            | Flattened into `CarePlan.contained`; referenced from both CarePlan and RequestGroup |
| `05-parameters-wrapped-bundle-oo.json`      | Fixture 01 wrapped in `Parameters.parameter[return]`                                                      | Same as 01                                                                          |
| `06-http-500-operationoutcome.json`         | Uncaught engine exception (e.g. ambiguous canonical)                                                      | Top-level response body, HTTP 500                                                   |
| `07-http-422-operationoutcome.json`         | Bad request body / unprocessable input                                                                    | Top-level response body, HTTP 4xx                                                   |
| `08-api-apply-route-wrapped-error.json`     | What our `/api/apply` route returns today for 06                                                          | Stringified inside `{ message }`                                                    |
| `09-library-evaluate-error-parameters.json` | `Library/$evaluate` / `$cql` failure                                                                      | `Parameters.parameter[name="evaluation error"]`                                     |
| `10-spec-allowed-severity-mix-oo.json`      | All severities plus `details`/`expression`. Allowed by the spec but **not emitted by clinical-reasoning** | Standalone resource, for UI rendering                                               |
| `11-sdc-populate-parameters-issues.json`    | SDC-spec `$populate` (warning on a blank item)                                                            | `Parameters.parameter[name="issues"]`                                               |
| `12-sdc-assemble-parameters-outcome.json`   | SDC-spec `$assemble` (informational)                                                                      | `Parameters.parameter[name="outcome"]`                                              |

## Spec vs. implementation

- **CPG 2.0.0 and core `$apply`** say nothing about OperationOutcome. Failures fall under the general operations rule: 4xx/5xx with an OperationOutcome body (SHOULD).
- **Contained OperationOutcome + `cqf-messages`** is an engine convention. The extension (FHIR Extensions Pack) is 0..\*, allowed on any resource, and is a Reference(OperationOutcome). The spec doesn't require the reference to be `#contained`.
- **SDC** uses output parameters instead: `$populate`/`$extract` → `issues`, `$assemble` → `outcome`. clinical-reasoning's `$populate` instead contains the OperationOutcome in the QuestionnaireResponse (fixture 03).
- **Other spots** (not mocked here): `Bundle.entry.response.outcome` (batch/transaction warnings), `GuidanceResponse.evaluationMessage`, R5 `Bundle.issues` (warning/info only), and CDS Hooks prefetch OperationOutcomes.

Notes:

- 06/07 HAPI error codes and messages are illustrative, not copied from a real server.
- Resource types are R4 (`RequestGroup`); `$r5.apply` against an R5 server would return `RequestOrchestration`.

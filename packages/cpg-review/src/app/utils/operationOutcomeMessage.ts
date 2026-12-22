/**
 * Server-safe OperationOutcome helpers. Keep this module free of imports from
 * `helpers` (a client module) so API routes can use it.
 */
export const isOperationOutcome = (
  resource: unknown
): resource is fhir4.OperationOutcome =>
  resource != null &&
  typeof resource === 'object' &&
  'resourceType' in resource &&
  resource.resourceType === 'OperationOutcome'

/** Builds a readable, single-line summary of an OperationOutcome's issues */
export const formatOperationOutcomeMessage = (
  outcome: fhir4.OperationOutcome
) =>
  outcome.issue
    .map((issue) => issue.diagnostics ?? issue.details?.text ?? issue.code)
    .join('; ')

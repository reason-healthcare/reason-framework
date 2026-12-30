/**
 * Server-safe OperationOutcome and error-body helpers. Keep this module free
 * of imports from `helpers` (a client module) so API routes can use it.
 */
export const isOperationOutcome = (
  resource: unknown
): resource is fhir4.OperationOutcome =>
  resource != null &&
  typeof resource === 'object' &&
  'resourceType' in resource &&
  resource.resourceType === 'OperationOutcome'

/** An outcome's issues; `issue` is 1..* in FHIR, but engines may omit it */
export const getIssues = (
  outcome: fhir4.OperationOutcome
): fhir4.OperationOutcomeIssue[] => outcome.issue ?? []

export const issueCountText = (count: number) =>
  `${count} ${count === 1 ? 'issue' : 'issues'}`

/** Builds a readable, single-line summary of an OperationOutcome's issues */
export const formatOperationOutcomeMessage = (
  outcome: fhir4.OperationOutcome
) => {
  const issues = getIssues(outcome)
  if (issues.length === 0) {
    return 'no issue details'
  }
  return issues
    .map((issue) => issue.diagnostics ?? issue.details?.text ?? issue.code)
    .join('; ')
}

/**
 * The `message` of a non-OperationOutcome error body, such as the Reason
 * engine's `{ statusCode, error, message }` or the apply route's `{ message }`
 */
export const getErrorBodyMessage = (json: unknown) =>
  json != null &&
  typeof json === 'object' &&
  'message' in json &&
  typeof json.message === 'string' &&
  json.message.length > 0
    ? json.message
    : undefined

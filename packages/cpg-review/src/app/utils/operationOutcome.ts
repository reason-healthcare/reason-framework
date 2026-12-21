import { is } from 'helpers'

export const CQF_MESSAGES_URL =
  'http://hl7.org/fhir/StructureDefinition/cqf-messages'

export interface CollectedOperationOutcome {
  /** The resource the outcome was reported against (the resource that contains/references it) */
  owner: fhir4.FhirResource
  outcome: fhir4.OperationOutcome
}

type Severity = fhir4.OperationOutcomeIssue['severity']

const SEVERITY_RANK: Record<Severity, number> = {
  fatal: 3,
  error: 2,
  warning: 1,
  information: 0,
}

export const highestSeverity = (
  issues: fhir4.OperationOutcomeIssue[] | undefined
): Severity | undefined =>
  issues?.reduce<Severity | undefined>(
    (worst, { severity }) =>
      worst == null || SEVERITY_RANK[severity] > SEVERITY_RANK[worst]
        ? severity
        : worst,
    undefined
  )

const getContained = (resource: fhir4.FhirResource) =>
  'contained' in resource && Array.isArray(resource.contained)
    ? (resource.contained as fhir4.FhirResource[])
    : []

const getExtensions = (resource: fhir4.FhirResource) =>
  'extension' in resource && Array.isArray(resource.extension)
    ? (resource.extension as fhir4.Extension[])
    : []

/**
 * Resolves a local `#id` reference against the resource's own contained
 * resources, then against each enclosing container (innermost first).
 * R4 $apply CarePlans flatten nested contained resources into CarePlan.contained.
 */
const resolveContainedReference = (
  reference: string | undefined,
  scopes: fhir4.FhirResource[]
) => {
  if (reference == null || !reference.startsWith('#')) {
    return undefined
  }
  const id = reference.slice(1)
  for (const scope of scopes) {
    const match = getContained(scope).find((r) => r.id === id)
    if (match != null) {
      return match
    }
  }
  return undefined
}

/**
 * Collects OperationOutcomes reported by a CPG engine within a resource or
 * Bundle. Outcomes are found via `cqf-messages` extensions on each resource
 * root, plus any contained OperationOutcome that is not referenced. Each
 * outcome is returned once, attributed to its innermost owning resource.
 */
export const collectOperationOutcomes = (
  resource: fhir4.FhirResource | undefined
): CollectedOperationOutcome[] => {
  const results: CollectedOperationOutcome[] = []
  const seen = new Set<fhir4.OperationOutcome>()

  const add = (owner: fhir4.FhirResource, outcome: fhir4.OperationOutcome) => {
    if (!seen.has(outcome)) {
      seen.add(outcome)
      results.push({ owner, outcome })
    }
  }

  const visit = (
    current: fhir4.FhirResource,
    containers: fhir4.FhirResource[]
  ) => {
    if (is.OperationOutcome(current)) {
      return
    }
    const scopes = [current, ...containers]
    const contained = getContained(current)

    // Visit contained resources first so the innermost owner claims shared outcomes
    contained.forEach((child) => visit(child, scopes))

    getExtensions(current)
      .filter((e) => e.url === CQF_MESSAGES_URL)
      .forEach((e) => {
        const target = resolveContainedReference(
          e.valueReference?.reference,
          scopes
        )
        if (is.OperationOutcome(target)) {
          add(current, target)
        }
      })

    contained.filter(is.OperationOutcome).forEach((oo) => add(current, oo))
  }

  if (is.Bundle(resource)) {
    resource.entry?.forEach((entry) => {
      if (entry.resource != null) {
        visit(entry.resource, [])
      }
    })
  } else if (resource != null) {
    visit(resource, [])
  }

  return results
}

/** Builds a readable, single-line summary of an OperationOutcome's issues */
export const formatOperationOutcomeMessage = (
  outcome: fhir4.OperationOutcome
) =>
  outcome.issue
    .map((issue) => issue.diagnostics ?? issue.details?.text ?? issue.code)
    .join('; ')

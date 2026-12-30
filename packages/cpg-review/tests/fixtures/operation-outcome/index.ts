/**
 * OperationOutcome fixtures captured from HAPI FHIR (see README.md), loaded
 * the way the app sees them.
 */
import planLevelJson from './01-r5apply-plan-level-oo.json'
import nestedJson from './02-r5apply-nested-oo.json'
import requestJson from './03-r5apply-request-oo.json'
import carePlanJson from './04-r4apply-careplan-oo.json'
import questionnaireResponseJson from './05-populate-questionnaireresponse-oo.json'
import serverErrorJson from './06-http-500-operationoutcome.json'
import severityMixJson from './10-spec-allowed-severity-mix-oo.json'
import intakeQuestionnaireJson from './05-populate-questionnaire.json'
import reasonCqlRuntimeErrorJson from './20-reason-http-500-cql-runtime-error.json'
import reasonFhirPathSyntaxErrorJson from './21-reason-http-500-fhirpath-syntax.json'

const returned = (parameters: fhir4.Parameters) =>
  parameters.parameter?.find((p) => p.name === 'return')
    ?.resource as fhir4.Bundle

/** $r5.apply response, exactly as HAPI returns it (wrapped in Parameters) */
export const planLevelResponse = planLevelJson as fhir4.Parameters

/** The Bundles inside the $r5.apply responses */
export const planLevel = returned(planLevelResponse)
export const nested = returned(nestedJson as fhir4.Parameters)
export const request = returned(requestJson as fhir4.Parameters)

/** R4 $apply response */
export const carePlan = carePlanJson as fhir4.CarePlan
/** Questionnaire/$populate response, and the Questionnaire it was run against */
export const questionnaireResponse =
  questionnaireResponseJson as fhir4.QuestionnaireResponse
export const intakeQuestionnaire =
  intakeQuestionnaireJson as fhir4.Questionnaire

/** HTTP 500 response body */
export const serverError = serverErrorJson as fhir4.OperationOutcome

/**
 * Not engine output: every severity, plus details and expression, for
 * rendering tests. clinical-reasoning only emits severity "error".
 */
export const severityMix = severityMixJson as fhir4.OperationOutcome

/**
 * Reason engine (cds-service) HTTP 500 bodies: Fastify's default error shape,
 * not an OperationOutcome
 */
export const reasonCqlRuntimeError = reasonCqlRuntimeErrorJson
export const reasonFhirPathSyntaxError = reasonFhirPathSyntaxErrorJson

export const findResource = <T extends fhir4.FhirResource>(
  bundle: fhir4.Bundle,
  resourceType: T['resourceType'],
  id: string
) =>
  bundle.entry?.find(
    (e) => e.resource?.resourceType === resourceType && e.resource?.id === id
  )?.resource as T

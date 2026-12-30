import { is } from 'helpers'
import {
  collectOperationOutcomes,
  describeOutcomeOwner,
  formatOperationOutcomeMessage,
  getIssuesForNodeResource,
  highestSeverity,
  summarizeOperationOutcomes,
} from 'utils/operationOutcome'
import {
  carePlan,
  findResource,
  nested,
  planLevel,
  questionnaireResponse,
  request,
  severityMix,
} from '../fixtures/operation-outcome'

const CQF_MESSAGES = 'http://hl7.org/fhir/StructureDefinition/cqf-messages'

const ownerKeys = (results: ReturnType<typeof collectOperationOutcomes>) =>
  results.map((r) => `${r.owner.resourceType}/${r.owner.id}->${r.outcome.id}`)

describe('is.OperationOutcome', () => {
  it('identifies OperationOutcome resources', () => {
    expect(is.OperationOutcome(severityMix)).toBe(true)
    expect(is.OperationOutcome({ resourceType: 'Bundle' })).toBe(false)
    expect(is.OperationOutcome(undefined)).toBe(false)
  })
})

describe('collectOperationOutcomes', () => {
  it('returns the outcome contained in the top-level RequestGroup', () => {
    const results = collectOperationOutcomes(planLevel)
    expect(ownerKeys(results)).toEqual([
      'RequestGroup/ExamplePlan->apply-outcome-ExamplePlan',
    ])
    expect(results[0].outcome.issue).toHaveLength(2)
  })

  it('returns separate outcomes for parent and nested RequestGroups', () => {
    const results = collectOperationOutcomes(nested)
    expect(ownerKeys(results)).toEqual([
      'RequestGroup/ParentPlan->apply-outcome-ParentPlan',
      'RequestGroup/ChildPlan->apply-outcome-ChildPlan',
    ])
  })

  it('returns the outcome owned by a request resource once, though it is referenced twice', () => {
    const results = collectOperationOutcomes(request)
    expect(ownerKeys(results)).toEqual([
      'ServiceRequest/Referral->apply-outcome-Referral',
    ])
  })

  it('returns the outcome owned by a $populate QuestionnaireResponse', () => {
    expect(ownerKeys(collectOperationOutcomes(questionnaireResponse))).toEqual([
      'QuestionnaireResponse/IntakeQuestionnaire-example->populate-outcome-IntakeQuestionnaire-example',
    ])
  })

  it('resolves references against the enclosing container and de-duplicates (R4 CarePlan)', () => {
    const results = collectOperationOutcomes(carePlan)
    expect(ownerKeys(results)).toEqual([
      'RequestGroup/ExamplePlan->apply-outcome-ExamplePlan',
    ])
  })

  it('includes contained outcomes that are not referenced by cqf-messages', () => {
    const serviceRequest: fhir4.ServiceRequest = {
      resourceType: 'ServiceRequest',
      id: 'sr',
      status: 'draft',
      intent: 'proposal',
      subject: { reference: 'Patient/example' },
      contained: [
        {
          resourceType: 'OperationOutcome',
          id: 'unreferenced',
          issue: [{ severity: 'error', code: 'exception' }],
        },
      ],
    }
    const bundle: fhir4.Bundle = {
      resourceType: 'Bundle',
      type: 'collection',
      entry: [{ resource: serviceRequest }],
    }
    expect(ownerKeys(collectOperationOutcomes(bundle))).toEqual([
      'ServiceRequest/sr->unreferenced',
    ])
  })

  it('ignores unresolvable references and non-OperationOutcome targets', () => {
    const requestGroup: fhir4.RequestGroup = {
      resourceType: 'RequestGroup',
      id: 'rg',
      status: 'draft',
      intent: 'proposal',
      extension: [
        { url: CQF_MESSAGES, valueReference: { reference: '#missing' } },
        { url: CQF_MESSAGES, valueReference: { reference: '#sr' } },
        {
          url: CQF_MESSAGES,
          valueReference: { reference: 'OperationOutcome/external' },
        },
      ],
      contained: [
        {
          resourceType: 'ServiceRequest',
          id: 'sr',
          status: 'draft',
          intent: 'proposal',
          subject: { reference: 'Patient/example' },
        },
      ],
    }
    expect(collectOperationOutcomes(requestGroup)).toEqual([])
  })

  it('returns an empty list when there are no outcomes', () => {
    expect(
      collectOperationOutcomes({ resourceType: 'Bundle', type: 'collection' })
    ).toEqual([])
    expect(collectOperationOutcomes(undefined)).toEqual([])
  })
})

describe('highestSeverity', () => {
  it('returns the most severe issue severity', () => {
    expect(
      highestSeverity(severityMix.issue as fhir4.OperationOutcomeIssue[])
    ).toBe('fatal')
    expect(
      highestSeverity([
        { severity: 'information', code: 'informational' },
        { severity: 'warning', code: 'not-found' },
      ])
    ).toBe('warning')
  })

  it('returns undefined for no issues', () => {
    expect(highestSeverity([])).toBeUndefined()
  })
})

describe('formatOperationOutcomeMessage', () => {
  it('joins issue diagnostics, falling back to details text and code', () => {
    expect(
      formatOperationOutcomeMessage({
        resourceType: 'OperationOutcome',
        issue: [
          { severity: 'error', code: 'exception', diagnostics: 'First' },
          { severity: 'error', code: 'invalid', details: { text: 'Second' } },
          { severity: 'warning', code: 'not-found' },
        ],
      })
    ).toBe('First; Second; not-found')
  })
})

describe('summarizeOperationOutcomes', () => {
  it('counts issues across outcomes and reports the worst severity', () => {
    const collected = collectOperationOutcomes(nested)
    expect(summarizeOperationOutcomes(collected)).toEqual({
      issueCount: 3,
      severity: 'error',
    })
  })

  it('returns zero and no severity for no outcomes', () => {
    expect(summarizeOperationOutcomes([])).toEqual({
      issueCount: 0,
      severity: undefined,
    })
  })
})

describe('describeOutcomeOwner', () => {
  it('labels RequestGroups by the PlanDefinition they instantiate', () => {
    const [parent, child] = collectOperationOutcomes(nested)
    expect(describeOutcomeOwner(parent.owner)).toEqual({
      kind: 'plan',
      label: 'Plan: ParentPlan',
    })
    expect(describeOutcomeOwner(child.owner)).toEqual({
      kind: 'plan',
      label: 'Plan: ChildPlan',
    })
  })

  it('labels request resources and QuestionnaireResponses', () => {
    const [requestOutcome] = collectOperationOutcomes(request)
    const [response] = collectOperationOutcomes(questionnaireResponse)
    expect(describeOutcomeOwner(requestOutcome.owner)).toEqual({
      kind: 'request',
      label: 'ServiceRequest/Referral',
    })
    expect(describeOutcomeOwner(response.owner)).toEqual({
      kind: 'questionnaire-response',
      label: 'Questionnaire response',
    })
  })

  it('falls back to resourceType/id', () => {
    expect(
      describeOutcomeOwner({
        resourceType: 'RequestGroup',
        id: 'no-canonical',
        status: 'draft',
        intent: 'proposal',
      })
    ).toEqual({ kind: 'plan', label: 'Plan: RequestGroup/no-canonical' })
  })
})

describe('getIssuesForNodeResource', () => {
  it('returns issues owned by a request resource node', () => {
    const outcomes = collectOperationOutcomes(request)
    const serviceRequest = findResource<fhir4.ServiceRequest>(
      request,
      'ServiceRequest',
      'Referral'
    )
    expect(getIssuesForNodeResource(serviceRequest, outcomes)).toEqual(
      outcomes[0].outcome.issue
    )
  })

  it("returns a nested RequestGroup's issues for the action that references it", () => {
    const outcomes = collectOperationOutcomes(nested)
    const action: fhir4.RequestGroupAction = {
      title: 'Child pathway',
      resource: { reference: 'RequestGroup/ChildPlan' },
    }
    expect(getIssuesForNodeResource(action, outcomes)).toEqual(
      outcomes[1].outcome.issue
    )
  })

  it("does not attribute a request resource's issues to the action that references it", () => {
    const outcomes = collectOperationOutcomes(request)
    const action: fhir4.RequestGroupAction = {
      title: 'Send referral',
      resource: { reference: 'ServiceRequest/Referral' },
    }
    expect(getIssuesForNodeResource(action, outcomes)).toEqual([])
  })

  it('returns no issues for definitions or when there are no outcomes', () => {
    const outcomes = collectOperationOutcomes(nested)
    expect(
      getIssuesForNodeResource({ title: 'Plan action' }, outcomes)
    ).toEqual([])
    expect(
      getIssuesForNodeResource(
        findResource<fhir4.ServiceRequest>(
          request,
          'ServiceRequest',
          'Referral'
        ),
        []
      )
    ).toEqual([])
  })
})

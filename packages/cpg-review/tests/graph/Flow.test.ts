import Flow from 'graph/Flow'
import type BrowserResolver from 'resolver/browser'
import { nested } from '../fixtures/operation-outcome'

const ORDER_LAB_URL = 'http://example.org/fhir/ActivityDefinition/OrderLab'
const PLAN_URL = 'http://example.org/fhir/PlanDefinition/LabPlan'

const orderLab: fhir4.ActivityDefinition = {
  resourceType: 'ActivityDefinition',
  id: 'OrderLab',
  url: ORDER_LAB_URL,
  name: 'OrderLab',
  title: 'Order lab',
  status: 'active',
  kind: 'ServiceRequest',
}

const planDefinition: fhir4.PlanDefinition = {
  resourceType: 'PlanDefinition',
  id: 'LabPlan',
  url: PLAN_URL,
  status: 'active',
  action: [{ title: 'Order lab', definitionCanonical: ORDER_LAB_URL }],
}

const resolver = {
  resolveCanonical: (canonical: string | undefined) =>
    canonical === ORDER_LAB_URL ? orderLab : undefined,
} as unknown as BrowserResolver

const requestBundle = (
  actions: fhir4.RequestGroupAction[] | undefined,
  extra: fhir4.FhirResource[] = []
): fhir4.Bundle => ({
  resourceType: 'Bundle',
  type: 'collection',
  entry: [
    {
      resource: {
        resourceType: 'RequestGroup',
        id: 'rg',
        status: 'active',
        intent: 'proposal',
        instantiatesCanonical: [PLAN_URL],
        action: actions,
      },
    },
    ...extra.map((resource) => ({ resource })),
  ],
})

const buildFlow = (bundle: fhir4.Bundle) =>
  new Flow(planDefinition, resolver).generateRequestGroupFlow(
    bundle,
    planDefinition
  )

const findNode = (flow: Flow, label: string) =>
  flow.nodes?.find(
    (node) => node.id.startsWith('action-') && node.data.label === label
  )

const isConnected = (flow: Flow, sourceId: string, targetId: string) =>
  flow.edges?.some(
    (edge) => edge.source === sourceId && edge.target === targetId
  ) ?? false

describe('Flow.generateRequestGroupFlow: action definition end nodes', () => {
  it('shows the created request when the action was applied', () => {
    const serviceRequest: fhir4.ServiceRequest = {
      resourceType: 'ServiceRequest',
      id: 'lab-request',
      status: 'draft',
      intent: 'proposal',
      subject: { reference: 'Patient/example' },
    }
    const flow = buildFlow(
      requestBundle(
        [
          {
            title: 'Order lab',
            resource: { reference: 'ServiceRequest/lab-request' },
          },
        ],
        [serviceRequest]
      )
    )

    const action = findNode(flow, 'Order lab')
    const endNode = flow.nodes?.find(
      (node) => node.data.nodeContent?.resource === serviceRequest
    )
    expect(action).toBeDefined()
    expect(endNode).toBeDefined()
    expect(isConnected(flow, action!.id, endNode!.id)).toBe(true)
  })

  it('shows the ActivityDefinition when the action was returned without a resource (e.g. apply error)', () => {
    const flow = buildFlow(requestBundle([{ title: 'Order lab' }]))

    const action = findNode(flow, 'Order lab')
    const endNode = flow.nodes?.find(
      (node) => node.data.nodeContent?.resource === orderLab
    )
    expect(action).toBeDefined()
    expect(action!.data.inactive).toBe(false)
    expect(endNode).toBeDefined()
    expect(isConnected(flow, action!.id, endNode!.id)).toBe(true)
  })

  it('shows the ActivityDefinition as inactive when the action was not applicable', () => {
    const flow = buildFlow(requestBundle([]))

    const action = findNode(flow, 'Order lab')
    const endNode = flow.nodes?.find(
      (node) => node.data.nodeContent?.resource === orderLab
    )
    expect(action).toBeDefined()
    expect(action!.data.inactive).toBe(true)
    expect(endNode).toBeDefined()
    expect(endNode!.data.inactive).toBe(true)
    expect(isConnected(flow, action!.id, endNode!.id)).toBe(true)
  })
})

describe('Flow.generateRequestGroupFlow: nested plan returned without a resource', () => {
  const CHILD_URL = 'http://example.org/fhir/PlanDefinition/ChildPlan'
  const PARENT_URL = 'http://example.org/fhir/PlanDefinition/ParentPlan'

  const childPlan: fhir4.PlanDefinition = {
    resourceType: 'PlanDefinition',
    id: 'ChildPlan',
    url: CHILD_URL,
    status: 'active',
    action: [
      {
        title: 'Screen',
        condition: [
          {
            kind: 'applicability',
            expression: {
              language: 'text/cql-identifier',
              expression: 'Is Eligible',
            },
          },
        ],
      },
      {
        title: 'Follow-up',
        action: [{ title: 'Lab order', definitionCanonical: ORDER_LAB_URL }],
      },
    ],
  }

  const parentPlan: fhir4.PlanDefinition = {
    resourceType: 'PlanDefinition',
    id: 'ParentPlan',
    url: PARENT_URL,
    status: 'active',
    action: [
      { title: 'Child pathway', definitionCanonical: CHILD_URL },
      { title: 'Counsel patient' },
    ],
  }

  const nestedResolver = {
    resolveCanonical: (canonical: string | undefined) =>
      ({ [ORDER_LAB_URL]: orderLab, [CHILD_URL]: childPlan }[canonical ?? '']),
  } as unknown as BrowserResolver

  const flow = new Flow(parentPlan, nestedResolver).generateRequestGroupFlow(
    {
      resourceType: 'Bundle',
      type: 'collection',
      entry: [
        {
          resource: {
            resourceType: 'RequestGroup',
            id: 'parent',
            status: 'active',
            intent: 'proposal',
            instantiatesCanonical: [PARENT_URL],
            // Child pathway returned without a resource: the nested plan failed to apply
            action: [{ title: 'Child pathway' }, { title: 'Counsel patient' }],
          },
        },
      ],
    },
    parentPlan
  )

  const node = (
    predicate: (n: NonNullable<Flow['nodes']>[number]) => boolean
  ) => flow.nodes?.find(predicate)
  const action = (label: string) =>
    node((n) => n.id.startsWith('action-') && n.data.label === label)

  it('keeps the parent actions that were returned active', () => {
    expect(action('Child pathway')?.data.inactive).toBe(false)
    expect(action('Counsel patient')?.data.inactive).toBe(false)
  })

  it('shows every node of the nested plan as inactive', () => {
    const screen = action('Screen')
    const followUp = action('Follow-up')
    const labOrder = action('Lab order')
    const condition = node((n) => n.type === 'applicabilityNode')
    const endNode = node((n) => n.data.nodeContent?.resource === orderLab)

    for (const n of [screen, followUp, labOrder, condition, endNode]) {
      expect(n).toBeDefined()
      expect(n!.data.inactive).toBe(true)
    }
  })

  it('connects the nested plan under the action that failed', () => {
    const parentId = action('Child pathway')!.id
    const condition = node((n) => n.type === 'applicabilityNode')!
    const followUp = action('Follow-up')!
    const connected = (source: string, target: string) =>
      flow.edges?.some((e) => e.source === source && e.target === target)

    expect(connected(parentId, condition.id)).toBe(true)
    expect(connected(parentId, followUp.id)).toBe(true)
    expect(connected(followUp.id, action('Lab order')!.id)).toBe(true)
  })
})

describe('Flow.generateRequestGroupFlow: real HAPI response (fixture 02)', () => {
  const PARENT_URL = 'http://example.org/fhir/PlanDefinition/ParentPlan'
  const ORDER_LAB = 'http://example.org/fhir/ActivityDefinition/OrderLab'
  const parentPlan: fhir4.PlanDefinition = {
    resourceType: 'PlanDefinition',
    id: 'ParentPlan',
    url: PARENT_URL,
    status: 'active',
    action: [
      {
        title: 'Child pathway',
        definitionCanonical: 'http://example.org/fhir/PlanDefinition/ChildPlan',
      },
      { title: 'Order lab', definitionCanonical: ORDER_LAB },
      {
        title: 'Missing activity',
        definitionCanonical:
          'http://example.org/fhir/ActivityDefinition/MissingActivity',
      },
    ],
  }
  const orderLabDefinition: fhir4.ActivityDefinition = {
    resourceType: 'ActivityDefinition',
    id: 'OrderLab',
    url: ORDER_LAB,
    title: 'Order lab',
    status: 'active',
  }
  const hapiResolver = {
    resolveCanonical: (canonical: string | undefined) =>
      canonical === ORDER_LAB ? orderLabDefinition : undefined,
  } as unknown as BrowserResolver

  it('shows the Order lab ActivityDefinition, inactive, when HAPI could not apply it', () => {
    const flow = new Flow(parentPlan, hapiResolver).generateRequestGroupFlow(
      nested,
      parentPlan
    )

    const action = flow.nodes!.find(
      (n) => n.id.startsWith('action-') && n.data.label === 'Order lab'
    )!
    const endNode = flow.nodes!.find(
      (n) => n.data.nodeContent?.resource === orderLabDefinition
    )
    expect(action.data.inactive).toBe(false)
    expect(endNode?.data.inactive).toBe(true)
    expect(
      flow.edges!.some(
        (e) => e.source === action.id && e.target === endNode!.id
      )
    ).toBe(true)
  })
})

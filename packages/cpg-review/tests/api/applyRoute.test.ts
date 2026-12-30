/**
 * @jest-environment node
 */
// helpers.tsx is a client module (React context); importing it from an API route breaks in Next.js
jest.mock('helpers', () => {
  throw new Error('API routes must not import client-only helpers')
})

import { POST } from '../../src/app/api/apply/route'
import {
  reasonCqlRuntimeError,
  reasonFhirPathSyntaxError,
  serverError,
} from '../fixtures/operation-outcome'

const originalDockerHost = process.env.CPG_REVIEW_DOCKER_HOST_INTERNAL

// Assigning undefined to process.env stores the string "undefined", so delete instead
const restoreDockerHost = () => {
  if (originalDockerHost == null) {
    delete process.env.CPG_REVIEW_DOCKER_HOST_INTERNAL
  } else {
    process.env.CPG_REVIEW_DOCKER_HOST_INTERNAL = originalDockerHost
  }
}

const makeRequest = (overrides = {}) =>
  ({
    json: async () => ({
      dataPayload: undefined,
      subjectPayload: 'Patient/example',
      cpgEngineEndpointPayload:
        'http://localhost:8080/fhir/PlanDefinition/$r5.apply',
      contentEndpointPayload: 'http://localhost:8080/fhir',
      txEndpointPayload: 'http://127.0.0.1:8080/fhir',
      dataEndpointPayload: 'http://localhost:8080/fhir',
      planDefinition: {
        resourceType: 'PlanDefinition',
        status: 'active',
      },
      questionnaire: undefined,
      ...overrides,
    }),
  } as any)

describe('apply route endpoint translation', () => {
  beforeEach(() => {
    process.env.CPG_REVIEW_DOCKER_HOST_INTERNAL = 'host.docker.internal'
    global.fetch = jest.fn()
  })

  afterEach(() => {
    restoreDockerHost()
    jest.restoreAllMocks()
  })

  it('uses Docker-reachable URLs for the engine fetch and embedded endpoint resources', async () => {
    ;(global.fetch as jest.Mock).mockResolvedValue(
      new Response(
        JSON.stringify({ resourceType: 'Bundle', type: 'collection' })
      )
    )

    await POST(makeRequest())

    expect(global.fetch).toHaveBeenCalledWith(
      'http://host.docker.internal:8080/fhir/PlanDefinition/$r5.apply',
      expect.objectContaining({ method: 'POST' })
    )

    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body)
    const endpointAddresses = body.parameter
      .filter(
        (parameter: any) => parameter.resource?.resourceType === 'Endpoint'
      )
      .map((parameter: any) => parameter.resource.address)

    expect(endpointAddresses).toEqual([
      'http://host.docker.internal:8080/fhir',
      'http://host.docker.internal:8080/fhir',
      'http://host.docker.internal:8080/fhir',
    ])
  })

  it('returns user-facing endpoint names in downstream error messages', async () => {
    ;(global.fetch as jest.Mock).mockResolvedValue(
      new Response(
        JSON.stringify({
          issue: [
            {
              diagnostics:
                'Unable to resolve http://host.docker.internal:8080/fhir',
            },
          ],
        }),
        { status: 400 }
      )
    )

    const response = await POST(makeRequest())
    const json = await response.json()

    expect(json.message).toContain('http://localhost:8080/fhir')
    expect(json.message).not.toContain('host.docker.internal')
  })
})

describe('apply route OperationOutcome error bodies', () => {
  beforeEach(() => {
    global.fetch = jest.fn()
  })

  afterEach(() => {
    restoreDockerHost()
    jest.restoreAllMocks()
  })

  it('returns a readable message and the OperationOutcome for an error body', async () => {
    ;(global.fetch as jest.Mock).mockResolvedValue(
      new Response(JSON.stringify(serverError), { status: 500 })
    )

    const response = await POST(makeRequest())
    const json = await response.json()

    expect(response.status).toBe(500)
    expect(json.message).toBe(
      `Error running $apply: ${serverError.issue[0].diagnostics}`
    )
    expect(json.message).not.toContain('resourceType')
    expect(json.outcome).toEqual(serverError)
  })

  it('translates Docker-internal hosts inside OperationOutcome diagnostics', async () => {
    process.env.CPG_REVIEW_DOCKER_HOST_INTERNAL = 'host.docker.internal'
    ;(global.fetch as jest.Mock).mockResolvedValue(
      new Response(
        JSON.stringify({
          resourceType: 'OperationOutcome',
          issue: [
            {
              severity: 'error',
              code: 'processing',
              diagnostics:
                'Unable to resolve http://host.docker.internal:8080/fhir',
            },
          ],
        }),
        { status: 422 }
      )
    )

    const response = await POST(makeRequest())
    const json = await response.json()

    expect(response.status).toBe(422)
    expect(json.message).toBe(
      'Error running $apply: Unable to resolve http://localhost:8080/fhir'
    )
    expect(json.outcome.issue[0].diagnostics).toBe(
      'Unable to resolve http://localhost:8080/fhir'
    )
  })
})

describe('apply route Reason engine error bodies', () => {
  beforeEach(() => {
    global.fetch = jest.fn()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it.each([
    ['a CQL runtime error', reasonCqlRuntimeError],
    ['a FHIRPath syntax error', reasonFhirPathSyntaxError],
  ])('returns the engine message for %s', async (_, body) => {
    ;(global.fetch as jest.Mock).mockResolvedValue(
      new Response(JSON.stringify(body), { status: 500 })
    )

    const response = await POST(makeRequest())
    const json = await response.json()

    expect(response.status).toBe(500)
    expect(json).toEqual({ message: `Error running $apply: ${body.message}` })
  })
})

describe('apply route OperationOutcome without issues', () => {
  beforeEach(() => {
    global.fetch = jest.fn()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('returns a placeholder message instead of failing', async () => {
    ;(global.fetch as jest.Mock).mockResolvedValue(
      new Response(JSON.stringify({ resourceType: 'OperationOutcome' }), {
        status: 500,
      })
    )

    const response = await POST(makeRequest())
    const json = await response.json()

    expect(response.status).toBe(500)
    expect(json.message).toBe('Error running $apply: no issue details')
  })
})

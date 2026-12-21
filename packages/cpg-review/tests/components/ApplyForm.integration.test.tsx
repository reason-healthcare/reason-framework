import React from 'react'
import { message } from 'antd'
import {
  render,
  screen,
  waitFor,
  fireEvent,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ApplyForm from 'components/apply-form/ApplyForm'
import serverError from '../fixtures/operation-outcome/06-http-500-operationoutcome.json'
import planLevelBundle from '../fixtures/operation-outcome/01-r5apply-bundle-plan-level-oo.json'

// Mock next/navigation and heavy child components to keep tests fast
jest.mock('components/apply-form/QuestionnaireRenderer', () => ({
  __esModule: true,
  default: () => <div>QuestionnaireRenderer</div>,
}))

jest.mock('helpers', () => ({
  is: {
    Bundle: jest.fn((v: any) => v?.resourceType === 'Bundle'),
    Parameters: jest.fn((v: any) => v?.resourceType === 'Parameters'),
    OperationOutcome: jest.fn(
      (v: any) => v?.resourceType === 'OperationOutcome'
    ),
    QuestionnaireResponse: jest.fn(
      (v: any) => v?.resourceType === 'QuestionnaireResponse'
    ),
    Questionnaire: jest.fn((v: any) => v?.resourceType === 'Questionnaire'),
    PlanDefinition: jest.fn(() => false),
    ActivityDefinition: jest.fn(() => false),
  },
  isMarkdown: jest.fn(() => false),
  formatMarkdown: jest.fn((v: string) => v),
  notEmpty: jest.fn((v: any) => v != null),
}))

jest.mock('page', () => ({}), { virtual: true })

jest.mock('api/apply/route', () => ({
  ApplyPayload: undefined, // type-only export, no runtime value needed
}))

jest.mock('utils/recentPatientsStore', () => ({
  addPatient: jest.fn(),
  renderPatientName: jest.fn((names: any[]) => names?.[0]?.family ?? 'Unknown'),
  getAllPatients: jest.fn(() => []),
  getPackageCatalog: jest.fn(() => []),
  getPatientIdFromBundleJson: jest.requireActual('utils/recentPatientsStore')
    .getPatientIdFromBundleJson,
  makeBundlePatientSummary: jest.requireActual('utils/recentPatientsStore')
    .makeBundlePatientSummary,
}))

jest.mock('utils/fhirClient', () => ({
  fhirClient: jest.fn(),
}))

import {
  addPatient,
  getAllPatients,
  getPackageCatalog,
} from 'utils/recentPatientsStore'
import { fhirClient } from 'utils/fhirClient'

const mockAddPatient = addPatient as jest.MockedFunction<typeof addPatient>
const mockGetAllPatients = getAllPatients as jest.MockedFunction<
  typeof getAllPatients
>
const mockGetPackageCatalog = getPackageCatalog as jest.MockedFunction<
  typeof getPackageCatalog
>
const mockFhirClient = fhirClient as jest.MockedFunction<typeof fhirClient>

const PLAN_DEF: fhir4.PlanDefinition = {
  resourceType: 'PlanDefinition',
  id: 'test-plan',
  status: 'active',
  url: 'http://example.com/PlanDefinition/test-plan',
}

const PACKAGE_ENTRY = {
  id: 'Test123',
  resourceType: 'Bundle' as const,
  name: 'Eve Pack [Bundle/Test123]',
  dob: undefined,
  gender: undefined,
  source: 'package' as const,
  resourceCount: 2,
  resourceTypes: ['Patient', 'Observation'],
  json: JSON.stringify({
    resourceType: 'Bundle',
    type: 'collection',
    entry: [
      {
        resource: {
          resourceType: 'Patient',
          id: 'pkg-1',
          name: [{ given: ['Eve'], family: 'Pack' }],
          birthDate: '1980-01-01',
          gender: 'female',
        },
      },
      {
        resource: {
          resourceType: 'Observation',
          id: 'obs-1',
          status: 'final',
          code: { text: 'Heart Rate' },
          subject: { reference: 'Patient/pkg-1' },
        },
      },
    ],
  }),
  addedAt: new Date().toISOString(),
}

function renderForm(extra?: Partial<React.ComponentProps<typeof ApplyForm>>) {
  const setRequestsBundle = jest.fn()
  const setContextReference = jest.fn()
  const setSidePanelView = jest.fn()

  return render(
    <ApplyForm
      resolver={undefined}
      planDefinition={PLAN_DEF}
      contentEndpoint={undefined}
      setRequestsBundle={setRequestsBundle}
      setContextReference={setContextReference}
      setSidePanelView={setSidePanelView}
      {...extra}
    />
  )
}

describe('FHIR Bundle Select replaces manual JSON entry', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    localStorage.clear()
    sessionStorage.clear()
    mockGetAllPatients.mockReturnValue([PACKAGE_ENTRY as any])
    mockGetPackageCatalog.mockReturnValue([PACKAGE_ENTRY as any])
  })

  it('does not render manual JSON controls and instead renders FHIR Bundle Select', async () => {
    renderForm()

    expect(
      screen.getByRole('heading', { name: /FHIR Bundle Select/i })
    ).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Search bundles')).toBeInTheDocument()
    expect(screen.queryByText(/Context Data/i)).not.toBeInTheDocument()
    expect(
      screen.queryByPlaceholderText('Patient/Patient-1')
    ).not.toBeInTheDocument()
  })
})

// ── Task 7.5: select patient via FHIR tab → subject updated ──────────────────
// FhirPatientSearchPanel is unit-tested separately; stub it here to keep the
// integration test focused on subject propagation rather than search UX.
jest.mock('components/apply-form/FhirPatientSearchPanel', () => ({
  __esModule: true,
  default: ({
    onPatientSelect,
  }: {
    onPatientSelect: (subject: string, summary: any) => void
  }) => (
    <button
      type="button"
      onClick={() =>
        onPatientSelect('Patient/fhir-pt', {
          id: 'fhir-pt',
          name: 'Alice Smith',
          dob: '1992-09-01',
          gender: 'female',
          source: 'endpoint',
          endpointUrl: 'http://localhost:8080/fhir',
          addedAt: new Date().toISOString(),
        })
      }
    >
      Select FHIR Patient
    </button>
  ),
}))

describe('Task 7.5 – FHIR tab patient selection updates subject', () => {
  const searchBundle: fhir4.Bundle = {
    resourceType: 'Bundle',
    type: 'searchset',
    entry: [
      {
        resource: {
          resourceType: 'Patient',
          id: 'fhir-pt',
          name: [{ given: ['Alice'], family: 'Smith' }],
          birthDate: '1992-09-01',
          gender: 'female',
        },
      },
    ],
  }

  beforeEach(() => {
    jest.clearAllMocks()
    localStorage.clear()
    sessionStorage.clear()
    mockGetAllPatients.mockReturnValue([])
  })

  it('sets subject to Patient/<id> after selecting a result from the FHIR search panel', async () => {
    renderForm()

    // Switch to FHIR tab (it's enabled because Data Endpoint field defaults to http://localhost:8080/fhir)
    await userEvent.click(screen.getByText('FHIR Data Endpoint'))

    // Use the stub to select a patient
    await userEvent.click(
      screen.getByRole('button', { name: /select fhir patient/i })
    )

    await waitFor(() => {
      const preview = screen.getByTestId('selected-patient-preview')
      expect(preview).toBeInTheDocument()
      expect(
        within(preview).getAllByText('Alice Smith').length
      ).toBeGreaterThan(0)
      expect(within(preview).getByText(/from fhir server/i)).toBeInTheDocument()
    })
  })
})

describe('Package bundle recent selection integration', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    localStorage.clear()
    sessionStorage.clear()
    mockGetAllPatients.mockReturnValue([PACKAGE_ENTRY as any])
    mockGetPackageCatalog.mockReturnValue([PACKAGE_ENTRY as any])
  })

  it('selects package bundle from Recent tab and shows preview/raw JSON from selected bundle', async () => {
    renderForm()

    await userEvent.click(screen.getByText('Recent'))
    expect(screen.getByText('Eve Pack [Bundle/Test123]')).toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', {
        name: /select eve pack \[bundle\/test123\]/i,
      })
    )

    await waitFor(() => {
      expect(screen.getByTestId('selected-patient-preview')).toBeInTheDocument()
    })

    await userEvent.click(screen.getByRole('tab', { name: /raw json/i }))

    await waitFor(() => {
      expect(
        screen.getByText(/"resourceType": "Observation"/)
      ).toBeInTheDocument()
    })
  })

  it('browses and selects package bundles from the FHIR Bundle Select tab', async () => {
    renderForm()

    expect(
      screen.getByRole('heading', { name: /FHIR Bundle Select/i })
    ).toBeInTheDocument()
    expect(screen.getByText('Eve Pack [Bundle/Test123]')).toBeInTheDocument()

    await userEvent.type(
      screen.getByPlaceholderText('Search bundles'),
      'Eve Pack'
    )
    await userEvent.click(
      screen.getByRole('button', {
        name: /select eve pack \[bundle\/test123\]/i,
      })
    )

    await waitFor(() => {
      expect(screen.getByTestId('selected-patient-preview')).toBeInTheDocument()
    })
  })

  it('surfaces apply API errors returned by the server', async () => {
    const originalFetch = global.fetch
    const messageErrorSpy = jest.fn()
    const useMessageSpy = jest
      .spyOn(message, 'useMessage')
      .mockReturnValue([
        { error: messageErrorSpy },
        <div key="message-holder" />,
      ] as unknown as ReturnType<typeof message.useMessage>)
    const consoleErrorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(jest.fn())
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({
        message:
          'Problem reaching CPG Engine endpoint http://127.0.0.1:8080/fhir/PlanDefinition/$r5.apply: fetch failed. Cause: connect ECONNREFUSED 127.0.0.1:8080',
      }),
    }) as typeof fetch

    try {
      renderForm()

      await userEvent.click(
        screen.getByRole('button', {
          name: /select eve pack \[bundle\/test123\]/i,
        })
      )

      await userEvent.click(screen.getByRole('button', { name: /^apply$/i }))

      await waitFor(() => {
        expect(messageErrorSpy).toHaveBeenCalledWith(
          'Problem reaching CPG Engine endpoint http://127.0.0.1:8080/fhir/PlanDefinition/$r5.apply: fetch failed. Cause: connect ECONNREFUSED 127.0.0.1:8080'
        )
      })
    } finally {
      global.fetch = originalFetch
      useMessageSpy.mockRestore()
      consoleErrorSpy.mockRestore()
    }
  })

  it('shows a persistent alert listing OperationOutcome issues from a failed apply', async () => {
    const originalFetch = global.fetch
    const messageErrorSpy = jest.fn()
    const useMessageSpy = jest
      .spyOn(message, 'useMessage')
      .mockReturnValue([
        { error: messageErrorSpy },
        <div key="message-holder" />,
      ] as unknown as ReturnType<typeof message.useMessage>)
    const consoleErrorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(jest.fn())
    const outcome = {
      ...serverError,
      issue: [
        ...serverError.issue,
        { severity: 'error', code: 'exception', diagnostics: 'Second problem' },
      ],
    }
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({
        message: 'Error running $apply: long combined message',
        outcome,
      }),
    }) as typeof fetch

    try {
      renderForm()

      await userEvent.click(
        screen.getByRole('button', {
          name: /select eve pack \[bundle\/test123\]/i,
        })
      )
      await userEvent.click(screen.getByRole('button', { name: /^apply$/i }))

      await waitFor(() => {
        expect(messageErrorSpy).toHaveBeenCalledWith(
          `$apply failed: ${serverError.issue[0].diagnostics} (+1 more)`
        )
      })

      const alert = screen.getByRole('alert')
      expect(within(alert).getByText('$apply failed')).toBeInTheDocument()
      expect(
        within(alert).getByText(serverError.issue[0].diagnostics)
      ).toBeInTheDocument()
      expect(within(alert).getByText('Second problem')).toBeInTheDocument()

      await userEvent.click(
        within(alert).getByRole('button', { name: /close/i })
      )
      await waitFor(() => {
        expect(screen.queryByText('Second problem')).not.toBeInTheDocument()
      })
    } finally {
      global.fetch = originalFetch
      useMessageSpy.mockRestore()
      consoleErrorSpy.mockRestore()
    }
  })

  it('warns when a successful apply reports OperationOutcome issues', async () => {
    const originalFetch = global.fetch
    const messageWarningSpy = jest.fn()
    const useMessageSpy = jest
      .spyOn(message, 'useMessage')
      .mockReturnValue([
        { error: jest.fn(), warning: messageWarningSpy },
        <div key="message-holder" />,
      ] as unknown as ReturnType<typeof message.useMessage>)
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => planLevelBundle,
    }) as typeof fetch
    const setSidePanelView = jest.fn()

    try {
      renderForm({ setSidePanelView })

      await userEvent.click(
        screen.getByRole('button', {
          name: /select eve pack \[bundle\/test123\]/i,
        })
      )
      await userEvent.click(screen.getByRole('button', { name: /^apply$/i }))

      await waitFor(() => {
        expect(messageWarningSpy).toHaveBeenCalledWith('Applied with 2 issues')
      })
      expect(
        await screen.findByText('Applied with 2 issues')
      ).toBeInTheDocument()
      expect(screen.queryByText('Applied!')).not.toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'View issues' }))
      expect(setSidePanelView).toHaveBeenCalledWith('issues')
    } finally {
      global.fetch = originalFetch
      useMessageSpy.mockRestore()
    }
  })
})

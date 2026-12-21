import React from 'react'
import { render, screen } from '@testing-library/react'
import QuestionnaireRenderer from 'components/apply-form/QuestionnaireRenderer'
import requestAndQr from '../fixtures/operation-outcome/03-r5apply-bundle-request-and-qr-oo.json'

jest.mock('@aehrc/smart-forms-renderer', () => ({
  __esModule: true,
  BaseRenderer: () => <div data-testid="base-renderer" />,
  RendererThemeProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  getResponse: jest.fn(),
  useBuildForm: jest.fn(() => false),
  useRendererQueryClient: jest.fn(() => ({})),
}))

jest.mock('@tanstack/react-query', () => ({
  __esModule: true,
  QueryClientProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}))

const questionnaire = requestAndQr.entry[3].resource as fhir4.Questionnaire
const responseWithIssues = requestAndQr.entry[4]
  .resource as fhir4.QuestionnaireResponse

const renderQuestionnaire = (response: fhir4.QuestionnaireResponse) =>
  render(
    <QuestionnaireRenderer
      questionnaire={questionnaire}
      questionnaireResponseServer={response}
      onSubmitQuestionnaire={jest.fn()}
      setCurrentStep={jest.fn()}
      isApplying={false}
    />
  )

describe('QuestionnaireRenderer prefill issues', () => {
  it('warns above the form when the response has populate issues', () => {
    renderQuestionnaire(responseWithIssues)

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent("Some answers couldn't be prefilled")
    expect(alert).toHaveTextContent(/check blank answers/i)
    expect(alert).toHaveTextContent(/Most Recent A1c/)
    expect(screen.getByTestId('base-renderer')).toBeInTheDocument()
  })

  it('shows no alert when the response has no issues', () => {
    const { extension, contained, ...cleanResponse } = responseWithIssues
    renderQuestionnaire(cleanResponse)

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

import { render, screen, within } from '@testing-library/react'
import IssueList from 'components/IssueList'
import severityMix from '../fixtures/operation-outcome/10-spec-allowed-severity-mix-oo.json'

const issues = severityMix.issue as fhir4.OperationOutcomeIssue[]

describe('IssueList', () => {
  it('renders one list item per issue with a text severity label', () => {
    render(<IssueList issues={issues} />)

    const items = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(within(items[0]).getByText('Fatal')).toBeInTheDocument()
    expect(within(items[1]).getByText('Error')).toBeInTheDocument()
    expect(within(items[2]).getByText('Warning')).toBeInTheDocument()
    expect(within(items[3]).getByText('Information')).toBeInTheDocument()
  })

  it('shows diagnostics, falling back to details text and then the issue code', () => {
    render(
      <IssueList
        issues={[
          { severity: 'error', code: 'exception', diagnostics: 'Diag text' },
          {
            severity: 'warning',
            code: 'not-found',
            details: { text: 'Detail text' },
          },
          { severity: 'information', code: 'informational' },
        ]}
      />
    )

    expect(screen.getByText('Diag text')).toBeInTheDocument()
    expect(screen.getByText('Detail text')).toBeInTheDocument()
    expect(screen.getByText('informational')).toBeInTheDocument()
  })

  it('shows details text alongside diagnostics, and the expression location', () => {
    render(<IssueList issues={[issues[1]]} />)

    expect(
      screen.getByText('Expected CodeableConcept, got String')
    ).toBeInTheDocument()
    expect(
      screen.getByText('Expression returned an unexpected type')
    ).toBeInTheDocument()
    expect(
      screen.getByText('RequestGroup.action[0].description')
    ).toBeInTheDocument()
  })
})

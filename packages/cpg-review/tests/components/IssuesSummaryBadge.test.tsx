import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import IssuesSummaryBadge from 'components/IssuesSummaryBadge'
import { collectOperationOutcomes } from 'utils/operationOutcome'
import nested from '../fixtures/operation-outcome/02-r5apply-bundle-nested-oo.json'

describe('IssuesSummaryBadge', () => {
  it('renders nothing when there are no outcomes', () => {
    const { container } = render(
      <IssuesSummaryBadge outcomes={[]} onClick={jest.fn()} />
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('shows the issue count and worst severity, and opens the issues view on click', async () => {
    const onClick = jest.fn()
    render(
      <IssuesSummaryBadge
        outcomes={collectOperationOutcomes(nested as fhir4.Bundle)}
        onClick={onClick}
      />
    )

    const button = screen.getByRole('button', {
      name: '3 issues, highest severity Error',
    })
    expect(button).toHaveTextContent('3 issues')

    await userEvent.click(button)
    expect(onClick).toHaveBeenCalled()
  })

  it('uses the singular for one issue', () => {
    render(
      <IssuesSummaryBadge
        outcomes={[
          {
            owner: { resourceType: 'Basic', id: 'b', code: {} },
            outcome: {
              resourceType: 'OperationOutcome',
              issue: [{ severity: 'warning', code: 'not-found' }],
            },
          },
        ]}
        onClick={jest.fn()}
      />
    )
    expect(
      screen.getByRole('button', { name: '1 issue, highest severity Warning' })
    ).toBeInTheDocument()
  })
})

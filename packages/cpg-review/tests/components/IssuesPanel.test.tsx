import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import IssuesPanel from 'components/IssuesPanel'
import { collectOperationOutcomes } from 'utils/operationOutcome'
import {
  nested,
  questionnaireResponse,
  request as requestBundle,
} from '../fixtures/operation-outcome'

describe('IssuesPanel', () => {
  it('explains that results may be incomplete and groups issues by owner', () => {
    render(
      <IssuesPanel
        outcomes={collectOperationOutcomes(nested)}
        onShowInGraph={jest.fn()}
      />
    )

    expect(
      screen.getByRole('heading', { name: 'Apply issues' })
    ).toBeInTheDocument()
    expect(
      screen.getByText(/recommendations may be incomplete/i)
    ).toBeInTheDocument()

    const parent = screen.getByRole('region', { name: 'Plan: ParentPlan' })
    expect(within(parent).getAllByRole('listitem')).toHaveLength(2)
    const child = screen.getByRole('region', { name: 'Plan: ChildPlan' })
    expect(within(child).getAllByRole('listitem')).toHaveLength(1)
  })

  it('offers "Show in graph" only for request resources', async () => {
    const onShowInGraph = jest.fn()
    // A ServiceRequest from $apply and a QuestionnaireResponse from $populate
    const outcomes = [
      ...collectOperationOutcomes(requestBundle),
      ...collectOperationOutcomes(questionnaireResponse),
    ]
    render(<IssuesPanel outcomes={outcomes} onShowInGraph={onShowInGraph} />)

    const request = screen.getByRole('region', {
      name: 'ServiceRequest/Referral',
    })
    await userEvent.click(
      within(request).getByRole('button', { name: /show in graph/i })
    )
    expect(onShowInGraph).toHaveBeenCalledWith(outcomes[0].owner)

    const response = screen.getByRole('region', {
      name: 'Questionnaire response',
    })
    expect(
      within(response).queryByRole('button', { name: /show in graph/i })
    ).not.toBeInTheDocument()
  })

  it('shows an empty state when there are no issues', () => {
    render(<IssuesPanel outcomes={[]} onShowInGraph={jest.fn()} />)
    expect(screen.getByText(/no issues reported/i)).toBeInTheDocument()
  })
})

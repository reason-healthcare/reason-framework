import { render, screen } from '@testing-library/react'
import { ReactFlowProvider } from 'reactflow'
import ContentNode from 'components/flow-display/ContentNode'
import { OperationOutcomesContext } from 'components/OperationOutcomesContext'
import { collectOperationOutcomes } from 'utils/operationOutcome'
import { findResource, planLevel, request } from '../fixtures/operation-outcome'
import { NodeProps } from '@/types/NodeProps'

const referral = findResource<fhir4.ServiceRequest>(
  request,
  'ServiceRequest',
  'Referral'
)
// Created by an apply that reported no issues on the request itself
const screening = findResource<fhir4.ServiceRequest>(
  planLevel,
  'ServiceRequest',
  'OrderScreening'
)

const renderNode = (
  resource: NodeProps['data']['nodeContent']['resource'],
  outcomes = collectOperationOutcomes(request)
) =>
  render(
    <ReactFlowProvider>
      <OperationOutcomesContext.Provider value={outcomes}>
        <ContentNode
          id="node"
          data={{
            label: 'node',
            handle: ['target'],
            nodeContent: { resource },
            isExpandable: false,
            isSelected: false,
            inactive: false,
            setNodeToExpand: jest.fn(),
            setSelectedNode: jest.fn(),
          }}
        />
      </OperationOutcomesContext.Provider>
    </ReactFlowProvider>
  )

describe('ContentNode issue marker', () => {
  it('marks nodes whose resource has OperationOutcome issues', () => {
    renderNode(referral)
    expect(
      screen.getByRole('img', { name: '1 issue, highest severity Error' })
    ).toBeInTheDocument()
  })

  it('does not mark nodes without issues', () => {
    renderNode(screening)
    expect(screen.queryByRole('img', { name: /issue/ })).not.toBeInTheDocument()
  })

  it('does not mark nodes when no outcomes are provided', () => {
    renderNode(referral, [])
    expect(screen.queryByRole('img', { name: /issue/ })).not.toBeInTheDocument()
  })
})

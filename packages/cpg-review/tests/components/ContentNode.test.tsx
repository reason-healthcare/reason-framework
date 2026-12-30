import { render, screen } from '@testing-library/react'
import { ReactFlowProvider } from 'reactflow'
import ContentNode from 'components/flow-display/ContentNode'
import { findResource, planLevel, request } from '../fixtures/operation-outcome'
import { NodeProps } from '@/types/NodeProps'

// The graph passes RequestGroup actions as node content; NodeContent's type doesn't list them
const childPathway = {
  title: 'Child pathway',
  resource: { reference: 'RequestGroup/ChildPlan' },
} as fhir4.RequestGroupAction as unknown as fhir4.PlanDefinitionAction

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

const renderNode = (resource: NodeProps['data']['nodeContent']['resource']) =>
  render(
    <ReactFlowProvider>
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

  it('does not mark an action, even one that references a nested RequestGroup', () => {
    renderNode(childPathway)
    expect(screen.queryByRole('img', { name: /issue/ })).not.toBeInTheDocument()
  })
})

import { render, screen } from '@testing-library/react'
import { ReactFlowProvider } from 'reactflow'
import ContentNode from 'components/flow-display/ContentNode'
import { OperationOutcomesContext } from 'components/OperationOutcomesContext'
import { collectOperationOutcomes } from 'utils/operationOutcome'
import requestAndQr from '../fixtures/operation-outcome/03-r5apply-bundle-request-and-qr-oo.json'
import { NodeProps } from '@/types/NodeProps'

const serviceRequest = requestAndQr.entry[1].resource as fhir4.ServiceRequest
const task = requestAndQr.entry[2].resource as fhir4.Task

const renderNode = (
  resource: NodeProps['data']['nodeContent']['resource'],
  outcomes = collectOperationOutcomes(requestAndQr as fhir4.Bundle)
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
    renderNode(serviceRequest)
    expect(
      screen.getByRole('img', { name: '1 issue, highest severity Error' })
    ).toBeInTheDocument()
  })

  it('does not mark nodes without issues', () => {
    renderNode(task)
    expect(screen.queryByRole('img', { name: /issue/ })).not.toBeInTheDocument()
  })

  it('does not mark nodes when no outcomes are provided', () => {
    renderNode(serviceRequest, [])
    expect(screen.queryByRole('img', { name: /issue/ })).not.toBeInTheDocument()
  })
})

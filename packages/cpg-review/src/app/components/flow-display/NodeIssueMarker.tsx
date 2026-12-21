import { Tooltip } from 'antd'
import { SEVERITY_DISPLAY } from 'components/IssueList'
import { highestSeverity } from 'utils/operationOutcome'

interface NodeIssueMarkerProps {
  issues: fhir4.OperationOutcomeIssue[]
}

/** Corner marker on a graph node whose resource has OperationOutcome issues */
const NodeIssueMarker = ({ issues }: NodeIssueMarkerProps) => {
  const severity = highestSeverity(issues)
  if (severity == null) {
    return null
  }
  const { label, icon } = SEVERITY_DISPLAY[severity]
  const countText = `${issues.length} ${
    issues.length === 1 ? 'issue' : 'issues'
  }`
  return (
    <Tooltip title={`${countText}. Select the node to see details.`}>
      <span
        role="img"
        aria-label={`${countText}, highest severity ${label}`}
        className={`node-issue-marker issues-badge-${severity}`}
      >
        {icon}
      </span>
    </Tooltip>
  )
}

export default NodeIssueMarker

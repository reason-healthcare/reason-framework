import { Alert } from 'antd'
import IssueList from './IssueList'
import { highestSeverity } from 'utils/operationOutcome'

const ALERT_TYPE = {
  fatal: 'error',
  error: 'error',
  warning: 'warning',
  information: 'info',
} as const

interface ResourceIssuesAlertProps {
  issues: fhir4.OperationOutcomeIssue[]
  title: string
  note?: string
  className?: string
}

/** Alert listing OperationOutcome issues, typed by the worst severity */
const ResourceIssuesAlert = ({
  issues,
  title,
  note,
  className,
}: ResourceIssuesAlertProps) => {
  const severity = highestSeverity(issues)
  if (severity == null) {
    return null
  }
  return (
    <Alert
      className={className}
      type={ALERT_TYPE[severity]}
      showIcon
      message={title}
      description={
        <>
          {note != null && <p className="issue-alert-note">{note}</p>}
          <IssueList issues={issues} />
        </>
      }
    />
  )
}

export const issueCountText = (count: number) =>
  `${count} ${count === 1 ? 'issue' : 'issues'}`

export default ResourceIssuesAlert

import { Tag } from 'antd'
import {
  CloseCircleFilled,
  ExclamationCircleFilled,
  InfoCircleFilled,
  StopFilled,
} from '@ant-design/icons'
import '@/styles/issueList.css'

type Severity = fhir4.OperationOutcomeIssue['severity']

export const SEVERITY_DISPLAY: Record<
  Severity,
  { label: string; color: string; icon: React.ReactNode }
> = {
  fatal: { label: 'Fatal', color: 'error', icon: <StopFilled /> },
  error: { label: 'Error', color: 'error', icon: <CloseCircleFilled /> },
  warning: {
    label: 'Warning',
    color: 'warning',
    icon: <ExclamationCircleFilled />,
  },
  information: {
    label: 'Information',
    color: 'processing',
    icon: <InfoCircleFilled />,
  },
}

interface IssueListProps {
  issues: fhir4.OperationOutcomeIssue[]
}

/** Renders OperationOutcome issues with a text + icon severity label */
const IssueList = ({ issues }: IssueListProps) => (
  <ul className="issue-list">
    {issues.map((issue, index) => {
      const { label, color, icon } = SEVERITY_DISPLAY[issue.severity]
      const primaryText = issue.diagnostics ?? issue.details?.text ?? issue.code
      const secondaryText =
        issue.diagnostics != null ? issue.details?.text : undefined
      return (
        <li className="issue-list-item" key={index}>
          <Tag color={color} icon={icon} className="issue-severity">
            {label}
          </Tag>
          <div className="issue-body">
            <p className="issue-text">{primaryText}</p>
            {secondaryText != null && (
              <p className="issue-secondary">{secondaryText}</p>
            )}
            {issue.expression?.map((expression) => (
              <code className="issue-expression" key={expression}>
                {expression}
              </code>
            ))}
          </div>
        </li>
      )
    })}
  </ul>
)

export default IssueList

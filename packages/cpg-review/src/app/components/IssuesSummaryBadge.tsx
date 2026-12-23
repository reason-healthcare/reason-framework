import {
  CollectedOperationOutcome,
  summarizeOperationOutcomes,
} from 'utils/operationOutcome'
import { SEVERITY_DISPLAY } from './IssueList'
import '@/styles/issueList.css'

interface IssuesSummaryBadgeProps {
  outcomes: CollectedOperationOutcome[]
  onClick: () => void
}

/** Header badge summarising OperationOutcome issues reported by $apply */
const IssuesSummaryBadge = ({ outcomes, onClick }: IssuesSummaryBadgeProps) => {
  const { issueCount, severity } = summarizeOperationOutcomes(outcomes)
  if (issueCount === 0 || severity == null) {
    return null
  }
  const { label, icon } = SEVERITY_DISPLAY[severity]
  const countText = `${issueCount} ${issueCount === 1 ? 'issue' : 'issues'}`

  return (
    <button
      type="button"
      className={`issues-badge issues-badge-${severity}`}
      aria-label={`${countText}, highest severity ${label}`}
      onClick={onClick}
    >
      {icon}
      <span>{countText}</span>
    </button>
  )
}

export default IssuesSummaryBadge

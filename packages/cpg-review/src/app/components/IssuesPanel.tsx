import { useId } from 'react'
import {
  CollectedOperationOutcome,
  describeOutcomeOwner,
  getIssues,
} from 'utils/operationOutcome'
import IssueList from './IssueList'
import '@/styles/issueList.css'

interface IssuesPanelProps {
  outcomes: CollectedOperationOutcome[]
  onShowInGraph: (owner: fhir4.FhirResource) => void
}

const groupByOwner = (outcomes: CollectedOperationOutcome[]) => {
  const groups = new Map<fhir4.FhirResource, fhir4.OperationOutcomeIssue[]>()
  outcomes.forEach(({ owner, outcome }) => {
    groups.set(owner, [...(groups.get(owner) ?? []), ...getIssues(outcome)])
  })
  return Array.from(groups.entries())
}

/** Side panel listing OperationOutcome issues from $apply, grouped by owning resource */
const IssuesPanel = ({ outcomes, onShowInGraph }: IssuesPanelProps) => {
  const idPrefix = useId()
  const groups = groupByOwner(outcomes)

  return (
    <div className="issues-panel">
      <h2>Apply issues</h2>
      {groups.length === 0 ? (
        <p>No issues reported.</p>
      ) : (
        <>
          <p className="issues-panel-intro">
            The engine reported problems while applying this plan.
            Recommendations may be incomplete.
          </p>
          {groups.map(([owner, issues], index) => {
            const { kind, label } = describeOutcomeOwner(owner)
            const headingId = `${idPrefix}-owner-${index}`
            return (
              <section
                key={headingId}
                className="issues-panel-group"
                aria-labelledby={headingId}
              >
                <div className="issues-panel-group-header">
                  <h3 id={headingId}>{label}</h3>
                  {kind === 'request' && (
                    <button
                      type="button"
                      className="button-simple"
                      onClick={() => onShowInGraph(owner)}
                    >
                      Show in graph
                    </button>
                  )}
                </div>
                <IssueList issues={issues} />
              </section>
            )
          })}
        </>
      )}
    </div>
  )
}

export default IssuesPanel

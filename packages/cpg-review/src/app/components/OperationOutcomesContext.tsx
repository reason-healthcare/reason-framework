import { createContext, useContext } from 'react'
import { CollectedOperationOutcome } from 'utils/operationOutcome'

/** OperationOutcomes collected from the current $apply result */
export const OperationOutcomesContext = createContext<
  CollectedOperationOutcome[]
>([])

export const useOperationOutcomes = () => useContext(OperationOutcomesContext)

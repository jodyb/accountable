// Who added a record and who last changed it, at the end of its About panel (R43, D10).
import type { Person } from '../lib/api'
import { stampDate } from '../lib/format'

type Authored = {
  created_at: string
  created_by: Person
  updated_at: string
  updated_by: Person
}

export function AddedBy({ record }: { record: Authored }) {
  // Added and changed match until someone saves the record again (C17).
  const changed = record.updated_at !== record.created_at
  return (
    <div className="added-by">
      <p>
        Added by {record.created_by.name} on {stampDate(record.created_at)}
      </p>
      {changed && (
        <p>
          Last changed by {record.updated_by.name} on {stampDate(record.updated_at)}
        </p>
      )}
    </div>
  )
}

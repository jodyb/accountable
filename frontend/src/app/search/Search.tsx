// The top bar's search box (R45, R46, D11): an ARIA combobox over the server's results,
// grouped by kind. Built by hand; no library.
import { Building2, DollarSign, Search as SearchIcon } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { useNavigate } from 'react-router'
import { STAGE_COLOR } from '../../features/deals/stages'
import type { SearchResults } from '../../lib/api'
import { money } from '../../lib/format'
import { Avatar } from '../../ui/Badge'
import { highlight } from './highlight'
import { useSearch } from './useSearch'
import './search.css'

type Option = {
  key: string
  to: string
  name: string
  line: string
  icon: ReactNode
}

type Group = { label: string; options: Option[] }

const joined = (parts: (string | null | undefined)[], between: string) =>
  parts.filter(Boolean).join(between)

function groupsOf(results: SearchResults): Group[] {
  const groups: Group[] = [
    {
      label: 'Organizations',
      options: results.organizations.map((o) => ({
        key: `organization-${o.id}`,
        to: `/organizations/${o.id}`,
        name: o.name,
        line: o.industry ?? '',
        icon: (
          <span className="sr-icon">
            <Building2 size={16} strokeWidth={2} aria-hidden />
          </span>
        ),
      })),
    },
    {
      label: 'Contacts',
      options: results.contacts.map((c) => ({
        key: `contact-${c.id}`,
        to: `/contacts/${c.id}`,
        name: c.name,
        line: joined([c.job_title, c.organization_name], ' at '),
        icon: <Avatar name={c.name} />,
      })),
    },
    {
      label: 'Deals',
      options: results.deals.map((d) => ({
        key: `deal-${d.id}`,
        to: `/deals/${d.id}`,
        name: d.name,
        line: joined([d.organization_name, d.stage, money(d.value_cents)], ' · '),
        icon: (
          <span
            className="sr-icon"
            style={{ background: STAGE_COLOR[d.stage].bg, color: STAGE_COLOR[d.stage].fg }}
          >
            <DollarSign size={16} strokeWidth={2} aria-hidden />
          </span>
        ),
      })),
    },
  ]
  return groups.filter((g) => g.options.length > 0)
}

function Name({ name, text }: { name: string; text: string }) {
  const { before, match, after } = highlight(name, text)
  return (
    <span className="sr-name">
      {before}
      {match && <b>{match}</b>}
      {after}
    </span>
  )
}

/** Typing `/` anywhere outside a text field puts the cursor in the box. */
function useSlashToFocus(input: React.RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      event.preventDefault()
      input.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [input])
}

/** A click anywhere outside the search closes its list. */
function useOutsideClick(box: React.RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    function onDown(event: MouseEvent) {
      if (!box.current?.contains(event.target as Node)) close()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [box, close])
}

export function Search() {
  const navigate = useNavigate()
  const listId = useId()
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const { data, isError, isPlaceholderData, q, enabled } = useSearch(text)

  const groups = useMemo(() => (data ? groupsOf(data) : []), [data])
  const options = groups.flatMap((g) => g.options)
  // Each group's first option's place in the whole list, for the arrow keys.
  const starts = groups.map((_, gi) =>
    groups.slice(0, gi).reduce((n, g) => n + g.options.length, 0),
  )
  const close = useCallback(() => setOpen(false), [])
  useSlashToFocus(input)
  useOutsideClick(box, close)

  const showList = open && text.trim().length >= 2 && enabled && (isError || data !== undefined)
  const optionId = (i: number) => `${listId}-option-${i}`

  function choose(option: Option) {
    navigate(option.to)
    setText('')
    setOpen(false)
    setActive(-1)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      setOpen(false)
      return
    }
    if (!showList || options.length === 0) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((i) => (i + step + options.length) % options.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(options[Math.max(active, 0)])
    }
  }

  return (
    <div className="search" ref={box}>
      <div className="search-box">
        <SearchIcon size={16} strokeWidth={2} aria-hidden />
        <input
          ref={input}
          type="search"
          role="combobox"
          aria-label="Search"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
          placeholder="Search organizations, contacts and deals"
          autoComplete="off"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setOpen(true)
            setActive(-1)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
      </div>
      <div className="search-results" hidden={!showList} aria-busy={isPlaceholderData}>
        {isError ? (
          <p className="sr-message" role="status">
            Couldn't search. Try again.
          </p>
        ) : options.length === 0 && !isPlaceholderData ? (
          <p className="sr-message" role="status">
            No matches for “{q}”.
          </p>
        ) : null}
        <div role="listbox" id={listId} aria-label="Search results">
          {groups.map((group, gi) => (
            <div role="group" key={group.label} aria-labelledby={`${listId}-${group.label}`}>
              <div className="sr-group" id={`${listId}-${group.label}`}>
                {group.label}
              </div>
              {group.options.map((option, oi) => {
                const i = starts[gi] + oi
                return (
                  <div
                    key={option.key}
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === active}
                    className="sr-option"
                    onMouseDown={(e) => e.preventDefault()} // keep focus in the box
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(option)}
                    // Focus stays in the box, but a screen reader can still focus an option.
                    tabIndex={-1}
                    onKeyDown={(e) => e.key === 'Enter' && choose(option)}
                  >
                    {option.icon}
                    <span className="sr-text">
                      <Name name={option.name} text={q} />
                      {option.line && <span className="sr-line">{option.line}</span>}
                    </span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

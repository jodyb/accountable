// The "Dark mode" switch at the bottom of the sidebar (R35). A native button, so Space
// and Enter work without extra code.
import { Moon } from 'lucide-react'
import { useMode } from '../theme/mode'

export function ModeSwitch() {
  const [mode, setMode] = useMode()
  const dark = mode === 'dark'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      className="mode-switch"
      data-mode-switch
      onClick={() => setMode(dark ? 'light' : 'dark')}
    >
      <Moon size={16} strokeWidth={2} aria-hidden />
      Dark mode
      <span className="ms-track" aria-hidden>
        <span className="ms-knob" />
      </span>
    </button>
  )
}

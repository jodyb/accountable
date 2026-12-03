// The user menu (R47, D11): a circle with the person's initials that opens their name and
// email, the theme choice and Sign out. Radix Dropdown Menu gives the keyboard and focus.
import * as Menu from '@radix-ui/react-dropdown-menu'
import { Check, LogOut, Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useAuth } from '../../auth/AuthProvider'
import type { SessionUser } from '../../auth/session'
import { useMe } from '../../auth/useMe'
import { useTheme, type ThemeChoice } from '../../theme/mode'
import { initials } from './initials'
import './menu.css'

const CHOICES: { value: ThemeChoice; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

/** The name C15 gives, from the session, until the backend's answer arrives. */
function nameFromSession(user: SessionUser | null): string {
  const display = user?.user_metadata?.display_name
  if (typeof display === 'string' && display.trim()) return display.trim()
  return user?.email?.split('@')[0] ?? ''
}

export function UserMenu() {
  const { user, signOut } = useAuth()
  const { data: me } = useMe()
  const [choice, setChoice] = useTheme()
  const name = me?.name ?? nameFromSession(user)
  const email = me?.email ?? user?.email ?? ''

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className="user-button" aria-label={name || 'Your account'}>
        {initials(name)}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="user-menu" align="end" sideOffset={8}>
          <div className="um-who">
            <div className="um-name">{name}</div>
            {email && <div className="um-email">{email}</div>}
          </div>
          <Menu.Group className="um-group">
            <Menu.Label className="um-label">Theme</Menu.Label>
            <Menu.RadioGroup
              value={choice}
              onValueChange={(value) => setChoice(value as ThemeChoice)}
            >
              {CHOICES.map(({ value, label, icon: Icon }) => (
                <Menu.RadioItem key={value} value={value} className="um-item">
                  <Icon size={16} strokeWidth={2} aria-hidden />
                  {label}
                  <Menu.ItemIndicator className="um-check">
                    <Check size={16} strokeWidth={2} aria-hidden />
                  </Menu.ItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Group>
          <Menu.Group className="um-group">
            <Menu.Item className="um-item" onSelect={() => void signOut()}>
              <LogOut size={16} strokeWidth={2} aria-hidden />
              Sign out
            </Menu.Item>
          </Menu.Group>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}

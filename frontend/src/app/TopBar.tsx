// The bar above every page's content: search on the left, the user menu on the right (R44, D11).
import { UserMenu } from './menu/UserMenu'
import { Search } from './search/Search'

export function TopBar() {
  return (
    <div className="topbar">
      <Search />
      <UserMenu />
    </div>
  )
}

import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Search, Settings, Upload, Video, X } from 'lucide-react';
import { useDebounce } from '../../hooks/useDebounce';
import { Avatar } from '../ui/Avatar';

const DESKTOP_NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/trending', label: 'Trending' },
  { to: '/subscriptions', label: 'Subscriptions' },
  { to: '/library', label: 'Library' },
] as const;

export interface TopNavUser {
  id: string;
  displayName: string;
  avatarUrl?: string | null;
}

interface TopNavProps {
  user?: TopNavUser | null;
  onSignOut?: () => void;
}

export function TopNav({ user = null, onSignOut }: TopNavProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchValue, setSearchValue] = useState<string>(() => {
    const params = new URLSearchParams(location.search);
    return params.get('q') ?? '';
  });
  const [isTypingSearch, setIsTypingSearch] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const debouncedSearch = useDebounce(searchValue, 300);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const urlQuery = params.get('q') ?? '';
    setSearchValue(urlQuery);
    setIsTypingSearch(false);
  }, [location.search]);

  useEffect(() => {
    if (!isTypingSearch || location.pathname !== '/') return;

    const params = new URLSearchParams(location.search);
    const currentUrlQuery = params.get('q') ?? '';
    const nextQuery = debouncedSearch.trim();

    if (nextQuery === currentUrlQuery) return;

    if (nextQuery) {
      params.set('q', nextQuery);
    } else {
      params.delete('q');
    }

    const queryStr = params.toString();
    navigate(queryStr ? `/?${queryStr}` : '/', { replace: true });
  }, [debouncedSearch, isTypingSearch, location.pathname, location.search, navigate]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setMobileSearchOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleSearchChange = (value: string) => {
    setSearchValue(value);
    setIsTypingSearch(true);
  };

  const handleClearSearch = () => {
    setSearchValue('');
    setIsTypingSearch(false);
    const params = new URLSearchParams(location.pathname === '/' ? location.search : '');
    params.delete('q');
    const queryStr = params.toString();
    if (location.pathname === '/') {
      navigate(queryStr ? `/?${queryStr}` : '/', { replace: true });
    }
  };

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsTypingSearch(false);
    const trimmed = searchValue.trim();
    const params = new URLSearchParams(location.pathname === '/' ? location.search : '');
    if (trimmed) {
      params.set('q', trimmed);
    } else {
      params.delete('q');
    }
    const queryStr = params.toString();
    navigate(queryStr ? `/?${queryStr}` : '/');
    setMobileSearchOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 md:h-[72px] md:px-12">
        {/* Left: Logo + Desktop Links */}
        <div className="flex items-center gap-7">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5 rounded-control py-1 focus-visible:outline-accent"
            aria-label="StreamTube home"
          >
            <span
              className="inline-flex h-[18px] w-[26px] items-center justify-center rounded-[5px] bg-accent"
              aria-hidden="true"
            >
              <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 fill-on-accent">
                <path d="M3 2.2L10 6L3 9.8V2.2Z" />
              </svg>
            </span>
            <span className="type-wordmark text-text">STREAMTUBE</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-5 md:flex">
            {DESKTOP_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `type-body-sm font-medium transition-colors ${
                    isActive ? 'text-text' : 'text-text-muted hover:text-text'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Center: Desktop Search Pill */}
        <form
          onSubmit={handleSearchSubmit}
          role="search"
          aria-label="Search videos and channels"
          className="hidden max-w-[420px] flex-1 md:block"
        >
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchValue}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search videos and channels"
              aria-label="Search videos and channels"
              className="type-body-sm h-10 w-full rounded-pill border border-border bg-surface-2 pl-10 pr-9 text-text placeholder:text-text-muted focus:border-text-muted focus:outline-none"
            />
            {searchValue && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear search"
                className="absolute right-3 rounded-full p-0.5 text-text-muted hover:text-text"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </form>

        {/* Right: Actions */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-pill border border-border bg-surface-2 text-text md:hidden"
            aria-label={mobileSearchOpen ? 'Close search' : 'Open search'}
            aria-expanded={mobileSearchOpen}
          >
            {mobileSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>

          <Link
            to="/upload"
            className="type-button hidden items-center gap-2 rounded-pill border border-border bg-surface-2 px-4 py-2 text-sm text-text transition-colors hover:border-text-muted sm:inline-flex"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Upload
          </Link>

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Account menu"
                className="flex rounded-full focus-visible:outline-accent"
              >
                <Avatar name={user.displayName} src={user.avatarUrl} size="md" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Account options"
                  className="absolute right-0 mt-2 w-52 rounded-panel border border-border bg-surface p-1.5"
                >
                  <div className="border-b border-border px-3 py-2">
                    <p className="truncate text-sm font-semibold text-text">{user.displayName}</p>
                  </div>
                  <Link
                    to="/library"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="mt-1 flex items-center gap-2.5 rounded-control px-3 py-2 text-sm text-text hover:bg-surface-2"
                  >
                    <Video className="h-4 w-4 text-text-muted" aria-hidden="true" />
                    Library
                  </Link>
                  <Link
                    to="/settings"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-control px-3 py-2 text-sm text-text hover:bg-surface-2"
                  >
                    <Settings className="h-4 w-4 text-text-muted" aria-hidden="true" />
                    Settings
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut?.();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-control px-3 py-2 text-left text-sm text-text hover:bg-surface-2"
                  >
                    <LogOut className="h-4 w-4 text-text-muted" aria-hidden="true" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/auth"
              className="type-button inline-flex items-center rounded-pill bg-text px-4 py-2 text-sm text-on-light transition-opacity hover:opacity-90"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>

      {/* Expandable mobile search bar */}
      {mobileSearchOpen && (
        <div className="border-t border-border bg-bg px-4 py-2.5 md:hidden">
          <form onSubmit={handleSearchSubmit} role="search" aria-label="Mobile video search">
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                autoFocus
                value={searchValue}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search videos and channels"
                aria-label="Search videos and channels"
                className="type-body-sm h-10 w-full rounded-pill border border-border bg-surface-2 pl-10 pr-4 text-text placeholder:text-text-muted focus:border-text-muted focus:outline-none"
              />
            </div>
          </form>
        </div>
      )}
    </header>
  );
}

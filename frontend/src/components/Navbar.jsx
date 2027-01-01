import { MapPin, MessageCircle, ShoppingBag, Sparkles, TrendingUp, UserCheck, LogOut } from 'lucide-react';

export default function Navbar({
  user,
  activeLocation,
  activeTab,
  onTabChange,
  isLive,
  onOpenAuth,
  onOpenLocation,
  onLogout,
  myOrdersCount,
  communityCount,
}) {
  const navItems = [
    { id: 'nearby', label: 'Nearby Orders', icon: ShoppingBag },
    { id: 'chat', label: 'Community Chat', icon: MessageCircle, badge: communityCount > 0 ? communityCount : null },
    { id: 'mine', label: 'My Orders', icon: UserCheck, badge: myOrdersCount > 0 ? myOrdersCount : null },
    { id: 'impact', label: 'Savings', icon: TrendingUp },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-amber-200/80 bg-[#FFFDF5]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onTabChange('nearby')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400 text-stone-950 shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-xl font-bold tracking-tight text-stone-900">
                Padosi
              </span>
              <p className="text-[11px] font-medium text-stone-500">
                Order together · Save on fees
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenLocation}
            className="hidden items-center gap-1.5 rounded-full border border-amber-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 shadow-xs transition hover:border-amber-400 hover:bg-amber-50 md:inline-flex"
            title="Change your building or exact spot"
          >
            <MapPin className="h-3.5 w-3.5 text-amber-600" />
            <span className="max-w-[200px] truncate">
              {user ? user.apartmentLabel : activeLocation.label}
            </span>
            <span className="font-bold text-amber-700">Change</span>
          </button>
        </div>

        <nav className="order-3 flex w-full items-center gap-1 rounded-2xl border border-amber-200/90 bg-white p-1 sm:order-2 sm:w-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:flex-initial sm:text-sm ${
                  active
                    ? 'bg-amber-400 text-stone-950 shadow-xs'
                    : 'text-stone-600 hover:bg-amber-50 hover:text-stone-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {item.badge != null && (
                  <span
                    className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[11px] font-bold ${
                      active ? 'bg-stone-900 text-amber-300' : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="order-2 flex items-center gap-2 sm:order-3">
          <div
            className="hidden items-center gap-1.5 rounded-full border border-amber-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 lg:flex"
            title="Live basket updates are active"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isLive ? 'bg-amber-500 animate-pulse' : 'bg-stone-300'
              }`}
            />
            <span>{isLive ? 'Live' : 'Connecting'}</span>
          </div>

          {user ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenLocation}
                className="flex items-center gap-2 rounded-full border border-amber-200 bg-white py-1 pl-1.5 pr-3 text-left transition hover:border-amber-400"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-300 text-xs font-bold text-stone-950">
                    {user.fullName
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')}
                  </span>
                )}
                <span className="hidden text-xs font-semibold text-stone-900 sm:inline">
                  {user.fullName.split(' ')[0]}
                </span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="rounded-full border border-stone-200 bg-white p-2 text-stone-500 transition hover:bg-amber-50 hover:text-stone-900"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-full bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950 shadow-xs transition hover:bg-amber-300 sm:text-sm"
            >
              Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

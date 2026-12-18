import React, { useEffect, useState } from 'react'
import {
  BookOpenCheck,
  Boxes,
  Building2,
  CalendarClock,
  FolderSync,
  FileSignature,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Plus,
  Radar,
  ReceiptText,
  ScanLine,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from 'lucide-react'
import { normalizeModulesEnabled, type WorkspaceEntityType } from '../../lib/autonomousOs'
import { useAppRouter, type DashboardSection } from '../../state/RouterContext'
import { useSession } from '../../state/SessionContext'
import { Dialog } from '../ui/Dialog'
import { BrandLogo } from '../ui/BrandLogo'
import { Badge } from '../ui/MetricCard'
import { useToast } from '../ui/Toast'
import { GlobalSearch } from './GlobalSearch'
import { SignalTopologyBackdrop } from './SignalTopologyBackdrop'

interface NavItemConfig {
  section: DashboardSection
  label: string
  mobileLabel: string
  icon: React.ComponentType<{ className?: string }>
  moduleKey?: 'crm' | 'quotes' | 'billing' | 'inventory' | 'bookkeeping' | 'vault' | 'projects'
}

export const WORKSPACE_NAV_ITEMS: NavItemConfig[] = [
  {
    section: 'command',
    label: 'Command Center',
    mobileLabel: 'Command',
    icon: LayoutDashboard,
  },
  {
    section: 'pipeline',
    label: 'CRM & Pipeline',
    mobileLabel: 'CRM',
    icon: Users,
    moduleKey: 'crm',
  },
  {
    section: 'quotes',
    label: 'Quotes & E-Sign',
    mobileLabel: 'Quotes',
    icon: FileSignature,
    moduleKey: 'quotes',
  },
  {
    section: 'invoices',
    label: 'Invoices & AR',
    mobileLabel: 'Invoices',
    icon: ReceiptText,
    moduleKey: 'billing',
  },
  {
    section: 'autonomy',
    label: 'Agent Ledger',
    mobileLabel: 'Autonomy',
    icon: SlidersHorizontal,
  },
]

const ALL_SECTION_TITLES: Readonly<Record<DashboardSection, string>> = {
  command: 'Command Center',
  pipeline: 'CRM & Pipeline',
  quotes: 'Quotes & E-Sign',
  invoices: 'Invoices & AR',
  autonomy: 'Agent Ledger & Autonomy',
  dispatch: 'Fulfillment & Schedules',
  inventory: 'Inventory & Procurement',
  bookkeeping: 'Bookkeeping & AP',
  vault: 'Compliance Vault',
  sops: 'Living SOPs',
  shadow: 'Shadow Mode',
  migrate: 'Import & Migration',
  operate: 'Operations OS',
  autopilot: 'Billing, Policies & MCP',
  capture: 'Snap & Route Capture',
}

export function AppShell({
  children,
}: {
  children: React.ReactNode
}): React.ReactElement {
  const { section, getParam, navigate, navigateSection } = useAppRouter()
  const {
    user,
    workspace,
    availableWorkspaces,
    entities,
    activeEntityId,
    activeEntity,
    role,
    isAdminOrOwner,
    settings,
    subscription,
    switchWorkspace,
    switchEntity,
    createEntity,
    signOut,
  } = useSession()
  const toast = useToast()

  // One delegated pointer listener feeds the specular sheen of every cockpit
  // card on the page (fine pointers only; touch and reduced motion stay static).
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined
    const onMove = (event: PointerEvent): void => {
      if (event.pointerType !== 'mouse') return
      const target = event.target
      if (!(target instanceof Element)) return
      const card = target.closest('.exec-surface, .os-cockpit-card')
      if (!(card instanceof HTMLElement)) return
      const rect = card.getBoundingClientRect()
      card.style.setProperty('--mx', `${event.clientX - rect.left}px`)
      card.style.setProperty('--my', `${event.clientY - rect.top}px`)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  const [entityModalOpen, setEntityModalOpen] = useState(false)
  const [newEntityName, setNewEntityName] = useState('')
  const [newEntityType, setNewEntityType] = useState<WorkspaceEntityType>('llc')
  const [newEntityEin, setNewEntityEin] = useState('')
  const [creatingEntity, setCreatingEntity] = useState(false)
  const [entityFormError, setEntityFormError] = useState<string | null>(null)

  const handleCreateEntity = async (e: React.FormEvent) => {
    e.preventDefault()
    if (creatingEntity) return
    setEntityFormError(null)
    const trimmedEin = newEntityEin.trim()
    if (trimmedEin.length > 0 && !/^\d{4}$/.test(trimmedEin)) {
      setEntityFormError('EIN last 4 digits must be exact 4 numeric digits, or leave blank until verified.')
      return
    }
    setCreatingEntity(true)
    try {
      const created = await createEntity({
        legalName: newEntityName,
        entityType: newEntityType,
        einLast4: trimmedEin || null,
        isPrimary: entities.length === 0,
      })
      toast.success('Legal Entity Added', `${created.legal_name} is now active in the Entity Switcher.`)
      setNewEntityName('')
      setNewEntityEin('')
      setNewEntityType('llc')
      setEntityModalOpen(false)
    } catch (err) {
      setEntityFormError(err instanceof Error ? err.message : 'Unable to create legal entity.')
    } finally {
      setCreatingEntity(false)
    }
  }

  const modules = normalizeModulesEnabled(settings?.modules_enabled)
  const inventoryModuleVisible =
    settings?.inventory_enabled !== undefined && settings?.inventory_enabled !== null
      ? settings.inventory_enabled
      : true
  const activeNavTitle = ALL_SECTION_TITLES[section] ?? 'Command Center'

  const visibleRailItems = WORKSPACE_NAV_ITEMS.filter(item => {
    if (item.moduleKey === 'inventory') return inventoryModuleVisible
    return item.moduleKey ? modules[item.moduleKey] : true
  })

  const handleSignOut = async () => {
    try {
      await signOut()
      navigate('/')
      toast.info('Signed out', 'Session and in-memory workspace state cleared.')
    } catch (err) {
      toast.error('Sign-out error', err instanceof Error ? err.message : 'Retry sign out.')
    }
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#060B14] text-slate-100">
      <a href="#main-workspace-content" className="skip-link">
        Skip to main content
      </a>

      {/* Whisper-quiet executive signal topology behind the shell */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
        <SignalTopologyBackdrop />
      </div>

      {/* Desktop Navigation Rail */}
      <aside
        aria-label="Primary workspace navigation"
        className="relative z-10 hidden md:flex md:sticky md:top-0 md:h-screen md:overflow-y-auto md:w-64 lg:w-72 shrink-0 flex-col justify-between border-r border-[#F97316]/35 bg-[#070E1A]/82 backdrop-blur-xl"
      >
        <span aria-hidden="true" className="os-sidebar-etch" />
        <div className="relative z-10 p-4 lg:p-5 space-y-5">
          {/* Brand */}
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <BrandLogo variant="mark" height={36} />
              <span className="text-sm font-bold tracking-tight text-white">Loose Ends OS</span>
            </div>
            {role ? (
              <span className="inline-flex rounded-md border border-slate-700 bg-[#0D1B2A] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-200">
                {role}
              </span>
            ) : null}
          </div>

          {/* Workspace Switcher */}
          <div className="rounded-xl border border-[#F97316]/45 bg-[#0B1424]/78 p-3 backdrop-blur-xl transition hover:border-[#F97316]/80">
            <label
              htmlFor="rail-workspace-switcher"
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              Active Workspace
            </label>
            {availableWorkspaces.length > 1 ? (
              <select
                id="rail-workspace-switcher"
                value={workspace?.id ?? ''}
                onChange={e => void switchWorkspace(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-semibold text-white"
              >
                {availableWorkspaces.map(entry => (
                  <option key={entry.workspace.id} value={entry.workspace.id}>
                    {entry.workspace.name} ({entry.role})
                  </option>
                ))}
              </select>
            ) : (
              <p
                id="rail-workspace-switcher"
                className="mt-1 truncate text-sm font-semibold text-white"
              >
                {workspace?.name ?? 'Workspace'}
              </p>
            )}
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
              <span>
                {subscription?.status === 'active'
                  ? 'Plan Active'
                  : subscription?.status === 'trialing'
                    ? 'Trial'
                    : subscription?.status === 'past_due'
                      ? 'Past Due'
                      : 'Billing Setup'}
              </span>
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  subscription?.status === 'active'
                    ? 'bg-emerald-400'
                    : subscription?.status === 'past_due'
                      ? 'bg-rose-400'
                      : 'bg-amber-400'
                }`}
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Release 1 Active Modules */}
          <nav aria-label="Workspaces" className="space-y-1">
            {visibleRailItems.map(item => {
              const Icon = item.icon
              const isModulesView = section === 'autonomy' && getParam('view') === 'modules'
              const isActive = item.section === section && !(item.section === 'autonomy' && isModulesView)
              return (
                <button
                  key={item.section}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => navigateSection(item.section)}
                  className={`rail-item flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'rail-item-active border border-[#F97316]/50 bg-[radial-gradient(120%_100%_at_0%_50%,rgba(249,115,22,0.22),rgba(249,115,22,0.08)_45%,transparent_78%)] text-white font-semibold shadow-[0_0_18px_rgba(249,115,22,0.16)]'
                      : 'text-slate-300 hover:border-[#F97316]/30 hover:bg-[#F97316]/[0.06] hover:text-white border border-transparent'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#FF7849]' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              )
            })}

            {/* Release 2 Gated Modules: shown when workspace_settings.modules_enabled.* is ON */}
            {modules.inventory ? (
              <button
                type="button"
                aria-current={section === 'inventory' ? 'page' : undefined}
                onClick={() => navigateSection('inventory')}
                className={`rail-item flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  section === 'inventory'
                    ? 'rail-item-active border border-[#F97316]/50 bg-[radial-gradient(120%_100%_at_0%_50%,rgba(249,115,22,0.22),rgba(249,115,22,0.08)_45%,transparent_78%)] text-white font-semibold shadow-[0_0_18px_rgba(249,115,22,0.16)]'
                    : 'text-slate-300 hover:border-[#F97316]/30 hover:bg-[#F97316]/[0.06] hover:text-white border border-transparent'
                }`}
              >
                <Boxes
                  className={`h-4 w-4 shrink-0 ${section === 'inventory' ? 'text-[#FF7849]' : ''}`}
                  aria-hidden="true"
                />
                <span className="truncate">Inventory</span>
              </button>
            ) : null}

            {modules.bookkeeping ? (
              <button
                type="button"
                aria-current={section === 'bookkeeping' ? 'page' : undefined}
                onClick={() => navigateSection('bookkeeping')}
                className={`rail-item flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  section === 'bookkeeping'
                    ? 'rail-item-active border border-[#F97316]/50 bg-[radial-gradient(120%_100%_at_0%_50%,rgba(249,115,22,0.22),rgba(249,115,22,0.08)_45%,transparent_78%)] text-white font-semibold shadow-[0_0_18px_rgba(249,115,22,0.16)]'
                    : 'text-slate-300 hover:border-[#F97316]/30 hover:bg-[#F97316]/[0.06] hover:text-white border border-transparent'
                }`}
              >
                <BookOpenCheck
                  className={`h-4 w-4 shrink-0 ${section === 'bookkeeping' ? 'text-[#FF7849]' : ''}`}
                  aria-hidden="true"
                />
                <span className="truncate">Bookkeeping &amp; AP</span>
              </button>
            ) : null}

            {/* Release 3 Enterprise Modules: gated cleanly by modules.vault (default true) */}
            {modules.vault ? (
              <>
                <button
                  type="button"
                  aria-current={section === 'vault' ? 'page' : undefined}
                  onClick={() => navigateSection('vault')}
                  className={`rail-item flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    section === 'vault'
                      ? 'rail-item-active border border-[#F97316]/50 bg-[radial-gradient(120%_100%_at_0%_50%,rgba(249,115,22,0.22),rgba(249,115,22,0.08)_45%,transparent_78%)] text-white font-semibold shadow-[0_0_18px_rgba(249,115,22,0.16)]'
                      : 'text-slate-300 hover:border-[#F97316]/30 hover:bg-[#F97316]/[0.06] hover:text-white border border-transparent'
                  }`}
                >
                  <Lock
                    className={`h-4 w-4 shrink-0 ${section === 'vault' ? 'text-[#FF7849]' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">Compliance Vault</span>
                </button>

                <button
                  type="button"
                  aria-current={section === 'sops' ? 'page' : undefined}
                  onClick={() => navigateSection('sops')}
                  className={`rail-item flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    section === 'sops'
                      ? 'rail-item-active border border-[#F97316]/50 bg-[radial-gradient(120%_100%_at_0%_50%,rgba(249,115,22,0.22),rgba(249,115,22,0.08)_45%,transparent_78%)] text-white font-semibold shadow-[0_0_18px_rgba(249,115,22,0.16)]'
                      : 'text-slate-300 hover:border-[#F97316]/30 hover:bg-[#F97316]/[0.06] hover:text-white border border-transparent'
                  }`}
                >
                  <FileText
                    className={`h-4 w-4 shrink-0 ${section === 'sops' ? 'text-[#FF7849]' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">Living SOPs</span>
                </button>
              </>
            ) : null}

            {/* Zero-Migration Onboarding: Shadow Mode */}
            <button
              type="button"
              aria-current={section === 'shadow' ? 'page' : undefined}
              onClick={() => navigateSection('shadow')}
              className={`rail-item flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                section === 'shadow'
                  ? 'rail-item-active border border-[#F97316]/50 bg-[radial-gradient(120%_100%_at_0%_50%,rgba(249,115,22,0.22),rgba(249,115,22,0.08)_45%,transparent_78%)] text-white font-semibold shadow-[0_0_18px_rgba(249,115,22,0.16)]'
                  : 'text-slate-300 hover:border-[#F97316]/30 hover:bg-[#F97316]/[0.06] hover:text-white border border-transparent'
              }`}
            >
              <Radar
                className={`h-4 w-4 shrink-0 ${section === 'shadow' ? 'text-[#FF7849]' : ''}`}
                aria-hidden="true"
              />
              <span className="truncate">Shadow Mode</span>
            </button>

            {/* Universal Full-System Migration Center */}
            <button
              type="button"
              aria-current={section === 'migrate' ? 'page' : undefined}
              onClick={() => navigateSection('migrate')}
              className={`rail-item flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                section === 'migrate'
                  ? 'rail-item-active border border-[#F97316]/50 bg-[radial-gradient(120%_100%_at_0%_50%,rgba(249,115,22,0.22),rgba(249,115,22,0.08)_45%,transparent_78%)] text-white font-semibold shadow-[0_0_18px_rgba(249,115,22,0.16)]'
                  : 'text-slate-300 hover:border-[#F97316]/30 hover:bg-[#F97316]/[0.06] hover:text-white border border-transparent'
              }`}
            >
              <FolderSync
                className={`h-4 w-4 shrink-0 ${section === 'migrate' ? 'text-[#FF7849]' : ''}`}
                aria-hidden="true"
              />
              <span className="truncate">Import &amp; Migration</span>
            </button>
            <button
              type="button"
              aria-current={section === 'operate' ? 'page' : undefined}
              onClick={() => navigateSection('operate')}
              className={`rail-item flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                section === 'operate'
                  ? 'rail-item-active border border-[#F97316]/50 bg-[radial-gradient(120%_100%_at_0%_50%,rgba(249,115,22,0.22),rgba(249,115,22,0.08)_45%,transparent_78%)] text-white font-semibold shadow-[0_0_18px_rgba(249,115,22,0.16)]'
                  : 'text-slate-300 hover:border-[#F97316]/30 hover:bg-[#F97316]/[0.06] hover:text-white border border-transparent'
              }`}
            >
              <Radar
                className={`h-4 w-4 shrink-0 ${section === 'operate' ? 'text-[#FF7849]' : ''}`}
                aria-hidden="true"
              />
              <span className="truncate">Operations OS</span>
            </button>

            <div className="pt-2 mt-2 border-t border-slate-800/80 space-y-1">
              {modules.projects ? (
                <button
                  type="button"
                  aria-current={section === 'dispatch' ? 'page' : undefined}
                  onClick={() => navigateSection('dispatch')}
                  className={`rail-item flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                    section === 'dispatch'
                      ? 'rail-item-active border border-[#F97316]/50 bg-[radial-gradient(120%_100%_at_0%_50%,rgba(249,115,22,0.22),rgba(249,115,22,0.08)_45%,transparent_78%)] text-white font-semibold shadow-[0_0_18px_rgba(249,115,22,0.16)]'
                      : 'text-slate-400 hover:border-[#F97316]/30 hover:bg-[#F97316]/[0.06] hover:text-white border border-transparent'
                  }`}
                >
                  <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Fulfillment &amp; Schedules</span>
                </button>
              ) : null}

              <button
                type="button"
                aria-current={section === 'autopilot' ? 'page' : undefined}
                onClick={() => navigateSection('autopilot')}
                className={`rail-item flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                  section === 'autopilot'
                    ? 'rail-item-active border border-[#F97316]/50 bg-[radial-gradient(120%_100%_at_0%_50%,rgba(249,115,22,0.22),rgba(249,115,22,0.08)_45%,transparent_78%)] text-white font-semibold shadow-[0_0_18px_rgba(249,115,22,0.16)]'
                    : 'text-slate-400 hover:border-[#F97316]/30 hover:bg-[#F97316]/[0.06] hover:text-white border border-transparent'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Workspace Billing &amp; MCP</span>
              </button>

              <button
                type="button"
                aria-current={section === 'autonomy' && getParam('view') === 'modules' ? 'page' : undefined}
                onClick={() => navigate('/dashboard/autonomy?view=modules')}
                className={`rail-item flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                  section === 'autonomy' && getParam('view') === 'modules'
                    ? 'rail-item-active border border-[#F97316]/50 bg-[radial-gradient(120%_100%_at_0%_50%,rgba(249,115,22,0.22),rgba(249,115,22,0.08)_45%,transparent_78%)] text-white font-semibold shadow-[0_0_18px_rgba(249,115,22,0.16)]'
                    : 'border border-transparent text-slate-400 hover:border-[#F97316]/30 hover:bg-[#F97316]/[0.06] hover:text-slate-200'
                }`}
              >
                <Settings2
                  className={`h-3.5 w-3.5 shrink-0 ${
                    section === 'autonomy' && getParam('view') === 'modules' ? 'text-[#FF7849]' : ''
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">Module Toggles</span>
              </button>
            </div>
          </nav>
        </div>

        {/* Account Footer & Synchronous Sign Out */}
        <div className="relative z-10 border-t border-[#F97316]/20 p-4">
          <div className="space-y-3 rounded-xl border border-[#F97316]/45 bg-[#0B1424]/78 p-3 backdrop-blur-xl transition hover:border-[#F97316]/80">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-slate-200">{user?.email}</p>
              <p className="text-[11px] text-slate-400">Zero browser storage cache</p>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#F97316]/45 bg-[#08101E]/72 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#F97316]/80 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        {/* Ambient orange / steel glow behind the executive header */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(249,115,22,0.12),rgba(56,139,189,0.07)_45%,transparent_80%)]"
        />
        {/* Sticky Executive Top Header */}
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060B14]/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="md:hidden shrink-0">
                <BrandLogo variant="mark" surface="dark" height={40} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-base sm:text-lg font-bold text-white">
                    {activeNavTitle}
                  </h1>
                  {role ? (
                    <Badge tone="neutral" className="md:hidden uppercase">
                      {role}
                    </Badge>
                  ) : null}
                </div>
                <p className="truncate text-xs text-slate-400">
                  {workspace?.name ?? 'Workspace'}
                  {activeEntity ? ` · ${activeEntity.legal_name}` : entities.length > 0 ? ' · Consolidated View' : ''}
                </p>
              </div>
            </div>

            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2">
              <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-[#F97316]/30 bg-[#0E1A2F]/95 px-2 py-1.5">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-[#FF7849]" aria-hidden="true" />
                <select
                  id="header-entity-switcher"
                  aria-label="Multi-Entity Switcher"
                  value={activeEntityId}
                  onChange={e => switchEntity(e.target.value)}
                  style={{ colorScheme: 'dark' }}
                  className="max-w-[150px] truncate rounded-md bg-[#0e1726] pr-1 text-xs font-semibold text-slate-100 focus:outline-none"
                >
                  <option value="consolidated" className="bg-[#0e1726] text-slate-100">
                    Consolidated View
                  </option>
                  {entities.map(ent => (
                    <option key={ent.id} value={ent.id} className="bg-[#0e1726] text-slate-100">
                      {ent.legal_name}
                      {ent.ein_last4 ? ` (···${ent.ein_last4})` : ' (EIN Unverified)'}
                    </option>
                  ))}
                </select>
                {isAdminOrOwner ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEntityFormError(null)
                      setEntityModalOpen(true)
                    }}
                    aria-label="Add legal entity"
                    className="ml-0.5 inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-[#131f33] px-1.5 py-0.5 text-[11px] font-semibold text-[#FF9F7A] hover:border-[#FF7849]/50"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    Entity
                  </button>
                ) : null}
              </div>
              <GlobalSearch workspaceId={workspace?.id} />
              <button
                type="button"
                onClick={() => navigate('/capture')}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#F2541B] hover:bg-[#D9430E] px-3 py-1.5 text-xs font-bold text-white touch-target transition"
              >
                <ScanLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Snap &amp; Route</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                aria-label="Sign out"
                className="md:hidden touch-target inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-slate-200 hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        {modules.inventory || modules.bookkeeping || modules.vault ? (
          <div className="md:hidden border-b border-slate-800 bg-[#0e1726] px-4 py-2 flex flex-wrap gap-2">
            {modules.inventory ? (
              <button
                type="button"
                onClick={() => navigateSection('inventory')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition ${
                  section === 'inventory'
                    ? 'border-[#FF7849]/40 bg-[rgba(242, 84, 27,0.16)] text-[#FF9F7A]'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                <Boxes className="h-3.5 w-3.5" aria-hidden="true" />
                Inventory
              </button>
            ) : null}
            {modules.bookkeeping ? (
              <button
                type="button"
                onClick={() => navigateSection('bookkeeping')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition ${
                  section === 'bookkeeping'
                    ? 'border-[#FF7849]/40 bg-[rgba(242, 84, 27,0.16)] text-[#FF9F7A]'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Bookkeeping &amp; AP
              </button>
            ) : null}
            {modules.vault ? (
              <>
                <button
                  type="button"
                  onClick={() => navigateSection('vault')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition ${
                    section === 'vault'
                      ? 'border-[#FF7849]/40 bg-[rgba(242, 84, 27,0.16)] text-[#FF9F7A]'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Vault
                </button>
                <button
                  type="button"
                  onClick={() => navigateSection('sops')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition ${
                    section === 'sops'
                      ? 'border-[#FF7849]/40 bg-[rgba(242, 84, 27,0.16)] text-[#FF9F7A]'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  Living SOPs
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={() => navigateSection('shadow')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition ${
                section === 'shadow'
                  ? 'border-[#FF7849]/40 bg-[rgba(242, 84, 27,0.16)] text-[#FF9F7A]'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              <Radar className="h-3.5 w-3.5" aria-hidden="true" />
              Shadow Mode
            </button>
          </div>
        ) : null}

        <main
          id="main-workspace-content"
          tabIndex={-1}
          className="relative mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-6 outline-none"
        >
          {children}
        </main>
      </div>

      {/* Mobile Floating Snap & Route Action Button */}
      <button
        type="button"
        onClick={() => navigate('/capture')}
        aria-label="Open Snap & Route Capture"
        className="fixed bottom-20 right-4 z-40 md:hidden inline-flex items-center gap-2 rounded-full bg-[#F2541B] hover:bg-[#D9430E] px-4 py-3 text-xs font-extrabold text-white shadow-xl touch-target"
      >
        <ScanLine className="h-4 w-4" aria-hidden="true" />
        <span>Snap &amp; Route</span>
      </button>

      {/* Mobile 5-Tab Bottom Navigation Bar (44x44px minimum tap targets) */}
      <nav
        aria-label="Mobile workspace navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-800 bg-[#0D1B2A]/98 backdrop-blur-xs md:hidden"
      >
        <div className="grid grid-cols-5">
          {WORKSPACE_NAV_ITEMS.map(item => {
            const Icon = item.icon
            const isActive = item.section === section
            return (
              <button
                key={item.section}
                type="button"
                data-touch="true"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => navigateSection(item.section)}
                className={`touch-target flex flex-col items-center justify-center gap-1 py-2 px-1 text-[11px] font-semibold transition ${
                  isActive
                    ? 'text-[#FF9F7A] bg-[rgba(242, 84, 27,0.16)] border-t-2 border-[#FF7849]'
                    : 'text-slate-400 hover:text-slate-100 border-t-2 border-transparent'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${isActive ? 'text-[#FF7849]' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span className="truncate max-w-full">{item.mobileLabel}</span>
              </button>
            )
          })}
        </div>
      </nav>

      <Dialog
        open={entityModalOpen}
        onClose={() => setEntityModalOpen(false)}
        title="Add Legal Entity"
        description="Register a verified workspace legal entity for isolated AP/bank feeds and consolidated reporting. Leave EIN last 4 blank until verified."
      >
        <form onSubmit={e => void handleCreateEntity(e)} className="space-y-4">
          {entityFormError ? (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {entityFormError}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="new-entity-legal-name" className="block text-xs font-semibold text-slate-200">
              Legal Entity Name
            </label>
            <input
              id="new-entity-legal-name"
              type="text"
              required
              minLength={2}
              value={newEntityName}
              onChange={e => setNewEntityName(e.target.value)}
              placeholder="e.g., Mid-Ohio Mechanical LLC"
              className="w-full rounded-xl border border-slate-700 bg-[#0D1B2A] px-3 py-2 text-sm text-white placeholder:text-slate-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="new-entity-type" className="block text-xs font-semibold text-slate-200">
                Entity Structure
              </label>
              <select
                id="new-entity-type"
                value={newEntityType}
                onChange={e => setNewEntityType(e.target.value as WorkspaceEntityType)}
                className="w-full rounded-xl border border-slate-700 bg-[#0D1B2A] px-3 py-2 text-sm text-white"
              >
                <option value="llc">LLC</option>
                <option value="scorp">S-Corp</option>
                <option value="ccorp">C-Corp</option>
                <option value="sole_prop">Sole Proprietorship</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new-entity-ein-last4" className="block text-xs font-semibold text-slate-200">
                EIN Last 4 Digits (Optional)
              </label>
              <input
                id="new-entity-ein-last4"
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={newEntityEin}
                onChange={e => setNewEntityEin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Blank until verified"
                className="w-full rounded-xl border border-slate-700 bg-[#0D1B2A] px-3 py-2 font-mono text-sm text-white placeholder:text-slate-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEntityModalOpen(false)}
              className="exec-btn-secondary !px-3.5 !py-2 !text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingEntity || newEntityName.trim().length < 2}
              className="exec-btn-primary !px-4 !py-2 !text-xs disabled:opacity-50"
            >
              {creatingEntity ? 'Saving Entity…' : 'Save Legal Entity'}
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}

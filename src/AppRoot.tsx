import React, { Suspense } from 'react'
import { AppShell } from './components/shell/AppShell'
import { AuthGate } from './components/shell/AuthGate'
import { WebMcpBridge } from './components/shell/WebMcpBridge'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { ToastProvider } from './components/ui/Toast'
import { DemoWorkspacePage } from './features/demo/DemoWorkspacePage'
import { CockpitDemoPage } from './features/cockpit/CockpitDemoPage'
import { OverviewPage } from './pages/OverviewPage'
import { CalculatorPage } from './features/calculator/CalculatorPage'
import { InstantLeakCheckPage } from './features/check/InstantLeakCheckPage'
import { LandingPage } from './features/landing/LandingPage'
import { WorkPage } from './features/work/WorkPage'
import { LegalDocumentPage } from './features/legal/LegalPages'
import { ClientPortalPage } from './features/portal/ClientPortalPage'
import { MagicLinkPortal } from './features/portal/MagicLinkPortal'
import { AutopilotBillingPage } from './features/workspaces/autopilot-billing/AutopilotBillingPage'
import { AutonomyLedgerPage } from './features/workspaces/autonomy-ledger/AutonomyLedgerPage'
import { BookkeepingApPage } from './features/workspaces/bookkeeping-ap/BookkeepingApPage'
import { CommandCenterPage } from './features/workspaces/command-center/CommandCenterPage'
import { ComplianceVaultPage } from './features/workspaces/compliance-vault/ComplianceVaultPage'
import { DispatchJobsPage } from './features/workspaces/dispatch-jobs/DispatchJobsPage'
import { InventoryPosPage } from './features/workspaces/inventory-pos/InventoryPosPage'
import { InvoicesArPage } from './features/workspaces/invoices-ar/InvoicesArPage'
import { LivingSopsPage } from './features/workspaces/living-sops/LivingSopsPage'
import { MigrationCenterPage } from './features/workspaces/migration-center/MigrationCenterPage'
import { OperationsOsPage } from './features/workspaces/operations-os/OperationsOsPage'
import { PipelineQuotesPage } from './features/workspaces/pipeline-quotes/PipelineQuotesPage'
import { QuotesESignPage } from './features/workspaces/quotes-esign/QuotesESignPage'
import { ShadowModePage } from './features/workspaces/shadow-mode/ShadowModePage'
import { SnapRoutePage } from './features/snap-route/SnapRoutePage'
import { DemoStoreProvider } from './state/DemoStoreContext'
import { RouterProvider, useAppRouter } from './state/RouterContext'
import { SessionProvider } from './state/SessionContext'

// The Field Co-Pilot pulls in the Gemini Live SDK, so keep it out of the
// initial bundle and load it only when /field-copilot is opened.
const FieldCopilot = React.lazy(() =>
  import('./features/field-copilot/FieldCopilot').then(module => ({
    default: module.FieldCopilot,
  })),
)

function AuthenticatedWorkspaceSwitch(): React.ReactElement {
  const { section } = useAppRouter()

  switch (section) {
    case 'pipeline':
      return <PipelineQuotesPage />
    case 'quotes':
      return <QuotesESignPage />
    case 'invoices':
      return <InvoicesArPage />
    case 'autonomy':
      return <AutonomyLedgerPage />
    case 'dispatch':
      return <DispatchJobsPage />
    case 'inventory':
      return <InventoryPosPage />
    case 'bookkeeping':
      return <BookkeepingApPage />
    case 'vault':
      return <ComplianceVaultPage />
    case 'sops':
      return <LivingSopsPage />
    case 'shadow':
      return <ShadowModePage />
    case 'migrate':
      return <MigrationCenterPage />
    case 'operate':
      return <OperationsOsPage />
    case 'autopilot':
      return <AutopilotBillingPage />
    case 'capture':
      return <SnapRoutePage />
    case 'command':
    default:
      return <CommandCenterPage />
  }
}

function RoutedApplication(): React.ReactElement {
  const { topRoute, portalToken } = useAppRouter()

  if (topRoute === 'landing') {
    return <LandingPage />
  }

  if (topRoute === 'overview') {
    return <OverviewPage />
  }

  if (topRoute === 'work') {
    return <WorkPage />
  }

  if (topRoute === 'cockpit-demo') {
    return <CockpitDemoPage />
  }

  if (topRoute === 'terms' || topRoute === 'privacy' || topRoute === 'security') {
    return <LegalDocumentPage page={topRoute} />
  }

  if (topRoute === 'check') {
    return <InstantLeakCheckPage />
  }

  if (topRoute === 'calculator') {
    return <CalculatorPage />
  }

  if (topRoute === 'field') {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[var(--surface-canvas)] text-sm text-slate-400">
            Loading Field Co-Pilot…
          </div>
        }
      >
        <FieldCopilot />
      </Suspense>
    )
  }

  if (topRoute === 'portal' && portalToken) {
    if (portalToken.startsWith('mel_')) return <MagicLinkPortal token={portalToken} />
    return <ClientPortalPage token={portalToken} />
  }

  if (topRoute === 'demo') {
    return (
      <DemoStoreProvider>
        <DemoWorkspacePage />
      </DemoStoreProvider>
    )
  }

  return (
    <SessionProvider>
      <AuthGate>
        <AppShell>
          <ErrorBoundary fallbackTitle="Workspace view encountered an error">
            <AuthenticatedWorkspaceSwitch />
          </ErrorBoundary>
        </AppShell>
      </AuthGate>
    </SessionProvider>
  )
}

export function AppRoot(): React.ReactElement {
  return (
    <ErrorBoundary fallbackTitle="Loose Ends OS encountered an unexpected error">
      <ToastProvider>
        <RouterProvider>
          <WebMcpBridge />
          <RoutedApplication />
        </RouterProvider>
      </ToastProvider>
    </ErrorBoundary>
  )
}

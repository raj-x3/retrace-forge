import { useCallback, useEffect, useMemo, useState } from 'react';
import { Toaster, toast } from 'sonner';
import type {
  CreateCalibrationFailureInput,
  CreateJiraIssueInput,
  CreateUsageRecordInput,
  RegisterEquipmentInput,
  RetraceApiClient,
  SubmitReviewDecisionInput,
  WorkspaceState,
} from '../../domain/types';
import { AppShell, type AppSection } from './AppShell';
import { CalibrationEventPage } from './CalibrationEventPage';
import { EquipmentRegistryPage } from './EquipmentRegistryPage';
import { EvidenceJiraPage } from './EvidenceJiraPage';
import { InvestigationsPage } from './InvestigationsPage';
import { OverviewPage } from './OverviewPage';

interface RetraceWorkspaceAppProps {
  isStandaloneForge?: boolean;
  reducedMotion?: boolean;
  apiClient: RetraceApiClient;
  onReturnToLab?: () => void;
}

export function RetraceWorkspaceApp({
  isStandaloneForge = false,
  reducedMotion = false,
  apiClient,
  onReturnToLab,
}: RetraceWorkspaceAppProps) {
  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string | null>(null);
  const [selectedInvestigationId, setSelectedInvestigationId] = useState<string>('INV-044');
  const [prefillFailureEqId, setPrefillFailureEqId] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const refreshWorkspace = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const state = await apiClient.getWorkspaceState();
      setWorkspace(state);
      if (
        state.investigations.length > 0 &&
        !state.investigations.some((i) => i.investigationId === selectedInvestigationId)
      ) {
        setSelectedInvestigationId(state.investigations[0].investigationId);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to initialize ReTRACE workspace.'
      );
    } finally {
      setLoading(false);
    }
  }, [apiClient, selectedInvestigationId]);

  useEffect(() => {
    void refreshWorkspace();
  }, [refreshWorkspace]);

  useEffect(() => {
    const scroller = document.querySelector('[data-testid="investigation-workspace"]');
    if (scroller) {
      scroller.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeSection, selectedEquipmentId, selectedInvestigationId]);

  const handleOpenEquipment = (equipmentId: string) => {
    setSelectedEquipmentId(equipmentId);
    setActiveSection('equipment');
  };

  const handleOpenInvestigation = (investigationId: string) => {
    setSelectedInvestigationId(investigationId);
    setActiveSection('investigations');
  };

  const handleRegisterEquipment = async (input: RegisterEquipmentInput) => {
    await apiClient.registerEquipment(input);
    const updated = await apiClient.getWorkspaceState();
    setWorkspace(updated);
    toast.success(`Registered ${input.equipmentId}`, {
      description: `${input.name} saved to registry.`,
    });
  };

  const handleUpdateEquipment = async (input: RegisterEquipmentInput) => {
    await apiClient.updateEquipment(input);
    const updated = await apiClient.getWorkspaceState();
    setWorkspace(updated);
    toast.success(`Updated ${input.equipmentId}`, {
      description: 'Equipment record changes persisted.',
    });
  };

  const handleRecordUsage = async (input: CreateUsageRecordInput) => {
    const res = await apiClient.recordUsage(input);
    const updated = await apiClient.getWorkspaceState();
    setWorkspace(updated);
    if (res.duplicateDetected) {
      toast.warning(`Usage logged with duplicate warning`, {
        description: `Matching record already exists for ${input.equipmentId}.`,
      });
    } else if (res.missingEvidence) {
      toast.warning(`Usage logged — missing evidence flagged`, {
        description: `Attach source reference to complete audit trail.`,
      });
    } else {
      toast.success(`Usage record logged for ${input.equipmentId}`);
    }
    return {
      duplicateDetected: res.duplicateDetected,
      missingEvidence: res.missingEvidence,
    };
  };

  const handleCreateCalibrationEvent = async (input: CreateCalibrationFailureInput) => {
    const res = await apiClient.createCalibrationEvent(input);
    const updated = await apiClient.getWorkspaceState();
    setWorkspace(updated);
    setSelectedInvestigationId(res.investigation.investigationId);
    toast.success(`Investigation ${res.investigation.investigationId} created`, {
      description: `${res.investigation.matchingCriteria.matchedRecordCount} historical usage records matched.`,
    });
    return res;
  };

  const handleSubmitReviewDecision = async (input: SubmitReviewDecisionInput) => {
    await apiClient.submitReviewDecision(input);
    const updated = await apiClient.getWorkspaceState();
    setWorkspace(updated);
    toast.success(`Review decision saved`, {
      description: `Audit entry recorded for ${input.itemId}.`,
    });
  };

  const handleSearchJira = async (query: string, projectKey: string) => {
    return await apiClient.searchJiraIssues(query, projectKey);
  };

  const handleLinkJiraIssue = async (params: {
    issueKey: string;
    investigationId: string;
    recordCode?: string;
  }) => {
    const res = await apiClient.linkJiraIssue(params);
    if (res.ok) {
      const updated = await apiClient.getWorkspaceState();
      setWorkspace(updated);
      toast.success(`Linked ${res.issue?.key ?? params.issueKey}`, {
        description: `Provenance comment appended in Jira.`,
      });
    } else {
      toast.error(res.error ?? 'Failed to link Jira issue');
    }
    return res;
  };

  const handleCreateJiraIssue = async (input: CreateJiraIssueInput) => {
    const res = await apiClient.createJiraInvestigationIssue(input);
    if (res.ok) {
      const updated = await apiClient.getWorkspaceState();
      setWorkspace(updated);
      toast.success(`Created Jira issue ${res.issue?.key ?? ''}`.trim(), {
        description: `Verified in project ${input.projectKey}.`,
      });
    } else {
      toast.error(res.error ?? 'Failed to create Jira issue');
    }
    return res;
  };

  const handleConfirmResetDemo = async () => {
    setResetting(true);
    try {
      const fresh = await apiClient.resetDemoData();
      setWorkspace(fresh);
      setSelectedEquipmentId(null);
      setSelectedInvestigationId(fresh.investigations[0]?.investigationId ?? 'INV-044');
      setResetConfirmOpen(false);
      toast.success('Demonstration dataset restored', {
        description: 'Live user-created records were preserved.',
      });
    } finally {
      setResetting(false);
    }
  };

  const breadcrumbDetail = useMemo(() => {
    if (activeSection === 'equipment' && selectedEquipmentId) {
      return selectedEquipmentId;
    }
    if (activeSection === 'investigations') {
      return selectedInvestigationId;
    }
    return undefined;
  }, [activeSection, selectedEquipmentId, selectedInvestigationId]);

  if (loading && !workspace) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F5] text-sm text-[#555F58]">
        Loading ReTRACE workspace...
      </div>
    );
  }

  if (loadError || !workspace) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F6F7F5] px-6 text-center">
        <p className="text-sm font-medium text-[#B83C35]">
          {loadError || 'Workspace state is unavailable.'}
        </p>
        <button
          type="button"
          onClick={() => void refreshWorkspace()}
          className="rounded-[4px] bg-[#315B72] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const exceptions = workspace.equipment.filter(
    (e) =>
      e.calibrationStatus === 'outside_tolerance' ||
      e.calibrationStatus === 'locked_out' ||
      e.calibrationStatus === 'due_soon'
  );
  const openInvestigations = workspace.investigations.filter(
    (i) => i.status !== 'closed'
  );

  return (
    <>
      <AppShell
        activeSection={activeSection}
        breadcrumbDetail={breadcrumbDetail}
        runtime={workspace.runtime}
        exceptions={exceptions}
        openInvestigations={openInvestigations}
        isStandaloneForge={isStandaloneForge}
        onSelectSection={(sec) => {
          if (sec !== 'equipment') setSelectedEquipmentId(null);
          setActiveSection(sec);
        }}
        onOpenInvestigation={handleOpenInvestigation}
        onOpenEquipment={handleOpenEquipment}
        onRequestResetDemo={() => setResetConfirmOpen(true)}
        onReturnToLab={onReturnToLab}
      >
        {activeSection === 'overview' && (
          <OverviewPage
            metrics={workspace.metrics}
            investigations={workspace.investigations}
            equipment={workspace.equipment}
            runtime={workspace.runtime}
            reducedMotion={reducedMotion}
            onOpenInvestigation={handleOpenInvestigation}
            onOpenEquipment={handleOpenEquipment}
            onRecordCalibrationFailure={() => {
              setPrefillFailureEqId(null);
              setActiveSection('calibration-events');
            }}
            onNavigateEquipment={() => {
              setSelectedEquipmentId(null);
              setActiveSection('equipment');
            }}
          />
        )}

        {activeSection === 'equipment' && (
          <EquipmentRegistryPage
            equipment={workspace.equipment}
            usageRecords={workspace.usageRecords}
            investigations={workspace.investigations}
            selectedEquipmentId={selectedEquipmentId}
            onSelectEquipment={setSelectedEquipmentId}
            onRegisterEquipment={handleRegisterEquipment}
            onUpdateEquipment={handleUpdateEquipment}
            onRecordUsage={handleRecordUsage}
            onOpenInvestigation={handleOpenInvestigation}
            onStartFailureEvent={(eqId) => {
              setPrefillFailureEqId(eqId);
              setActiveSection('calibration-events');
            }}
          />
        )}

        {activeSection === 'calibration-events' && (
          <CalibrationEventPage
            equipment={workspace.equipment}
            usageRecords={workspace.usageRecords}
            calibrationEvents={workspace.calibrationEvents}
            investigations={workspace.investigations}
            initialEquipmentId={prefillFailureEqId}
            defaultActorName={workspace.runtime.userDisplayName}
            onCreateCalibrationEvent={handleCreateCalibrationEvent}
            onOpenInvestigation={handleOpenInvestigation}
          />
        )}

        {activeSection === 'investigations' && (
          <InvestigationsPage
            investigations={workspace.investigations}
            selectedInvestigationId={selectedInvestigationId}
            equipment={workspace.equipment}
            calibrationEvents={workspace.calibrationEvents}
            evidenceArtifacts={workspace.evidenceArtifacts}
            jiraLinks={workspace.jiraLinks}
            defaultReviewer={workspace.runtime.userDisplayName}
            reducedMotion={reducedMotion}
            onSelectInvestigation={setSelectedInvestigationId}
            onSubmitReviewDecision={handleSubmitReviewDecision}
            onOpenEquipment={handleOpenEquipment}
          />
        )}

        {activeSection === 'evidence' && (
          <EvidenceJiraPage
            runtime={workspace.runtime}
            evidenceArtifacts={workspace.evidenceArtifacts}
            investigations={workspace.investigations}
            equipment={workspace.equipment}
            jiraLinks={workspace.jiraLinks}
            onSearchJira={handleSearchJira}
            onLinkJiraIssue={handleLinkJiraIssue}
            onCreateJiraIssue={handleCreateJiraIssue}
            onOpenInvestigation={handleOpenInvestigation}
          />
        )}
      </AppShell>

      {/* Accessible Confirmation Dialog for Demo Reset */}
      {resetConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-demo-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !resetting) setResetConfirmOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#202521]/40 p-4 backdrop-blur-[1px]"
        >
          <div className="retrace-modal-enter w-full max-w-md rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] p-6 shadow-xl">
            <h2
              id="reset-demo-title"
              className="font-display text-base font-semibold text-[#202521]"
            >
              Reset Demonstration Dataset?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#555F58]">
              This restores the seeded CAL-014 / INV-044 demonstration records while preserving all equipment, usage records, failure events, investigations, and Jira links you created.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#202521] cursor-pointer transition-[background-color,transform] duration-150 active:scale-[0.97] hover:bg-[#EFF1EE]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleConfirmResetDemo()}
                className="rounded-[4px] bg-[#B83C35] px-4 py-2 text-xs font-semibold text-white cursor-pointer transition-[background-color,transform] duration-150 active:scale-[0.97] hover:bg-[#992F29] disabled:opacity-60"
              >
                {resetting ? 'Resetting...' : 'Reset demo data'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#FFFFFF',
            border: '1px solid #C7CEC8',
            color: '#202521',
            borderRadius: '4px',
            fontFamily: 'var(--font-sans)',
            fontSize: '12px',
          },
        }}
      />
    </>
  );
}

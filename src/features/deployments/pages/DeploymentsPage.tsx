import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, Plus, RefreshCw, Server } from 'lucide-react';
import { toast } from 'sonner';
import { useDeployments } from '@/features/deployments/hooks/useDeployments';
import { api } from '@/lib/api-client';
import { DeploymentTable } from '@/features/deployments/components/DeploymentTable';
import { DeleteModal, EmptyState, ErrorBanner, LoadingOverlay } from '@/shared/ui';

export default function DeploymentsPage() {
  const navigate = useNavigate();
  const {
    deployments,
    loading,
    error: pollError,
    refetch,
    clearError: clearPollError,
  } = useDeployments();

  const [pendingDelete, setPending] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Surface whichever error is currently active
  const error = deleteError ?? pollError;

  async function handleDelete() {
    if (!pendingDelete) return;
    const dep = deployments.find(d => d.suffix === pendingDelete);
    if (!dep) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deployDelete(dep.prefix, dep.suffix, dep.version ?? 'v1');
      toast.success('Deployment deleted successfully!');
      setPending(null);
      refetch();
    } catch {
      toast.error('Delete failed, check server connection.');
      setDeleteError('Delete failed, check server connection.');
      setPending(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      {/* Delete confirmation modal */}
      {pendingDelete && (
        <DeleteModal
          suffix={pendingDelete}
          deleting={deleting}
          onConfirm={handleDelete}
          onCancel={() => {
            setPending(null);
            setDeleteError(null);
          }}
        />
      )}

      <div className="grow flex flex-col items-center justify-start px-0 py-4 sm:p-8 pt-6 sm:pt-10 bg-slate-50/50 animate-in fade-in duration-500">
        <div className="w-full max-w-6xl flex flex-col gap-6 relative">
          {/* Page header */}
          <div className="flex flex-wrap items-end justify-between gap-4 pb-2 border-b border-slate-500">
            <div>
              <h1 className="text-2xl font-semibold text-slate-800 tracking-tight">Deployments</h1>
              <p className="text-sm font-semibold text-gray-500 mt-1">
                {loading
                  ? 'Fetching active deployments…'
                  : `Tracking ${deployments.length} running deployment${
                      deployments.length !== 1 ? 's' : ''
                    }`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                className="flex items-center justify-center gap-2 min-h-11 px-4 py-2.5 text-sm font-semibold text-gray-600 bg-white hover:bg-gray-200 active:translate-y-0.5 transition-all"
                onClick={() => navigate('/')}
                title="Back to Dashboard"
              >
                <Home size={15} />
                Home
              </button>
              <button
                className="flex shrink-0 items-center justify-center w-11 h-11 bg-white hover:bg-gray-200 hover:translate-y-px hover:translate-x-px text-gray-600 active:shadow-none active:translate-y-0.5 active:translate-x-0.5 transition-all"
                onClick={refetch}
                title="Refresh"
                aria-label="Refresh deployments"
              >
                <RefreshCw size={16} />
              </button>
              <button
                className="flex items-center justify-center gap-2 min-h-11 px-3 sm:px-5 py-2.5 font-bold whitespace-nowrap text-black hover:bg-gray-500 hover:text-white active:shadow-none active:translate-y-0.5 active:translate-x-0.5 transition-all"
                onClick={() => navigate('/deployments/new')}
              >
                <Plus size={16} strokeWidth={3} />
                New Deploy
              </button>
            </div>
          </div>

          {error && (
            <ErrorBanner
              message={error}
              onDismiss={() => {
                setDeleteError(null);
                clearPollError?.();
              }}
              className="mb-2"
            />
          )}

          {/* Table Container */}
          <div className="bg-white border border-gray-300 w-full relative">
            {loading && <LoadingOverlay message="Syncing network…" spinnerSize={16} />}
            {!loading && !error && deployments.length === 0 ? (
              <EmptyState
                title="No deployments yet"
                description="Deploy a function to see it here."
                icon={<Server size={28} />}
                action={
                  <button
                    type="button"
                    onClick={() => navigate('/deployments/new')}
                    className="min-h-11 border border-slate-300 px-4 text-xs font-bold uppercase tracking-wider text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    New Deploy
                  </button>
                }
              />
            ) : (
              <DeploymentTable deployments={deployments} onDelete={suffix => setPending(suffix)} />
            )}
          </div>
        </div>
      </div>
    </>
  );
}

import { X } from 'lucide-react';
import { ASSET_MANIFEST } from '../data/retraceData';

interface AssetManifestDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function AssetManifestDrawer({ open, onClose }: AssetManifestDrawerProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ReTRACE Platform Documentation and 3D Architecture Reference"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#202521]/45 p-4"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[6px] border border-[#C7CEC8] bg-[#FFFFFF] text-[#202521] shadow-[0_20px_50px_rgba(32,37,33,0.16)]">
        <div className="flex items-start justify-between gap-6 border-b border-[#DDE1DC] bg-[#F7F7F4] px-6 py-5">
          <div>
            <div className="font-mono-tabular text-xs font-semibold text-[#315B72]">
              Technical Documentation · Architecture Reference
            </div>
            <h3 className="font-display mt-1 text-xl font-semibold text-[#202521]">
              Laboratory Scene Mapping &amp; Equipment Inventory
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#515A55]">
              All cleanroom structures, precision instruments, staging benches, and displays in the
              3D scene are procedurally constructed with physically based materials and real-time
              HTML overlays. Below is the spatial zone breakdown and CAD target registry.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close documentation"
            className="rounded-[4px] border border-[#C7CEC8] bg-[#FFFFFF] p-2 text-[#515A55] cursor-pointer transition-colors hover:border-[#315B72] hover:text-[#202521] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315B72]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto divide-y divide-[#DDE1DC] px-6">
          {ASSET_MANIFEST.map((asset) => (
            <div
              key={asset.id}
              className="grid grid-cols-1 gap-5 py-5 md:grid-cols-12 md:items-center"
            >
              <div className="md:col-span-3">
                <img
                  src={asset.fallbackPreview}
                  alt={asset.sceneZone}
                  referrerPolicy="no-referrer"
                  className="aspect-video w-full rounded-[4px] border border-[#DDE1DC] object-cover"
                />
              </div>
              <div className="md:col-span-9 space-y-1.5 text-xs">
                <div className="font-display text-sm font-semibold text-[#202521]">
                  {asset.sceneZone}
                </div>
                <div className="font-mono-tabular font-medium text-[#315B72]">
                  {asset.targetGlbPath}
                </div>
                <p className="leading-relaxed text-[#515A55]">{asset.geometryComposition}</p>
                <p className="text-[#737D76]">{asset.productionRequirement}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

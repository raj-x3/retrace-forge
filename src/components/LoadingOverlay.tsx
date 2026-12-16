interface LoadingOverlayProps {
  visible: boolean;
}

export function LoadingOverlay({ visible }: LoadingOverlayProps) {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Initializing 3D Metrology Laboratory"
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-[#F7F7F4] px-6 text-[#202521] transition-opacity duration-500"
    >
      <div className="w-full max-w-sm space-y-4 text-center">
        <div className="font-display text-lg font-semibold tracking-[0.22em] text-[#202521]">
          RETRACE
        </div>
        <div className="h-[2px] w-full overflow-hidden bg-[#DDE1DC]">
          <div className="h-full w-2/3 bg-[#315B72] transition-all duration-700" />
        </div>
        <p className="text-xs font-medium text-[#515A55]">
          Preparing 3D metrology laboratory...
        </p>
      </div>
    </div>
  );
}

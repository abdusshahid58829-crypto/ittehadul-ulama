import { BottomSheet } from './BottomSheet';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'নিশ্চিত করুন',
  cancelLabel = 'বাতিল',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <BottomSheet open={open} onClose={onCancel} title={title} maxWidthClass="sm:max-w-sm">
      <p className="text-[15px] leading-relaxed text-[#3E504A]">{message}</p>
      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] flex-1 rounded-xl border border-[#DEE6E2] bg-white px-4 py-2.5 text-sm font-medium text-[#11221C] transition-colors hover:bg-[#EEF3F1]"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`min-h-[44px] flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors ${
            destructive
              ? 'bg-[#9F2B2B] hover:bg-[#822222]'
              : 'bg-[#0F5C46] hover:bg-[#0B4736]'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </BottomSheet>
  );
}

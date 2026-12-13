import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  busy = false,
  onConfirm,
  onCancel,
}) {
  const titleId = useId();
  const descriptionId = useId();
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    cancelRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !busy) {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, busy, onCancel]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          animate={{ opacity: 1 }}
          aria-describedby={descriptionId}
          aria-labelledby={titleId}
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          exit={{ opacity: 0 }}
          initial={{ opacity: 0 }}
          onClick={() => {
            if (!busy) {
              onCancel();
            }
          }}
          role="dialog"
          transition={{ duration: 0.16 }}
        >
          <motion.div
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-elevated"
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            onClick={(event) => event.stopPropagation()}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    tone === "danger"
                      ? "bg-rose-100 text-rose-600"
                      : "bg-brand-100 text-brand-600"
                  }`}
                >
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-slate-900" id={titleId}>
                    {title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600" id={descriptionId}>
                    {description}
                  </p>
                </div>
              </div>

              <button
                aria-label="Close confirmation dialog"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                disabled={busy}
                onClick={onCancel}
                type="button"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                className="btn btn-secondary"
                disabled={busy}
                onClick={onCancel}
                ref={cancelRef}
                type="button"
              >
                {cancelLabel}
              </button>
              <button
                className={`btn ${tone === "danger" ? "btn-danger" : "btn-primary"}`}
                disabled={busy}
                onClick={onConfirm}
                type="button"
              >
                {busy ? "Please wait…" : confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

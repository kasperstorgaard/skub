import { clsx } from "clsx/lite";
import type { DialogHTMLAttributes } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

import { openAsModal } from "@/lib/modal-dialog";

type Props = DialogHTMLAttributes<HTMLDialogElement> & {
  /** Where a click outside the dialog goes. Without it the actions are the only way out. */
  closeHref?: string;
};

// Server-rendered open: without JS it shows non-modal, as styles.css centres it.
// On mount it upgrades to modal.
export function Dialog({ className, children, closeHref, ...rest }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    if (ref.current) openAsModal(ref.current);
  }, []);

  return (
    <>
      {/* No JS: the dialog is not modal, so a link behind it is the outside. */}
      {closeHref && (
        <a
          href={closeHref}
          tabIndex={-1}
          aria-hidden="true"
          className="fixed inset-0 z-4 cursor-default"
        />
      )}
      <dialog
        ref={ref}
        data-modal
        data-closes={closeHref ? true : undefined}
        open
        className={clsx(
          "m-auto rounded-cond-2 max-sm:max-w-[90vw] max-w-lg shadow-4 z-5 min-w-92 lg:min-w-100",
          className,
        )}
        // Modal: a click on the backdrop lands on the dialog itself, not its content.
        onClick={(e) => {
          if (closeHref && e.target === e.currentTarget) {
            window.location.assign(closeHref);
          }
        }}
        {...rest}
      >
        <div className="flex flex-col gap-fl-3 p-fl-2">{children}</div>
      </dialog>
    </>
  );
}

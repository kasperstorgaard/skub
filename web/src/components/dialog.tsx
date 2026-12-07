import { clsx } from "clsx/lite";
import type { DialogHTMLAttributes } from "preact";

type Props = DialogHTMLAttributes<HTMLDialogElement>;

// Always open: without JS it shows non-modal, as styles.css centres it.
export function Dialog({ className, children, ...rest }: Props) {
  return (
    <dialog
      data-modal
      open
      className={clsx(
        "m-auto rounded-cond-2 max-sm:max-w-[90vw] max-w-lg shadow-4 z-5 min-w-92 lg:min-w-100",
        className,
      )}
      {...rest}
    >
      <div className="flex flex-col gap-fl-3 p-fl-2">{children}</div>
    </dialog>
  );
}

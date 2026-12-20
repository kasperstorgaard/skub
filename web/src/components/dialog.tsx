import { clsx } from "clsx/lite";
import type { DialogHTMLAttributes } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

type Props = DialogHTMLAttributes<HTMLDialogElement>;

// Server-rendered open: without JS it shows non-modal, as styles.css centres it.
// On mount it upgrades to modal; the way out is its action, so Escape is ignored.
export function Dialog({ className, children, ...rest }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    ref.current?.close();
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => e.preventDefault()}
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

import { ErrorAnimation } from "@/components/error-animation.tsx";
import { Header } from "@/components/header.tsx";
import { Main } from "@/components/main.tsx";

type Props = {
  status: number;
  title: string;
  message: string;
  /** Development only. */
  details?: string;
};

export function ErrorView({ status, title, message, details }: Props) {
  return (
    <>
      <Main className="md:max-lg:row-span-full">
        <Header back={{ href: "/" }} />

        <div className="flex flex-col gap-fl-2 py-fl-3">
          <ErrorAnimation status={status}>
            <div className="flex col-[2/8] row-[2/4] items-center justify-center bg-surface-2 h-full w-full px-2">
              <h1 className="text-brand text-fl-2 leading-flat">{title}</h1>
            </div>
          </ErrorAnimation>

          <p className="text-fl-1 text-text-2">{message}</p>

          {details && (
            <pre className="text-00 text-text-2 whitespace-pre-wrap break-words">
              {details}
            </pre>
          )}
        </div>
      </Main>
    </>
  );
}

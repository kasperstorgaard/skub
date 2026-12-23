import { ErrorAnimation } from "@/components/error-animation.tsx";
import { Header } from "@/components/header.tsx";
import { Main } from "@/components/main.tsx";
import { Panel } from "@/components/panel.tsx";

type Props = {
  status: number;
  title: string;
  message: string;
};

export function ErrorView({ status, title, message }: Props) {
  return (
    <>
      <Main className="max-lg:row-span-full">
        <Header back={{ href: "/" }} />

        <div className="flex flex-col gap-fl-2 py-fl-3">
          <ErrorAnimation status={status}>
            <div className="flex col-[2/8] row-[2/4] items-center justify-center bg-surface-2 h-full w-full px-2">
              <h1 className="text-brand text-fl-2 leading-flat">{title}</h1>
            </div>
          </ErrorAnimation>

          <p className="text-fl-1 text-text-2">{message}</p>
        </div>
      </Main>

      <Panel />
    </>
  );
}

import { Logo, Symbol } from "@/components/kit";

/** Le symbole officiel, agrandi et recadré, sert de visuel : aucune forme inventée. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <main className="flex flex-col px-6 py-8 sm:px-12 lg:px-16">
        <Logo className="h-14 self-start" />
        <div className="my-auto w-full max-w-sm py-12">{children}</div>
        <p className="text-[.8125rem] text-grey">Plateforme réservée aux collaborateurs autorisés. Opérée par Fanystyle.</p>
      </main>
      <aside aria-hidden className="relative hidden overflow-hidden bg-night lg:block">
        <Symbol className="absolute -right-[6%] -bottom-[9%] h-[78%] w-auto" />
        <p className="absolute top-14 left-12 max-w-[15ch] font-heading text-4xl leading-[1.12] font-bold text-white xl:text-5xl">Les goodies du Groupe, au même endroit.</p>
      </aside>
    </div>
  );
}

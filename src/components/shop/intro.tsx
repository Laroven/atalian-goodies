/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
import { mediaUrl } from "@/lib/media";
/** En-tête illustré des univers (kits, supports), même découpe à 24° que l'accueil. */
export const Intro = ({ title, text, image, children }: { title: string; text: string; image?: string; children?: React.ReactNode }) => (
  <section className="relative isolate mb-10 overflow-hidden rounded-2xl bg-orange-tint lg:min-h-64">
    {image && <><img src={mediaUrl(image, 1600)} alt="" width={1600} height={640} className="h-44 w-full object-cover sm:h-56 lg:absolute lg:inset-y-0 lg:right-0 lg:-z-10 lg:h-full lg:w-[58%]" />
      <svg aria-hidden viewBox="0 0 120 256" preserveAspectRatio="none" className="absolute inset-y-0 left-[42%] -z-10 hidden h-full w-30 lg:block"><path fill="#FDF1EA" d="M-2 0H112V256H-2Z" /><path fill="#fff" d="M112 0h8v256h-8z" /></svg></>}
    <div className="flex flex-col justify-center px-6 py-8 sm:px-10 lg:min-h-64 lg:w-[46%] lg:py-10"><h1 className="text-[1.9rem] leading-tight font-bold sm:text-[2.35rem]">{title}</h1><p className="mt-3 max-w-md text-[1.0313rem] text-grey">{text}</p>{children && <div className="mt-6 flex flex-wrap gap-3">{children}</div>}</div>
  </section>
);

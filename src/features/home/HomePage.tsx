import { useQuery } from '@tanstack/react-query';
import type { CSSProperties, ReactNode } from 'react';
import { isDemoId } from '@/core/services/demoData.ts';
import { useServices } from '@/shared/lib/services.ts';

const BRAND = './brand/';

/** Temporada do evento real mais recente; sem evento real, o ano do relógio. */
function seasonLabel(events: { id: string; season: string }[] | undefined): string {
  const real = events?.find((event) => !isDemoId(event.id));
  return `Temporada ${real?.season ?? new Date().getFullYear()}`;
}

/** Tela de abertura. Única página que usa a fotografia da equipe. */
export function HomePage({ notices }: { notices: ReactNode }) {
  const { liveScouting } = useServices();
  const events = useQuery({ queryKey: ['live', 'events'], queryFn: () => liveScouting.listEvents() });

  return (
    <div className="relative isolate flex min-h-svh flex-col overflow-hidden bg-[#0e0f12] text-white">
      <picture>
        <source media="(max-width: 720px)" srcSet={`${BRAND}equipe-720.jpg`} />
        <img
          src={`${BRAND}equipe-1280.jpg`}
          alt="Equipe Steel Bulls 9460 reunida ao lado do robô"
          width={1280}
          height={960}
          fetchPriority="high"
          decoding="async"
          className="sb-hero-photo absolute inset-0 -z-20 h-full w-full object-cover object-[50%_35%]"
        />
      </picture>
      {/* Escurece para garantir a leitura e puxa o vermelho da marca. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(14_15_18/0.86)_0%,rgb(14_15_18/0.5)_50%,rgb(14_15_18/0.12)_100%),linear-gradient(0deg,rgb(14_15_18/0.9)_0%,transparent_35%),linear-gradient(135deg,rgb(122_15_20/0.35),transparent_50%)]"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
        <span className="sb-display tracking-widest text-[#d9a520]">FRC 9460</span>
        <span className="flex flex-wrap items-center gap-3">
          {notices}
          <a className="text-white/80 underline" href="#/configuracoes">
            Configurações
          </a>
        </span>
      </div>

      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-6 px-4 pb-16 md:flex-row md:items-center md:gap-10">
        {/*
          O escudo é o arquivo original, sem recorte nem edição. Como o JPEG tem fundo branco,
          ele fica num halo claro com bordas esfumadas (máscara), sem moldura quadrada.
        */}
        <div
          className="sb-in sb-hero-glow flex aspect-square w-52 shrink-0 items-center justify-center self-start bg-white [mask-image:radial-gradient(closest-side,#000_74%,transparent_100%)] sm:w-64 md:order-2 md:w-80"
          style={{ '--n': 0 } as CSSProperties}
        >
          <img
            src={`${BRAND}steel-bulls-escudo.jpg`}
            alt="Escudo Steel Bulls #9460"
            width={477}
            height={561}
            className="h-[70%] w-auto"
          />
        </div>
        <div className="space-y-4 md:order-1 md:flex-1">
          <p className="sb-in sb-display text-sm text-[#d9a520]" style={{ '--n': 1 } as CSSProperties}>
            FRC 9460 · {seasonLabel(events.data)}
          </p>
          <h1 className="sb-in sb-display text-4xl leading-none sm:text-5xl md:text-6xl" style={{ '--n': 2 } as CSSProperties}>
            Steel Bulls
            <span className="block text-[#e5353f]">Scouting System</span>
          </h1>
          <p className="sb-in max-w-md text-white/80" style={{ '--n': 3 } as CSSProperties}>
            O SBSS informa. O Drive Team decide.
          </p>
          <a
            href="#/painel"
            className="sb-in sb-press inline-block rounded-lg bg-[#c4161f] px-8 py-3 text-lg font-semibold text-white shadow-lg hover:bg-[#d91c26] focus-visible:outline-2 focus-visible:outline-[#d9a520]"
            style={{ '--n': 4 } as CSSProperties}
          >
            Entrar no sistema
          </a>
        </div>
      </div>
      <div aria-hidden="true" className="h-1 bg-gradient-to-r from-[#7a0f14] via-[#c4161f] to-[#d9a520]" />
    </div>
  );
}

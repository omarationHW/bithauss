import { MEMBERSHIP_TRIAL_DAYS } from "@bithauss/config";
import { ShieldBrc } from "@/components/ui/shield-brc";
import { formatCount, getPlatformStats } from "@/lib/platform-stats";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const live = await getPlatformStats();
  const stats = [
    ...(live
      ? [
          { value: formatCount(live.properties), label: "Propiedades publicadas" },
          { value: formatCount(live.cities), label: "Municipios" },
        ]
      : []),
    { value: `${MEMBERSHIP_TRIAL_DAYS} días`, label: "De prueba gratis" },
  ];

  return (
    <div className="flex min-h-screen">
      {/* Left branding panel - hidden on mobile */}
      <div className="relative hidden w-1/2 overflow-hidden bg-gradient-to-br from-primary via-[var(--brand-blue)] to-[var(--brand-navy)] lg:flex lg:flex-col lg:items-center lg:justify-center">
        {/* Decorative circles */}
        <div className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-white/5" />
        <div className="absolute -bottom-16 -right-16 h-80 w-80 rounded-full bg-white/5" />
        <div className="absolute left-1/4 top-1/4 h-40 w-40 rounded-full bg-white/5" />

        <div className="relative z-10 max-w-md space-y-6 px-12 text-center text-white">
          <div className="flex items-center justify-center gap-3">
            <ShieldBrc className="h-12 w-12" />
            <span className="text-4xl font-bold tracking-tight">BitHauss</span>
          </div>
          <p className="text-xl font-medium text-blue-100">
            Bienes Raíces Certificados
          </p>
          <p className="text-sm leading-relaxed text-blue-100/90">
            Portal inmobiliario con CRM y certificación BRC: cada expediente
            pasa por revisión documental y validación notarial antes de
            certificarse.
          </p>
          <div className="mx-auto h-px w-16 bg-white/20" />
          <dl className="flex items-start justify-center gap-8 text-xs text-blue-100/80">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col-reverse text-center">
                <dt className="mt-1">{s.label}</dt>
                <dd className="text-2xl font-bold text-white">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Right content panel */}
      <div className="flex w-full flex-1 items-center justify-center lg:w-1/2">
        {children}
      </div>
    </div>
  );
}

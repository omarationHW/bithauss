import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, Scale, Cpu, Wallet, Headphones, ShieldCheck, Stamp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ShieldBrc } from '@/components/ui/shield-brc'
import { BrcExclusionNotice } from '@/components/ui/brc-exclusion-notice'

export const metadata: Metadata = {
  title: 'Cómo funciona la certificación BRC',
  alternates: { canonical: '/como-funciona' },
  description:
    'Descubre como funciona BitHauss: la plataforma mas segura para comprar, vender e invertir en bienes raices en Mexico con certificacion BRC.',
}

/* -------------------------------------------------------------------------- */
/*  Data                                                                      */
/* -------------------------------------------------------------------------- */

const buyerSteps = [
  {
    title: 'Busca',
    description: 'Explora propiedades verificadas con filtros avanzados',
    image: 'https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/Busca.png',
    bg: 'bg-gray-100',
  },
  {
    title: 'Verifica',
    description: 'Revisa el certificado BRC y la validación notarial de cada propiedad',
    image: 'https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/opt/Verifica.webp',
    bg: 'bg-gray-100',
  },
  {
    title: 'Compra con seguridad',
    description: 'Realiza tu compra con total confianza y respaldo jurídico',
    image: 'https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/opt/COMPRA-CON-SEGURIDAD.webp',
    bg: 'bg-primary',
    textWhite: true,
    fullImage: true,
  },
]

const sellerSteps = [
  {
    title: 'Publica',
    description: 'Sube tu propiedad con fotos, descripción y documentación',
    image: 'https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/opt/Publica.webp',
    bg: 'bg-gray-100',
  },
  {
    title: 'Certifica',
    description: 'Solicita el certificado BRC para aumentar la confianza y visibilidad',
    image: 'https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/opt/CERTIFICA.webp',
    bg: 'bg-gray-100',
  },
  {
    title: 'Cierra Tratos',
    description: 'Recibe leads calificados y gestiona todo desde tu dashboard',
    image: 'https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/opt/CIERRA-TRATOS.webp',
    bg: 'bg-emerald-500',
    textWhite: true,
    fullImage: true,
  },
]

const brcSteps = [
  {
    title: 'Solicitud',
    description: 'El broker o vendedor solicita la certificación BRC para su propiedad.',
    image: 'https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/opt/Solicitud-jpg.webp',
  },
  {
    title: 'Carga de documentos',
    description: 'Se suben escritura, identificación oficial, comprobante predial y más.',
    image: 'https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/Carga-De-Documentos.jpg',
  },
  {
    title: 'Primera revisión',
    description: 'Nuestro equipo Legal efectúa la revisión documental del expediente, apoyado en Inteligencia Artificial.',
    image: 'https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/opt/Primera-Revision.webp',
  },
  {
    title: 'Validación notarial',
    description: 'Un Notario Público revisa a fondo la documentación legal y el status del inmueble.',
    image: 'https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/opt/Validacion-Notarial-jpg.webp',
  },
  {
    title: 'Certificado digital',
    description: 'Se emite el Certificado BRC con sello digital verificable.',
    image: 'https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/marca/escudo-brc.webp',
    seal: true,
  },
]

const benefits = [
  {
    title: 'Seguridad Jurídica',
    description: 'Validación notarial de cada propiedad',
    icon: Scale,
  },
  {
    title: 'Tecnología de Punta',
    description: 'Plataforma moderna y rápida',
    icon: Cpu,
  },
  {
    title: 'Precios Accesibles',
    description: 'Planes desde $499 MXN/mes',
    icon: Wallet,
  },
  {
    title: 'Soporte Dedicado',
    description: 'Equipo de soporte en español 24/7',
    icon: Headphones,
  },
  {
    title: 'Sin Fraudes',
    description: 'Protección contra fraudes inmobiliarios',
    icon: ShieldCheck,
  },
  {
    title: 'Notarios Públicos en México',
    description: 'Notarios certificados en México',
    icon: Stamp,
  },
]

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function ComoFuncionaPage() {
  return (
    <main className="min-h-screen">
      {/* ================================================================== */}
      {/*  1. Hero                                                           */}
      {/* ================================================================== */}
      <section className="relative overflow-hidden min-h-[65vh] flex items-end pt-[var(--header-offset)]">
        {/* Background gradient */}
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(135deg, var(--brand-from) 0%, var(--brand-to) 100%)',
          }}
        />

        {/* Right image - full height */}
        <div className="absolute right-0 top-0 bottom-0 w-1/2 hidden md:block">
          <Image
            src="https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/opt/Hero.webp"
            alt="BitHauss"
            fill
            className="object-contain object-right-bottom"
          />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 w-full pb-12 pt-36">
          {/* Left text */}
          <div className="text-white max-w-lg">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl leading-tight">
              ¿Cómo funciona BitHauss?
            </h1>
            <p className="mt-4 text-lg sm:text-xl leading-relaxed text-white/90">
              La plataforma más segura para comprar, vender e invertir en bienes raíces en México
            </p>
            <Button
              asChild
              className="mt-6 bg-white hover:bg-white/90"
            >
              <Link
                href="/auth/registro"
                style={{
                  background: 'white',
                  WebkitBackgroundClip: 'unset',
                }}
              >
                <span
                  className="font-semibold"
                  style={{
                    background: 'linear-gradient(135deg, var(--brand-from), var(--brand-to))',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  Comienza tu verificación
                </span>
              </Link>
            </Button>

            {/* Mini features */}
            <div className="mt-8 grid grid-cols-3 gap-4">
              <div>
                <div className="flex items-center mb-2">
                  {/* Circle 1 */}
                  <div className="relative h-12 w-12 rounded-full overflow-hidden">
                    <Image src="https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/opt/Casa1.webp" alt="" fill className="object-cover" />
                    <div
                      className="absolute top-0.5 right-0.5 h-4 w-4 rounded-full flex items-center justify-center"
                      style={{ background: 'linear-gradient(135deg, var(--brand-from), var(--brand-to))' }}
                    >
                      <ShieldBrc className="h-3 w-3 text-white" />
                    </div>
                  </div>
                  {/* Circle 2 */}
                  <div className="relative h-12 w-12 rounded-full overflow-hidden -ml-3">
                    <Image src="https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/opt/casa2.webp" alt="" fill className="object-cover" />
                    <div
                      className="absolute top-0.5 right-0.5 h-4 w-4 rounded-full flex items-center justify-center"
                      style={{ background: 'linear-gradient(135deg, var(--brand-from), var(--brand-to))' }}
                    >
                      <ShieldBrc className="h-3 w-3 text-white" />
                    </div>
                  </div>
                  {/* Plus square */}
                  <div className="h-10 w-10 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center -ml-2">
                    <span className="text-white text-lg font-light">+</span>
                  </div>
                </div>
                <p className="text-xs text-white/70 leading-snug text-justify">
                  Verificamos a fondo la documentación legal y el status del Inmueble
                </p>
              </div>
              <div>
                <div className="mb-2 h-16 w-16 rounded-full bg-white/10 flex items-center justify-center">
                  <ShieldBrc className="h-10 w-10 text-white" />
                </div>
                <p className="text-xs text-white/70 leading-snug text-justify">
                  Emitimos el Certificado BRC con sello digital verificable ante notario
                </p>
              </div>
              <div>
                <div
                  className="mb-2 h-11 w-11 rounded-full flex items-center justify-center"
                  style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #DBDBDB 100%)' }}
                >
                  <ArrowRight className="h-5 w-5 text-primary rotate-[-90deg]" />
                </div>
                <p className="text-xs text-white/70 leading-snug text-justify">
                  Tu propiedad recibirá el mayor número de compradores
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/*  2. Para Compradores                                               */}
      {/* ================================================================== */}
      <section className="px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="mb-12 text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Para Compradores
            </h2>
            <p className="text-muted-foreground mt-3">
              Encuentra tu propiedad ideal con la seguridad que mereces
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {buyerSteps.map((step) => (
              <div
                key={step.title}
                className={`rounded-2xl overflow-hidden ${step.bg} ${step.textWhite ? 'text-white' : ''} transition-all duration-300 hover:shadow-lg hover:-translate-y-1`}
              >
                <div className={`relative overflow-hidden ${step.fullImage ? 'h-60' : 'h-64'}`}>
                  <Image
                    src={step.image}
                    alt={step.title}
                    fill
                    className={step.fullImage ? "object-cover scale-110" : "object-contain p-0 scale-110"}
                  />
                </div>
                <div className="p-5">
                  <h3 className="text-lg font-bold">{step.title}</h3>
                  <p className={`text-sm mt-1 leading-relaxed ${step.textWhite ? 'text-white/80' : 'text-muted-foreground'}`}>
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/*  3. Para Brokers y Vendedores                                      */}
      {/* ================================================================== */}
      <section className="px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="mb-12 text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Para Brokers y Vendedores
            </h2>
            <p className="text-muted-foreground mt-3">
              Publica, certifica y cierra tratos con herramientas profesionales
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {sellerSteps.map((step) => (
              <div
                key={step.title}
                className={`rounded-2xl overflow-hidden ${step.bg} ${step.textWhite ? 'text-white' : ''} transition-all duration-300 hover:shadow-lg hover:-translate-y-1`}
              >
                <div className={`relative overflow-hidden ${step.fullImage ? 'h-60' : 'h-52'}`}>
                  <Image
                    src={step.image}
                    alt={step.title}
                    fill
                    className={step.fullImage ? "object-cover scale-110" : "object-contain p-2"}
                  />
                </div>
                <div className="p-5">
                  <h3 className="text-lg font-bold">{step.title}</h3>
                  <p className={`text-sm mt-1 leading-relaxed ${step.textWhite ? 'text-white/80' : 'text-muted-foreground'}`}>
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/*  4. El Proceso BRC                                                 */}
      {/* ================================================================== */}
      <section className="border-y border-border/60 bg-white px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          {/* Encabezado: se queda fijo mientras se leen los pasos */}
          <div className="lg:sticky lg:top-[calc(var(--header-offset)+2rem)] lg:self-start">
            <p className="text-sm font-semibold text-primary">Certificación BRC</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Así certificamos una propiedad
            </h2>
            <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
              Cinco pasos, de la solicitud al certificado. Cada expediente lo
              revisa nuestro equipo Legal y lo valida un Notario Público.
            </p>
            <BrcExclusionNotice className="mt-6 max-w-md" />
            <Button asChild className="mt-8">
              <Link href="/auth/registro">
                Comienza tu solicitud
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          {/* Pasos */}
          <ol className="border-t border-border">
            {brcSteps.map((step, index) => (
              <li
                key={step.title}
                className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 border-b border-border py-6 sm:grid-cols-[4rem_minmax(0,1fr)_8.5rem] sm:gap-x-6 sm:py-8"
              >
                <span
                  aria-hidden="true"
                  className="text-3xl font-bold tabular-nums leading-none text-primary/30 sm:text-4xl"
                  style={{ fontFamily: 'Barlow, Inter, sans-serif' }}
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <h3 className="text-lg font-semibold leading-snug sm:text-xl">
                    <span className="sr-only">Paso {index + 1}: </span>
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
                    {step.description}
                  </p>
                </div>
                <div className="hidden sm:block">
                  {step.seal ? (
                    <div className="flex h-24 w-full items-center justify-center rounded-lg bg-muted/60 sm:w-[8.5rem]">
                      <Image src={step.image} alt="" width={52} height={60} />
                    </div>
                  ) : (
                    <div className="relative h-24 w-full overflow-hidden rounded-lg sm:w-[8.5rem]">
                      <Image
                        src={step.image}
                        alt=""
                        fill
                        sizes="(max-width: 640px) 80vw, 136px"
                        className="object-cover"
                      />
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ================================================================== */}
      {/*  5. Por qué BitHauss                                               */}
      {/* ================================================================== */}
      <section className="px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="mb-12 text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              ¿Por qué{' '}
              <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">BitHauss</span>
              ?
            </h2>
            <p className="text-muted-foreground mt-3">
              Las razones por las que los profesionales confían en nosotros
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {benefits.map((benefit) => {
              const Icon = benefit.icon
              return (
                <div
                  key={benefit.title}
                  className="rounded-2xl border border-border/50 bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="mb-3 h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
                  </div>
                  <h3 className="font-semibold text-foreground">{benefit.title}</h3>
                  <p className="text-sm text-muted-foreground mt-1">{benefit.description}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/*  6. CTA                                                            */}
      {/* ================================================================== */}
      <section className="px-4 pt-16 sm:px-6 sm:pt-20 lg:px-8 pb-0 mb-[-120px] relative z-10">
        <div className="mx-auto max-w-5xl">
          <div className="rounded-3xl bg-gray-50 overflow-hidden shadow-lg">
            <div className="grid md:grid-cols-2 gap-8">
              <div className="p-8 sm:p-12 flex flex-col justify-center">
                <h2 className="text-2xl sm:text-3xl font-bold">
                  ¿Listo para empezar?
                </h2>
                <p className="mt-4 text-muted-foreground leading-relaxed">
                  Únete a la plataforma de bienes raíces más segura de México. Tu
                  próxima propiedad te está esperando.
                </p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Button
                    asChild
                    className="border-0 text-white"
                    style={{
                      background: 'linear-gradient(135deg, var(--brand-from), var(--brand-to))',
                    }}
                  >
                    <Link href="/auth/registro">
                      Registrarse Gratis
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>

                  <Button asChild variant="outline">
                    <a href="tel:+525544420222">Agendar Demo</a>
                  </Button>
                </div>

                <p className="mt-4 text-xs text-muted-foreground">
                  Sin tarjeta de crédito requerida · Configuración en 5 minutos
                </p>
              </div>

              <div className="relative min-h-[300px] hidden md:block">
                <Image
                  src="https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/opt/Listo-para-empezar.webp"
                  alt="Listo para empezar"
                  fill
                  className="object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}

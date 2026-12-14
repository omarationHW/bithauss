import Image from 'next/image'
import { Lock, QrCode, FileCheck } from 'lucide-react'
import { ShieldBrc } from '@/components/ui/shield-brc'
import { BrcExclusionNotice } from '@/components/ui/brc-exclusion-notice'

const features = [
  {
    icon: Lock,
    title: 'Cifrado bancario AES-256',
    description:
      'Todos tus datos viajan y se almacenan cifrados con el mismo estándar que usan los bancos. Nadie puede interceptarlos.',
  },
  {
    icon: QrCode,
    title: 'Certificado verificable en línea',
    description:
      'Cada Certificado BRC tiene folio único, huella digital y un código QR que lo valida contra nuestro registro oficial. Una copia alterada no pasa la verificación.',
  },
  {
    icon: FileCheck,
    title: 'Validación notarial digital',
    description:
      'Cada propiedad pasa por revisión de Notarios certificados antes de recibir su BRC. Un proceso legal con respaldo humano.',
  },
  {
    icon: ShieldBrc,
    title: 'Protección comprador y vendedor',
    description:
      'Verificamos identidad, documentos y estatus jurídico del inmueble antes de que firmes cualquier acuerdo.',
  },
]

/**
 * Seguridad y BRC en "Nosotros". Diseño sobrio a propósito: foto, texto y una
 * lista con líneas finas; sin orbes, brillos ni tarjetas de colores.
 */
export function SecurityBrcSection() {
  return (
    <section className="bg-white px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
      <div className="mx-auto grid max-w-6xl items-start gap-12 lg:grid-cols-2 lg:gap-16">
        <div className="relative mx-auto aspect-[4/3] w-full max-w-md sm:aspect-[4/5] lg:max-h-[calc(100vh-var(--header-offset)-4rem)] overflow-hidden rounded-2xl lg:sticky lg:top-[calc(var(--header-offset)+2rem)]">
          <Image
            src="https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/opt/Seguridad.webp"
            alt="Asesor mostrando el escudo del Certificado BRC"
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
          />
        </div>

        <div>
          <p className="text-sm font-semibold text-primary">Seguridad de nivel bancario</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Tus datos y tu propiedad,{' '}
            <span className="text-primary">100% protegidos</span>
          </h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Combinamos cifrado bancario, certificados verificables en línea y
            validación notarial para que cada transacción sea segura y transparente.
          </p>
          <BrcExclusionNotice className="mt-6" />

          <ul className="mt-10 grid gap-x-10 sm:grid-cols-2">
            {features.map((feat) => {
              const Icon = feat.icon
              return (
                <li key={feat.title} className="border-t border-border py-6">
                  <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h3 className="mt-3 font-semibold leading-snug text-foreground">
                    {feat.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {feat.description}
                  </p>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}

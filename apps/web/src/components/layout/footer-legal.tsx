import Link from 'next/link'
import { LEGAL_PATH } from '@/lib/legal-content'

const LINKS = [
  { href: LEGAL_PATH.terminos, label: 'Términos y Condiciones' },
  { href: LEGAL_PATH.politica, label: 'Política de Seguridad' },
  { href: LEGAL_PATH.privacidad, label: 'Aviso de Privacidad' },
]

export function FooterLegal() {
  return (
    <ul className="space-y-2.5">
      {LINKS.map((l) => (
        <li key={l.href}>
          <Link href={l.href} className="text-sm text-background transition-colors hover:text-background/70">
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  )
}

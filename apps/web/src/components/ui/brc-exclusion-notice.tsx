import { AlertTriangle } from "lucide-react"
import { cn } from "@/lib/utils"

interface BrcExclusionNoticeProps {
  className?: string
  variant?: "default" | "compact"
}

export function BrcExclusionNotice({ className, variant = "default" }: BrcExclusionNoticeProps) {
  if (variant === "compact") {
    return (
      <div
        className={cn(
          "flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900",
          className,
        )}
        role="note"
      >
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
        <span>
          <strong className="font-bold">Importante:</strong> No verificamos terrenos, remates ni preventas.
        </span>
      </div>
    )
  }

  // Nota sobria: una línea de acento a la izquierda y el texto en el color
  // normal. Antes era una caja amarilla con título en mayúsculas que gritaba
  // más que el contenido principal de la página.
  return (
    <div
      className={cn(
        "border-l-2 border-amber-500 py-1 pl-4 text-left text-sm leading-relaxed text-foreground/80",
        className,
      )}
      role="note"
    >
      <strong className="font-semibold text-foreground">Importante:</strong>{" "}
      BitHauss <strong className="font-semibold text-foreground">no verifica terrenos, remates ni preventas</strong>. La certificación BRC aplica únicamente a propiedades edificadas.
    </div>
  )
}

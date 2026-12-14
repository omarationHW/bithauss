import Image from "next/image";
import { cn } from "@/lib/utils";

export const BRC_SEAL_SHIELD =
  "https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/marca/escudo-brc.webp";

const SIZES = {
  sm: { shield: 28, text: "text-[11px]" },
  md: { shield: 40, text: "text-sm" },
  lg: { shield: 64, text: "text-xl" },
} as const;

/**
 * Sello BRC (identidad 2027): escudo 3D con palomita + "BRC". Va sobre la foto
 * de una propiedad SOLO cuando tiene Certificado BRC emitido — mostrarlo en
 * una propiedad sin certificar prometería una verificación que no existe.
 *
 * "BRC" es texto real (no parte de la imagen) para que se lea nítido en
 * cualquier tamaño; la sombra lo separa de fotos claras.
 */
export function BrcSeal({
  size = "md",
  className,
}: {
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const s = SIZES[size];
  return (
    <div
      role="img"
      aria-label="Propiedad con Certificado BRC"
      className={cn("pointer-events-none flex flex-col items-center", className)}
    >
      <Image
        src={BRC_SEAL_SHIELD}
        alt=""
        width={s.shield}
        height={Math.round(s.shield * 1.14)}
        className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)]"
      />
      <span
        className={cn(
          "-mt-0.5 font-black leading-none tracking-wide text-white",
          s.text,
        )}
        style={{
          fontFamily: "Barlow, Inter, sans-serif",
          textShadow: "0 1px 2px rgba(0,0,0,0.55), 0 0 8px rgba(0,0,0,0.25)",
        }}
      >
        BRC
      </span>
    </div>
  );
}

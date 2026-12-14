"use client";

import { BrcSeal } from "@/components/brc/brc-seal";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import {
  MapPin,
  BedDouble,
  Bath,
  Ruler,
  Car,
  ChevronRight,
  Heart,
  Share2,
  Check,
  ArrowLeft,
  Bed,
  Maximize,
  Calendar,
  X,
  ChevronLeft,
  Loader2,
  Download,
} from "lucide-react";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { createClient } from "@/lib/supabase/client";
import {
  LIMITS,
  validateEmail,
  validateMessage,
  validateName,
  validatePhone,
} from "@/lib/form-validation";
import { shortPath } from "@/lib/short-link";
import { ShieldBrc } from '@/components/ui/shield-brc'
import { FichaTecnicaTemplate } from "@/components/propiedades/ficha-tecnica-template";
import { PropertyVideoGallery } from "@/components/propiedades/property-video-gallery";
import { splitPropertyMedia } from "@/lib/property-video";
import { BRC_STATUS_LABELS, isBrcInProgress } from "@/lib/brc-notarial";
import { FichaOptionsDialog } from "@/components/propiedades/ficha-options-dialog";
import {
  DEFAULT_FICHA_OPTIONS,
  readFichaOptions,
  saveFichaOptions,
  type FichaOptions,
} from "@/components/propiedades/ficha-options";
import { downloadFichaTecnica } from "@/lib/download-ficha-tecnica";
import { logError } from "@/lib/log";
import { cleanPhotoSrc } from "@/lib/clean-photo";
import { propertyOperationLabel } from "@/components/propiedades/property-operations";
import {
  PROPERTY_FIELD_META,
  getPropertyFieldLabel,
  getVisibleFields,
  isFieldVisible,
} from "@/lib/property-fields";

interface Property {
  id: string;
  owner_id: string;
  title: string;
  slug: string;
  description: string;
  type: string;
  operation: string;
  status: string;
  price: number;
  price_sale: number | null;
  price_rent: number | null;
  currency: string;
  accepts_crypto: boolean;
  show_price: boolean;
  area_total: number;
  area_built: number;
  bedrooms: number;
  bathrooms: number;
  half_bathrooms: number | null;
  parking_spaces: number;
  floors: number;
  floor_number: number | null;
  maintenance_fee: number | null;
  /** Matrix rows added in migration 027. */
  age_years: number | null;
  private_units: number | null;
  /** Tri-state: null means the publisher never answered. */
  is_furnished: boolean | null;
  applies_traspaso: boolean | null;
  has_service_room: boolean;
  has_storage: boolean;
  /** Tri-state since migration 027 (see is_furnished). */
  has_terrace: boolean | null;
  has_laundry_room: boolean;
  has_integrated_kitchen: boolean;
  address_line: string;
  neighborhood: string;
  city: string;
  state: string;
  zip_code: string;
  latitude: number;
  longitude: number;
  show_address: boolean;
  amenities: string[];
  featured_image_url: string;
  brc_status: string;
  brc_certificate_id: string;
  view_count: number;
  lead_count: number;
  published_at: string;
  created_at: string;
}

interface PropertyMedia {
  id: string;
  property_id: string;
  url: string;
  media_type: string;
  /** UPLOAD | YOUTUBE | VIMEO for VIDEO rows; null for photos (migración 030). */
  provider: string | null;
  external_id: string | null;
  thumbnail_url: string | null;
  alt_text: string;
  sort_order: number;
}

interface SimilarProperty {
  id: string;
  title: string;
  city: string;
  state: string;
  price: number;
  currency: string;
  operation: string;
  bedrooms: number;
  bathrooms: number;
  area_total: number;
  featured_image_url: string;
  brc_status: string;
}

function formatPrice(price: number, currency: string): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: currency || "MXN",
    // "$" aquí y la clave de moneda la añade quien llama: es-MX escribe
    // "USD 7,000,000" y quedaba "USD 7,000,000 USD".
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);
}

function formatTimeAgo(dateString: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMinutes < 60) {
    return `Publicado hace ${diffMinutes} minuto${diffMinutes !== 1 ? "s" : ""}`;
  }
  if (diffHours < 24) {
    return `Publicado hace ${diffHours} hora${diffHours !== 1 ? "s" : ""}`;
  }
  if (diffDays < 30) {
    return `Publicado hace ${diffDays} día${diffDays !== 1 ? "s" : ""}`;
  }
  return `Publicado el ${date.toLocaleDateString("es-MX")}`;
}


/**
 * Render the price block for the listing. When `show_price` is false we
 * return the "consultar" placeholder, regardless of operation. When the
 * operation is VENTA_RENTA we surface both amounts on separate lines.
 */
function renderPrice(property: Property): { lines: { amount: string; suffix?: string }[]; consult: boolean } {
  if (!property.show_price) {
    return { lines: [{ amount: "Precio a consultar" }], consult: true };
  }
  const cur = property.currency || "MXN";
  const lines: { amount: string; suffix?: string }[] = [];
  if (property.operation === "VENTA_RENTA") {
    const sale = property.price_sale ?? property.price;
    const rent = property.price_rent;
    if (sale) lines.push({ amount: `${formatPrice(sale, cur)} ${cur}`, suffix: " · Venta" });
    if (rent) lines.push({ amount: `${formatPrice(rent, cur)} ${cur}`, suffix: "/mes · Renta" });
  } else if (property.operation === "RENTA") {
    const rent = property.price_rent ?? property.price;
    lines.push({ amount: `${formatPrice(rent, cur)} ${cur}`, suffix: "/mes" });
  } else {
    const amount = property.price_sale ?? property.price;
    lines.push({ amount: `${formatPrice(amount, cur)} ${cur}` });
  }
  return { lines, consult: false };
}

function buildMapEmbedUrl(
  lat: number | null,
  lng: number | null,
  neighborhood: string,
  city: string,
  state: string,
  showAddress: boolean = true,
): string {
  const googleKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  // When the owner opted out of publishing the exact address, never render
  // a pin at lat/lng — fall back to a neighborhood-level query.
  if (!showAddress) {
    const q = encodeURIComponent(`${neighborhood}, ${city}, ${state}, México`);
    if (googleKey) {
      return `https://www.google.com/maps/embed/v1/place?key=${googleKey}&q=${q}&zoom=14`;
    }
    return `https://www.openstreetmap.org/export/embed.html?bbox=-99.3,19.2,-99.0,19.55&layer=mapnik&query=${q}`;
  }
  if (googleKey) {
    if (lat && lng) {
      return `https://www.google.com/maps/embed/v1/view?key=${googleKey}&center=${lat},${lng}&zoom=16&maptype=roadmap`;
    }
    const q = encodeURIComponent(`${neighborhood}, ${city}, ${state}, México`);
    return `https://www.google.com/maps/embed/v1/place?key=${googleKey}&q=${q}`;
  }
  // OSM fallback (no API key required)
  if (lat && lng) {
    const d = 0.005;
    const bbox = `${lng - d},${lat - d},${lng + d},${lat + d}`;
    return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
  }
  const q = encodeURIComponent(`${neighborhood}, ${city}, ${state}, México`);
  return `https://www.openstreetmap.org/export/embed.html?bbox=-99.3,19.2,-99.0,19.55&layer=mapnik&query=${q}`;
}

function LoadingSkeleton() {
  return (
    <main className="min-h-screen bg-background pt-[var(--header-offset)]">
      <div className="border-b bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8 flex items-center gap-4">
          <div className="h-9 w-24 rounded-md bg-muted animate-pulse" />
          <div className="hidden sm:flex items-center gap-1.5">
            <div className="h-4 w-16 rounded bg-muted animate-pulse" />
            <div className="h-4 w-4 rounded bg-muted animate-pulse" />
            <div className="h-4 w-24 rounded bg-muted animate-pulse" />
            <div className="h-4 w-4 rounded bg-muted animate-pulse" />
            <div className="h-4 w-48 rounded bg-muted animate-pulse" />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:grid-rows-2 sm:gap-3 sm:h-[480px] rounded-2xl overflow-hidden">
          <div className="col-span-3 aspect-[4/3] sm:aspect-auto sm:col-span-2 sm:row-span-2 bg-muted animate-pulse" />
          <div className="aspect-square sm:aspect-auto bg-muted animate-pulse" />
          <div className="aspect-square sm:aspect-auto bg-muted animate-pulse" />
          <div className="aspect-square sm:aspect-auto bg-muted animate-pulse" />
        </div>
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <div className="h-8 w-3/4 rounded bg-muted animate-pulse" />
            <div className="h-5 w-1/2 rounded bg-muted animate-pulse" />
            <div className="h-10 w-1/3 rounded bg-muted animate-pulse" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-muted animate-pulse" />
              ))}
            </div>
          </div>
          <div className="lg:col-span-1">
            <div className="h-64 rounded-2xl bg-muted animate-pulse" />
          </div>
        </div>
      </div>
    </main>
  );
}

function NotFoundView() {
  return (
    <main className="min-h-screen bg-background pt-[var(--header-offset)] flex items-center justify-center">
      <div className="text-center space-y-4">
        <h1 className="text-3xl font-bold">Propiedad no encontrada</h1>
        <p className="text-muted-foreground">
          La propiedad que buscas no existe o ha sido eliminada.
        </p>
        <Button asChild>
          <Link href="/propiedades">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Ver todas las propiedades
          </Link>
        </Button>
      </div>
    </main>
  );
}


function ContactForm({ propertyId, ownerId }: { propertyId: string; ownerId: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Antispam: campo trampa y hora en que se mostró el formulario.
  const [website, setWebsite] = useState("");
  const startedAt = useRef(Date.now());

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const invalid =
      validateName(name) ??
      validateEmail(email) ??
      validatePhone(phone) ??
      validateMessage(message);
    if (invalid) {
      setError(invalid);
      return;
    }

    setSending(true);
    try {
      // El lead entra por el servidor (límite por IP y filtro antispam).
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId,
          name,
          email,
          phone,
          message,
          website,
          elapsedMs: Date.now() - startedAt.current,
        }),
      });
      const result = (await res.json().catch(() => null)) as
        | { error?: string; saved?: boolean }
        | null;
      if (!res.ok) {
        throw new Error(result?.error ?? "No pudimos enviar tu mensaje. Inténtalo más tarde.");
      }

      const supabase = createClient();

      // Create a conversation if user is logged in
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      // El chat solo se abre si el lead se guardó (no en reenvíos duplicados).
      if (result?.saved && currentUser && currentUser.id !== ownerId) {
        // Check if conversation already exists between these users for this property
        const { data: existingConvs } = await supabase
          .from("conversation_participants")
          .select("conversation_id, conversations!inner(property_id)")
          .eq("user_id", currentUser.id);

        let existingConvId: string | null = null;
        if (existingConvs) {
          for (const cp of existingConvs) {
            const conv = cp as unknown as { conversation_id: string; conversations: { property_id: string } };
            if (conv.conversations?.property_id === propertyId) {
              existingConvId = conv.conversation_id;
              break;
            }
          }
        }

        let conversationId: string;

        if (existingConvId) {
          conversationId = existingConvId;
        } else {
          // Create new conversation
          const { data: newConv } = await supabase
            .from("conversations")
            .insert({
              property_id: propertyId,
              subject: `Consulta sobre propiedad`,
            })
            .select("id")
            .single();

          if (newConv) {
            conversationId = newConv.id;
            // Add both participants
            await supabase.from("conversation_participants").insert([
              { conversation_id: conversationId, user_id: currentUser.id },
              { conversation_id: conversationId, user_id: ownerId },
            ]);
          } else {
            conversationId = "";
          }
        }

        // Send the message in the conversation
        if (conversationId) {
          await supabase.from("messages").insert({
            conversation_id: conversationId,
            sender_id: currentUser.id,
            content: message.trim() || `Hola, me interesa esta propiedad. Mi contacto: ${email.trim()}${phone.trim() ? `, ${phone.trim()}` : ""}`,
          });
        }
      }

      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al enviar el mensaje.");
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <div className="mx-auto mb-3 h-12 w-12 rounded-full bg-emerald-100 flex items-center justify-center">
          <Check className="h-6 w-6 text-emerald-600" />
        </div>
        <h3 className="font-semibold text-emerald-800">Mensaje enviado</h3>
        <p className="text-sm text-emerald-600 mt-1">
          El asesor se pondrá en contacto contigo pronto.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border/50 p-5">
      <h3 className="font-semibold text-sm mb-4">Agenda una visita</h3>
      <form onSubmit={handleSubmit} className="relative space-y-3">
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2 text-sm text-red-600">
            {error}
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="contact-name" className="text-xs">Nombre *</Label>
          <Input
            id="contact-name"
            placeholder="Tu nombre completo"
            className="text-sm"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={LIMITS.name}
            autoComplete="name"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="contact-email" className="text-xs">Email *</Label>
          <Input
            id="contact-email"
            type="email"
            placeholder="tu@email.com"
            className="text-sm"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={LIMITS.email}
            autoComplete="email"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="contact-phone" className="text-xs">Teléfono</Label>
          <Input
            id="contact-phone"
            type="tel"
            placeholder="+52 55 0000 0000"
            className="text-sm"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={LIMITS.phone}
            autoComplete="tel"
            inputMode="tel"
          />
        </div>
        {/* Campo trampa: invisible para personas y lectores de pantalla. */}
        <div aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-px w-px overflow-hidden opacity-0">
          <label htmlFor="contact-bh-ref">No llenar este campo</label>
          <input
            id="contact-bh-ref"
            name="bh_ref"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            data-1p-ignore="true"
            data-lpignore="true"
            data-bwignore="true"
            data-form-type="other"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="contact-message" className="text-xs">Mensaje</Label>
          <Textarea
            id="contact-message"
            placeholder="Me interesa esta propiedad..."
            rows={3}
            className="text-sm"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={LIMITS.message}
          />
        </div>
        <Button
          type="submit"
          disabled={sending}
          className="w-full border-0 text-white"
          style={{ background: 'linear-gradient(135deg, var(--brand-from), var(--brand-to))' }}
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
          {sending ? "Enviando..." : "Enviar mensaje"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Al contactar, aceptas los{" "}
          <Link href="/terminos" target="_blank" className="underline hover:text-foreground">
            Términos y Condiciones
          </Link>{" "}
          y el{" "}
          <Link href="/privacidad" target="_blank" className="underline hover:text-foreground">
            Aviso de Privacidad
          </Link>
        </p>
      </form>
    </div>
  );
}

export default function PropertyDetailClient() {
  const { id } = useParams<{ id: string }>();

  const [property, setProperty] = useState<Property | null>(null);
  const [media, setMedia] = useState<PropertyMedia[]>([]);
  const [similarProperties, setSimilarProperties] = useState<SimilarProperty[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [isOwner, setIsOwner] = useState(false);

  const [galleryOpen, setGalleryOpen] = useState(false);
  const [currentImage, setCurrentImage] = useState(0);
  const [geocoded, setGeocoded] = useState<{ lat: number; lng: number } | null>(null);
  const [downloadingFicha, setDownloadingFicha] = useState(false);
  const [fichaQr, setFichaQr] = useState<string | null>(null);
  const [fichaDialogOpen, setFichaDialogOpen] = useState(false);
  const [fichaOptions, setFichaOptions] = useState<FichaOptions>(DEFAULT_FICHA_OPTIONS);
  // Set once the user confirms the dialog: the template re-renders with the new
  // options and the effect below captures it on the next commit.
  const [pendingFicha, setPendingFicha] = useState<FichaOptions | null>(null);
  const fichaContainerRef = useRef<HTMLDivElement | null>(null);

  const supabase = useMemo(() => createClient(), []);

  // Geocode the property address when no lat/lng is stored
  useEffect(() => {
    if (!property) return;
    if (property.latitude && property.longitude) return;
    const parts = [property.address_line, property.neighborhood, property.city, property.state, "México"]
      .filter(Boolean)
      .join(", ");
    if (!parts) return;
    let cancelled = false;
    fetch(`/api/geocode?q=${encodeURIComponent(parts)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.result?.lat && data.result.lng) {
          setGeocoded({ lat: data.result.lat, lng: data.result.lng });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [property]);

  useEffect(() => {
    if (!id) return;

    async function fetchData() {
      setLoading(true);
      setNotFound(false);

      // The route param is normally the UUID, but properties also carry a
      // slug and those URLs get shared. Querying `id=eq.<slug>` makes Postgres
      // reject the whole request ("invalid input syntax for type uuid"), so
      // pick the column by shape instead.
      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

      const { data: prop, error: propError } = await supabase
        .from("properties")
        .select("*")
        .eq(isUuid ? "id" : "slug", id)
        .maybeSingle();

      if (propError || !prop) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      setProperty(prop as Property);

      // Check if current user is the owner
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      setIsOwner(currentUser?.id === prop.owner_id);

      // Fetch media and similar properties in parallel. The owner's profile is
      // deliberately NOT read: the public page never shows who the agency or
      // broker is, so a client cannot skip them (or BitHauss).
      const [mediaResult, similarResult] = await Promise.all([
        supabase
          .from("property_media")
          .select("*")
          .eq("property_id", prop.id)
          .order("sort_order", { ascending: true }),
        // Related properties: separate parameterized queries instead of .or() with
        // string interpolation, which would let crafted city/state values inject
        // PostgREST filter operators.
        supabase
          .from("properties")
          .select("id, title, city, state, price, currency, operation, bedrooms, bathrooms, area_total, featured_image_url, brc_status")
          .eq("status", "PUBLICADO")
          .eq("city", prop.city ?? "")
          .neq("id", prop.id)
          .limit(3),
      ]);

      if (mediaResult.data) {
        setMedia(mediaResult.data as PropertyMedia[]);
      }
      if (similarResult.data) {
        setSimilarProperties(similarResult.data as SimilarProperty[]);
      }

      // Increment view count (fire and forget)
      supabase.rpc("increment_property_view_count", { property_id: prop.id }).then();

      setLoading(false);
    }

    fetchData();
  }, [id, supabase]);

  // Generate QR for the ficha técnica (points to the public property URL).
  useEffect(() => {
    if (!property) return;
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/propiedades/${property.id}`;
    let cancelled = false;
    QRCode.toDataURL(url, {
      errorCorrectionLevel: "M",
      margin: 0,
      width: 240,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((data) => {
        if (!cancelled) setFichaQr(data);
      })
      .catch((err) => logError("ficha QR generation failed", err));
    return () => {
      cancelled = true;
    };
  }, [property]);

  // Restore the last choice of the session (client-only, avoids hydration drift).
  useEffect(() => {
    setFichaOptions(readFichaOptions());
  }, []);

  const handleConfirmFicha = useCallback((options: FichaOptions) => {
    saveFichaOptions(options);
    setFichaOptions(options);
    setFichaDialogOpen(false);
    setDownloadingFicha(true);
    setPendingFicha(options);
  }, []);

  // Runs after the template has re-rendered with `pendingFicha`, so html2canvas
  // always captures the layout the user asked for.
  useEffect(() => {
    if (!pendingFicha || !property) return;
    const container = fichaContainerRef.current;
    if (!container) {
      setPendingFicha(null);
      setDownloadingFicha(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const slug = (property.slug || property.id).replace(/[^a-z0-9-]/gi, "-").toLowerCase();
        const suffix = pendingFicha.layout === "single" ? "-resumen" : "";
        await downloadFichaTecnica({
          container,
          filename: `ficha-tecnica-${slug}${suffix}.pdf`,
          orientation: pendingFicha.orientation,
        });
      } catch (err) {
        logError("ficha download failed", err);
      } finally {
        if (!cancelled) {
          setPendingFicha(null);
          setDownloadingFicha(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pendingFicha, property]);

  // Photos and videos share `property_media`, so the set must be split before
  // anything renders: an unfiltered map would push an .mp4 URL into <Image>
  // and into the ficha técnica PDF.
  const { images: imageMedia, videos: videoMedia } = useMemo(
    () => splitPropertyMedia(media),
    [media],
  );

  // Build images array from media or fallback to featured_image_url
  const images = useMemo(() => {
    if (imageMedia.length > 0) {
      return imageMedia.map((m) => m.url);
    }
    if (property?.featured_image_url) {
      return [property.featured_image_url];
    }
    return [];
  }, [imageMedia, property?.featured_image_url]);

  const amenities = property?.amenities ?? [];

  useEffect(() => {
    document.body.style.overflow = galleryOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [galleryOpen]);

  const openGallery = (index: number) => {
    setCurrentImage(index);
    setGalleryOpen(true);
  };

  const nextImage = () => setCurrentImage((prev) => (prev + 1) % images.length);
  const prevImage = () => setCurrentImage((prev) => (prev - 1 + images.length) % images.length);

  if (loading) return <LoadingSkeleton />;
  if (notFound || !property) return <NotFoundView />;

  const isBrcCertified = property.brc_status === "CERTIFICADO";
  const priceRender = renderPrice(property);
  // Honor the owner's privacy choice: when show_address is false, expose
  // only colonia + ciudad — never street/door or zip.
  const locationText = property.show_address
    ? [property.address_line, property.neighborhood, property.city, property.zip_code ? `C.P. ${property.zip_code}` : ""].filter(Boolean).join(", ")
    : [property.neighborhood, property.city].filter(Boolean).join(", ");

  return (
    <main className="min-h-screen bg-background pt-[var(--header-offset)]">
      {/* Gallery Modal */}
      {galleryOpen && images.length > 0 && (
        <div
          className="fixed inset-0 z-[100] bg-black/95 flex flex-col overflow-hidden"
          onClick={() => setGalleryOpen(false)}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4" onClick={(e) => e.stopPropagation()}>
            <span className="text-white/70 text-sm">{currentImage + 1} / {images.length}</span>
            <button onClick={() => setGalleryOpen(false)} className="text-white/70 hover:text-white transition-colors">
              <X className="h-6 w-6" />
            </button>
          </div>

          {/* Image */}
          <div className="flex-1 flex items-center justify-center px-16 relative" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={prevImage}
              className="absolute left-4 h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div className="relative w-full max-w-4xl h-[70vh]">
              <Image
                src={cleanPhotoSrc(images[currentImage], 1600)!}
                alt={`Foto ${currentImage + 1}`}
                fill
                className="object-contain"
              />
            </div>

            <button
              onClick={nextImage}
              className="absolute right-4 h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {/* Thumbnails */}
          <div className="px-6 py-4 flex items-center justify-center gap-2 overflow-x-auto" onClick={(e) => e.stopPropagation()}>
            {images.map((img, i) => (
              <button
                key={i}
                onClick={() => setCurrentImage(i)}
                className={`relative h-14 w-20 rounded-lg overflow-hidden shrink-0 transition-all ${
                  i === currentImage ? "ring-2 ring-white opacity-100" : "opacity-50 hover:opacity-80"
                }`}
              >
                <Image src={cleanPhotoSrc(img, 480)!} alt="" fill className="object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
      {/* Back + Breadcrumb */}
      <div className="border-b bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button asChild variant="outline" size="sm" className="gap-2">
              <Link href="/propiedades">
                <ArrowLeft className="h-4 w-4" />
                Regresar
              </Link>
            </Button>
            <nav className="hidden sm:flex items-center gap-1.5 text-sm text-muted-foreground">
              <Link href="/" className="hover:text-foreground transition-colors">Inicio</Link>
              <ChevronRight className="h-3.5 w-3.5" />
              <Link href="/propiedades" className="hover:text-foreground transition-colors">Propiedades</Link>
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="text-foreground font-medium">{property.title}</span>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              disabled={downloadingFicha}
              className="gap-1.5 text-muted-foreground hover:text-white"
              style={{ transition: "all 0.3s" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "linear-gradient(135deg, var(--brand-from), var(--brand-to))"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              onClick={() => setFichaDialogOpen(true)}
              aria-label="Descargar ficha técnica"
            >
              {downloadingFicha ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {downloadingFicha ? "Generando..." : "Descargar ficha"}
              </span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="gap-1.5 text-muted-foreground hover:text-white"
              style={{ transition: "all 0.3s" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "linear-gradient(135deg, var(--brand-from), var(--brand-to))"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              onClick={() => {
                // Link corto (/p/9b218809) en lugar de la URL completa.
                const url = `${window.location.origin}${shortPath(property.id)}`;
                if (navigator.share) {
                  navigator.share({ title: property.title, url }).catch(() => {});
                } else {
                  navigator.clipboard.writeText(url);
                  alert("Link copiado al portapapeles");
                }
              }}
            >
              <Share2 className="h-4 w-4" />
              <span className="hidden sm:inline">Compartir</span>
            </Button>
            <Button size="sm" variant="ghost" className="gap-1.5 text-muted-foreground">
              <Heart className="h-4 w-4" />
              <span className="hidden sm:inline">Guardar</span>
            </Button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Image Gallery */}
        {images.length > 0 && (
          // Phones: the main photo spans the width (4:3) with the next three
          // as squares below. The desktop 4x2 mosaic squeezed the main photo
          // into a ~170x400 px strip at 375 px wide.
          <div className="mb-8 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:grid-rows-2 sm:gap-3 sm:h-[480px] rounded-2xl overflow-hidden">
            {/* Main image */}
            <div className="col-span-3 aspect-[4/3] sm:aspect-auto sm:col-span-2 sm:row-span-2 relative group cursor-pointer" onClick={() => openGallery(0)}>
              <Image
                src={cleanPhotoSrc(images[0], 1600)!}
                alt="Propiedad principal"
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-105"
                priority
              />
              {/* Sello BRC 3D: solo propiedades con certificado emitido. */}
              {isBrcCertified && (
                <BrcSeal size="lg" className="absolute top-3 right-3 z-10 scale-75 sm:scale-100 origin-top-right" />
              )}
              <div className="absolute top-3 left-3 flex gap-2">
                <span className="bg-primary text-white text-xs font-semibold px-2.5 py-1 rounded-lg">
                  {propertyOperationLabel(property.operation)}
                </span>
                {isBrcCertified && (
                  <span
                    className="text-white text-xs font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1"
                    style={{ background: 'linear-gradient(135deg, var(--brand-from), var(--brand-to))' }}
                  >
                    <ShieldBrc className="h-3 w-3" />
                    Certificada BRC
                  </span>
                )}
              </div>
            </div>
            {/* Side images */}
            {images.slice(1, 4).map((img, i) => (
              <div
                key={i}
                className="relative aspect-square sm:aspect-auto group cursor-pointer"
                onClick={() => openGallery(i + 1)}
              >
                <Image
                  src={cleanPhotoSrc(img, 960)!}
                  alt={`Vista ${i + 2}`}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {i === 2 && images.length > 4 && (
                  <div
                    className="absolute inset-0 bg-black/40 flex items-center justify-center hover:bg-black/50 transition-colors"
                    onClick={(e) => { e.stopPropagation(); openGallery(3); }}
                  >
                    <span className="text-white font-semibold text-sm">+{images.length - 3} fotos</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Video — renders nothing when the listing has none, so a property
            without video shows exactly the same page as before. */}
        <PropertyVideoGallery
          videos={videoMedia}
          posterFallback={cleanPhotoSrc(images[0] ?? property.featured_image_url, 960)}
        />

        {/* Content */}
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Left */}
          <div className="lg:col-span-2 space-y-8">
            {/* Title + Price */}
            <div className="animate-fade-in-up">
              <h1 className="text-2xl font-bold tracking-tight break-words sm:text-3xl">
                {property.title}
              </h1>
              <div className="flex items-center gap-1.5 mt-2 text-muted-foreground">
                <MapPin className="h-4 w-4" />
                <span className="text-sm">{locationText}</span>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <div className="flex flex-col">
                  {priceRender.lines.map((line, i) => (
                    <p
                      key={i}
                      className={priceRender.consult ? "text-2xl font-bold text-muted-foreground" : "text-3xl font-bold"}
                      style={
                        priceRender.consult
                          ? undefined
                          : {
                              background: 'linear-gradient(135deg, var(--brand-from), var(--brand-to))',
                              WebkitBackgroundClip: 'text',
                              WebkitTextFillColor: 'transparent',
                            }
                      }
                    >
                      {line.amount}
                      {line.suffix && (
                        <span className="text-sm font-medium text-muted-foreground" style={{ WebkitTextFillColor: 'initial', background: 'none' }}>
                          {line.suffix}
                        </span>
                      )}
                    </p>
                  ))}
                </div>
                {property.published_at && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatTimeAgo(property.published_at)}
                  </div>
                )}
                {property.accepts_crypto && (
                  <div className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-700">
                    <Image src="https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/Bitcoin-icono.png" alt="Bitcoin" width={16} height={16} className="object-contain" />
                    <Image src="https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/ethereum-icon.png" alt="Ethereum" width={16} height={16} className="object-contain" />
                    Acepta criptomonedas
                  </div>
                )}
              </div>
            </div>

            {/* Key Specs — only what the field matrix asks for this type
                (a terreno has no recámaras, baños or estacionamientos) and
                only when the publisher filled it in: never a made-up "0". */}
            {(() => {
              const type = property.type;
              const areaField =
                isFieldVisible("area_built", type) && property.area_built != null
                  ? property.area_built
                  : isFieldVisible("area_total", type)
                    ? property.area_total
                    : null;
              const specs = [
                isFieldVisible("bedrooms", type) && property.bedrooms != null
                  ? { icon: BedDouble, value: String(property.bedrooms), label: "Recámaras" }
                  : null,
                isFieldVisible("bathrooms", type) && property.bathrooms != null
                  ? { icon: Bath, value: String(property.bathrooms), label: "Baños" }
                  : null,
                areaField != null
                  ? { icon: Ruler, value: String(areaField), label: "m²" }
                  : null,
                isFieldVisible("parking_spaces", type) && property.parking_spaces != null
                  ? { icon: Car, value: String(property.parking_spaces), label: "Estacionamientos" }
                  : null,
              ].filter((spec): spec is NonNullable<typeof spec> => spec !== null);
              if (specs.length === 0) return null;
              const cols =
                ["sm:grid-cols-1", "sm:grid-cols-2", "sm:grid-cols-3", "sm:grid-cols-4"][specs.length - 1];
              return (
                <div className={`grid grid-cols-2 gap-3 ${cols} ${specs.length === 1 ? "max-w-[12rem]" : ""}`}>
                  {specs.map((spec) => {
                    const Icon = spec.icon;
                    return (
                      <div
                        key={spec.label}
                        className={`rounded-xl border border-border/50 p-4 text-center transition-all duration-300 hover:shadow-md hover:border-primary/30 ${specs.length === 1 ? "col-span-2 sm:col-span-1" : ""}`}
                      >
                        <div className="mx-auto mb-2 h-10 w-10 rounded-full flex items-center justify-center"
                          style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--brand-from) 10%, transparent), color-mix(in srgb, var(--brand-to) 10%, transparent))' }}
                        >
                          <Icon className="h-5 w-5 text-primary" />
                        </div>
                        <p className="text-xl font-bold">{spec.value}</p>
                        <p className="text-xs text-muted-foreground">{spec.label}</p>
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            <Separator />

            {/* BRC Certification Banner */}
            {isBrcCertified && (
              <div
                className="rounded-2xl p-5 flex items-center gap-4"
                style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--brand-from) 8%, transparent), color-mix(in srgb, var(--brand-to) 8%, transparent))' }}
              >
                <div
                  className="h-12 w-12 rounded-full flex items-center justify-center shrink-0"
                  style={{ background: 'linear-gradient(135deg, var(--brand-from), var(--brand-to))' }}
                >
                  <ShieldBrc className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm">Propiedad Certificada BRC</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Documentación legal verificada por Notario Público. Certificado con sello digital verificable.
                  </p>
                </div>
                {property.brc_certificate_id && (
                  <Button
                    asChild
                    size="sm"
                    className="ml-auto shrink-0 border-0 text-white text-xs"
                    style={{ background: 'linear-gradient(135deg, var(--brand-from), var(--brand-to))' }}
                  >
                    <Link href={`/certificado/${property.brc_certificate_id}`}>Ver certificado</Link>
                  </Button>
                )}
              </div>
            )}

            {/* BRC - Not requested */}
            {property.brc_status === "NO_SOLICITADO" && (
              <div className="rounded-2xl p-5 flex items-center gap-4 border border-border/50">
                <div className="h-12 w-12 rounded-full flex items-center justify-center shrink-0 bg-muted">
                  <ShieldBrc className="h-6 w-6 text-muted-foreground" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm">
                    {isOwner ? "Certificación BRC no solicitada" : "Propiedad sin certificación BRC"}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {isOwner
                      ? "Solicita la certificación BRC para verificar la documentación legal y aumentar la confianza."
                      : "Esta propiedad aún no cuenta con certificación BRC."}
                  </p>
                </div>
                {isOwner && (
                  <Button
                    asChild
                    size="sm"
                    className="ml-auto shrink-0 text-xs border-0 text-white"
                    style={{ background: "linear-gradient(135deg, var(--brand-from), var(--brand-to))" }}
                  >
                    <Link href={`/dashboard/propiedades/${property.id}/solicitar-brc`}>Solicitar certificación BRC</Link>
                  </Button>
                )}
              </div>
            )}

            {/* BRC - Under way. Four states, not one: DOCUMENTACION_PENDIENTE,
                VALIDACION_NOTARIAL and PENDIENTE_EMISION_BRC (migración 024)
                used to render nothing at all, so the panel vanished between
                submitting the expediente and the BRC being issued. */}
            {isBrcInProgress(property.brc_status) && (
              <div
                className="rounded-2xl p-5 flex items-center gap-4"
                style={{ background: 'color-mix(in srgb, var(--brand-from) 6%, transparent)' }}
              >
                <div className="h-12 w-12 rounded-full flex items-center justify-center shrink-0 bg-blue-100">
                  <ShieldBrc className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm">Certificación BRC en revisión</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    La documentación de esta propiedad está siendo revisada por un Notario Público. Te notificaremos cuando esté lista.
                  </p>
                </div>
                <span className="ml-auto shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-primary">
                  <ShieldBrc className="h-3.5 w-3.5" />
                  {BRC_STATUS_LABELS[property.brc_status] ?? "En revisión"}
                </span>
              </div>
            )}

            {/* Tabs */}
            <Tabs defaultValue="descripcion" className="w-full">
              <TabsList className="w-full sm:w-auto bg-muted/50 rounded-xl p-1">
                <TabsTrigger value="descripcion" className="flex-1 sm:flex-none rounded-lg">
                  Descripción
                </TabsTrigger>
                <TabsTrigger value="caracteristicas" className="flex-1 sm:flex-none rounded-lg">
                  Características
                </TabsTrigger>
                <TabsTrigger value="ubicacion" className="flex-1 sm:flex-none rounded-lg">
                  Ubicación
                </TabsTrigger>
              </TabsList>

              <TabsContent value="descripcion" className="mt-6">
                <div className="space-y-4 text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                  {property.description || "Sin descripción disponible."}
                </div>
              </TabsContent>

              <TabsContent value="caracteristicas" className="mt-6 space-y-6">
                {/* Numeric details */}
                {(() => {
                  // Derived from the client's field matrix instead of a chain
                  // of `type === "CASA"` branches: the rows shown here are, by
                  // construction, the ones the publisher was asked for.
                  const cur = property.currency || "MXN";
                  const row = (field: string): { label: string; value: string } | null => {
                    const label = getPropertyFieldLabel(
                      field as Parameters<typeof getPropertyFieldLabel>[0],
                      property.type
                    );
                    const meta =
                      PROPERTY_FIELD_META[field as keyof typeof PROPERTY_FIELD_META];
                    const raw = (property as unknown as Record<string, unknown>)[field];
                    if (raw === null || raw === undefined) return null;
                    if (meta.kind === "tristate") {
                      return { label, value: raw === true ? "Sí" : "No" };
                    }
                    if (typeof raw !== "number") return null;
                    if (meta.kind === "currency") {
                      return { label, value: `${formatPrice(raw, cur)} ${cur}` };
                    }
                    return {
                      label,
                      value: meta.unit ? `${raw} ${meta.unit}` : String(raw),
                    };
                  };
                  const numericRows = getVisibleFields(property.type)
                    // Price and currency head the page; amenities have their
                    // own block below.
                    .filter((f) => f !== "price" && f !== "currency" && f !== "amenities")
                    .map(row)
                    .filter((r): r is { label: string; value: string } => r !== null);
                  if (numericRows.length === 0) return null;
                  return (
                    <div>
                      <h4 className="mb-3 text-sm font-semibold">Detalles</h4>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {numericRows.map((row) => (
                          <div
                            key={row.label}
                            className="flex items-center justify-between rounded-xl bg-muted/30 px-4 py-3"
                          >
                            <span className="text-sm text-muted-foreground">{row.label}</span>
                            <span className="text-sm font-semibold">{row.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Private features */}
                {(() => {
                  const features: string[] = [];
                  if (property.has_service_room) features.push("Cuarto de servicio");
                  if (property.has_storage) features.push("Bodega");
                  // "Terraza" is a matrix row now and is listed under Detalles
                  // with its explicit Sí/No answer.
                  if (property.has_laundry_room) features.push("Cuarto de lavado");
                  if (property.has_integrated_kitchen) features.push("Cocina integral");
                  if (features.length === 0) return null;
                  return (
                    <div>
                      <h4 className="mb-3 text-sm font-semibold">Características del inmueble</h4>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {features.map((feature) => (
                          <div
                            key={feature}
                            className="flex items-center gap-2.5 rounded-xl bg-muted/30 px-4 py-3 transition-colors hover:bg-muted/50"
                          >
                            <div className="h-5 w-5 rounded-full bg-accent/10 flex items-center justify-center shrink-0">
                              <Check className="h-3 w-3 text-accent" />
                            </div>
                            <span className="text-sm">{feature}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Common areas / amenities */}
                {amenities.length > 0 && (
                  <div>
                    <h4 className="mb-3 text-sm font-semibold">Amenidades / Áreas comunes</h4>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {amenities.map((amenity) => (
                        <div
                          key={amenity}
                          className="flex items-center gap-2.5 rounded-xl bg-muted/30 px-4 py-3 transition-colors hover:bg-muted/50"
                        >
                          <div className="h-5 w-5 rounded-full bg-accent/10 flex items-center justify-center shrink-0">
                            <Check className="h-3 w-3 text-accent" />
                          </div>
                          <span className="text-sm">{amenity}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="ubicacion" className="mt-6">
                <div className="overflow-hidden rounded-2xl border">
                  <iframe
                    src={buildMapEmbedUrl(
                      property.latitude || geocoded?.lat || null,
                      property.longitude || geocoded?.lng || null,
                      property.neighborhood,
                      property.city,
                      property.state,
                      property.show_address,
                    )}
                    width="100%"
                    height="350"
                    style={{ border: 0 }}
                    allowFullScreen
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              </TabsContent>
            </Tabs>

            {/* Notary info */}
            {isBrcCertified && (
              <div className="rounded-2xl border border-border/50 p-5">
                <h3 className="font-semibold text-sm mb-3">Información Notarial</h3>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <ShieldBrc className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Certificado BRC verificado</p>
                    <p className="text-xs text-muted-foreground">Documentación legal validada</p>
                  </div>
                </div>
              </div>
            )}
            {isBrcInProgress(property.brc_status) && (
              <div className="rounded-2xl border border-blue-100 p-5">
                <h3 className="font-semibold text-sm mb-3">Información Notarial</h3>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-blue-50 flex items-center justify-center">
                    <ShieldBrc className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      {property.brc_status === "PENDIENTE_EMISION_BRC"
                        ? "Certificado Notarial emitido"
                        : "Revisión en proceso"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {property.brc_status === "PENDIENTE_EMISION_BRC"
                        ? "El notario ya emitió su Certificado Notarial. BitHauss está emitiendo el Certificado BRC."
                        : "Un notario está validando la documentación legal de esta propiedad"}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-5">
              {/* Contacto: siempre a través de BitHauss. Ni el nombre, ni el
                  teléfono, ni el logo de la inmobiliaria o el asesor se
                  muestran: quien comparte la propiedad no debe poder ser
                  saltado por su cliente. */}
              <div
                className="rounded-2xl p-5 text-white"
                style={{ background: 'linear-gradient(135deg, var(--brand-from), var(--brand-to))' }}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20">
                    <ShieldBrc className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold">Contacto vía BitHauss</h3>
                    <p className="text-xs text-white/85">
                      Escríbenos y te ponemos en contacto con el asesor de esta propiedad.
                    </p>
                  </div>
                </div>
              </div>

              {/* Contact Form */}
              <ContactForm propertyId={property.id} ownerId={property.owner_id} />
            </div>
          </div>
        </div>
      </div>

      {/* Similar Properties */}
      {similarProperties.length > 0 && (
        <div className="border-t bg-muted/20">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 sm:py-16">
            <h2 className="text-2xl font-bold tracking-tight mb-8">
              Propiedades Similares
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {similarProperties.map((prop) => (
                <Link key={prop.id} href={`/propiedades/${prop.id}`}>
                  <div className="group rounded-2xl overflow-hidden border border-border/50 bg-card transition-all duration-300 hover:shadow-xl hover:-translate-y-1">
                    <div className="relative h-48 overflow-hidden">
                      {prop.featured_image_url ? (
                        <Image
                          src={cleanPhotoSrc(prop.featured_image_url, 960)!}
                          alt={prop.title}
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full bg-muted flex items-center justify-center">
                          <span className="text-muted-foreground text-sm">Sin imagen</span>
                        </div>
                      )}
                      {prop.brc_status === "CERTIFICADO" && (
                        <div className="absolute top-2 right-2">
                          <span
                            className="text-white text-[10px] font-semibold px-2 py-1 rounded-lg flex items-center gap-1"
                            style={{ background: 'linear-gradient(135deg, var(--brand-from), var(--brand-to))' }}
                          >
                            <ShieldBrc className="h-3 w-3" />
                            BRC
                          </span>
                        </div>
                      )}
                      <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/60 to-transparent pt-8 pb-3 px-4">
                        <p className="text-white font-bold">
                          {formatPrice(prop.price, prop.currency)} {prop.currency}
                          {prop.operation === "RENTA" ? "/mes" : ""}
                        </p>
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="font-semibold text-sm group-hover:text-primary transition-colors">
                        {prop.title}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-1 text-muted-foreground">
                        <MapPin className="h-3 w-3" />
                        <span className="text-xs">{prop.city}, {prop.state}</span>
                      </div>
                      <div className="flex items-center gap-3 mt-3 pt-3 border-t border-border/50">
                        {/* Same rule as the main specs: no "0" for what was never captured. */}
                        {prop.bedrooms ? (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Bed className="h-3.5 w-3.5" />
                            <span>{prop.bedrooms}</span>
                          </div>
                        ) : null}
                        {prop.bathrooms ? (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Bath className="h-3.5 w-3.5" />
                            <span>{prop.bathrooms}</span>
                          </div>
                        ) : null}
                        {prop.area_total ? (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Maximize className="h-3.5 w-3.5" />
                            <span>{prop.area_total} m²</span>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Options asked before generating the PDF. */}
      <FichaOptionsDialog
        open={fichaDialogOpen}
        onOpenChange={setFichaDialogOpen}
        value={fichaOptions}
        onConfirm={handleConfirmFicha}
        loading={downloadingFicha}
        photoCount={images.length}
      />

      {/* Off-screen layout used by the "Descargar ficha técnica" feature.
          Intentionally excludes any broker / owner info. */}
      <div ref={fichaContainerRef}>
        <FichaTecnicaTemplate
          property={property}
          media={imageMedia.map((m) => ({ id: m.id, url: m.url, alt_text: m.alt_text }))}
          qrDataUrl={fichaQr}
          publicUrl={typeof window !== "undefined" ? `${window.location.origin}/propiedades/${property.id}` : `/propiedades/${property.id}`}
          generatedAt={new Date()}
          options={fichaOptions}
        />
      </div>
    </main>
  );
}

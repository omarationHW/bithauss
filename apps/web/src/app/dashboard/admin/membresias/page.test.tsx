import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * A5 — la doble verificación es el punto de esta pantalla: las pruebas son
 * sobre quién puede hacer qué y qué se manda al API, no sobre el diseño.
 * "admin-1" es quien tiene la sesión.
 */

const ME = "admin-1";
const OTHER = "admin-2";

const base = {
  tier: "GOLD",
  period: "ANUAL",
  payment_mode: "UNICO",
  current_period_end: "2027-12-01T00:00:00Z",
  trial_ends_at: null,
  parent_subscription_id: null,
  payment_confirmed_by: null,
  payment_confirmed_at: null,
  cancellation_requested_by: null,
  cancellation_requested_at: null,
  cancellation_reason: null,
  created_at: "2026-12-01T00:00:00Z",
};

const DATA: Record<string, unknown[]> = {
  subscriptions: [
    { ...base, id: "s-mine", profile_id: "c1", status: "PENDIENTE_PAGO" },
    { ...base, id: "s-other", profile_id: "c2", status: "PENDIENTE_PAGO" },
    { ...base, id: "s-new", profile_id: "c3", status: "PENDIENTE_PAGO" },
    { ...base, id: "s-trial", profile_id: "c6", status: "PRUEBA", trial_ends_at: "2026-12-20T00:00:00Z" },
    {
      ...base,
      id: "s-debit",
      profile_id: "c7",
      status: "ACTIVA",
      payment_mode: "DOMICILIADO",
      payment_confirmed_by: OTHER,
      payment_confirmed_at: "2026-06-01T00:00:00Z",
    },
    {
      ...base,
      id: "s-cancel",
      profile_id: "c4",
      status: "SUSPENDIDA",
      payment_confirmed_by: OTHER,
      payment_confirmed_at: "2026-01-01T00:00:00Z",
      cancellation_requested_by: OTHER,
      cancellation_requested_at: "2026-12-10T00:00:00Z",
      cancellation_reason: "Falta de pago",
    },
    {
      ...base,
      id: "s-mycancel",
      profile_id: "c5",
      status: "SUSPENDIDA",
      payment_confirmed_by: OTHER,
      payment_confirmed_at: "2026-01-01T00:00:00Z",
      cancellation_requested_by: ME,
      cancellation_requested_at: "2026-12-10T00:00:00Z",
      cancellation_reason: "Incumplimiento",
    },
  ],
  payments: [
    { id: "p-mine", subscription_id: "s-mine", amount: 1000, payment_method: "transferencia", recorded_by: ME, confirmed_at: null, paid_at: null, created_at: "2026-12-12T00:00:00Z" },
    { id: "p-other", subscription_id: "s-other", amount: 2000, payment_method: "transferencia", recorded_by: OTHER, confirmed_at: null, paid_at: null, created_at: "2026-12-12T00:00:00Z" },
  ],
  profiles: [
    { id: "c1", first_name: "Carla", last_name: "Uno", email: "carla@x.mx" },
    { id: "c2", first_name: "Diego", last_name: "Dos", email: "diego@x.mx" },
    { id: "c3", first_name: "Elena", last_name: "Tres", email: "elena@x.mx" },
    { id: "c4", first_name: "Fer", last_name: "Cuatro", email: "fer@x.mx" },
    { id: "c5", first_name: "Gabo", last_name: "Cinco", email: "gabo@x.mx" },
    { id: "c6", first_name: "Hugo", last_name: "Prueba", email: "hugo@x.mx" },
    { id: "c7", first_name: "Iris", last_name: "Activa", email: "iris@x.mx" },
    { id: ME, first_name: "Admin", last_name: "Uno", email: "a1@x.mx" },
    { id: OTHER, first_name: "Luis", last_name: "Prado", email: "a2@x.mx" },
  ],
};

function builder(table: string) {
  const result = { data: DATA[table] ?? [], error: null };
  const b: Record<string, unknown> = {};
  for (const m of ["select", "order", "in", "eq", "is", "neq"]) b[m] = () => b;
  b.then = (resolve: (v: unknown) => void) => resolve(result);
  return b;
}

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    from: (t: string) => builder(t),
    auth: { getSession: async () => ({ data: { session: { access_token: "tok" } } }) },
  }),
}));

vi.mock("../../_context/user-context", () => ({
  useUser: () => ({ user: { id: ME, role: "ADMIN" } }),
}));

import AdminMembresiasPage from "./page";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
  vi.stubGlobal("fetch", fetchMock);
});

function row(name: RegExp) {
  return screen.getByText(name).closest("li") as HTMLElement;
}

function sentBody() {
  const [, init] = fetchMock.mock.calls[0]!;
  return JSON.parse((init as RequestInit).body as string);
}

describe("<AdminMembresiasPage />", () => {
  it("abre en pagos por confirmar con datos reales", async () => {
    render(<AdminMembresiasPage />);
    expect(await screen.findByText("Carla Uno")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Pagos por confirmar/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByText("Fer Cuatro")).not.toBeInTheDocument();
  });

  it("quien registró el pago no ve el botón de confirmarlo", async () => {
    render(<AdminMembresiasPage />);
    await screen.findByText("Carla Uno");
    const r = row(/Carla Uno/);
    expect(within(r).queryByRole("button", { name: /Confirmar pago/ })).toBeNull();
    expect(r).toHaveTextContent(/registrado por ti · lo confirma otro administrador/);
  });

  it("otro administrador confirma y se manda la confirmación explícita", async () => {
    const user = userEvent.setup();
    render(<AdminMembresiasPage />);
    await screen.findByText("Diego Dos");
    const r = row(/Diego Dos/);
    expect(r).toHaveTextContent(/registrado por Luis Prado/);
    await user.click(within(r).getByRole("button", { name: /Confirmar pago/ }));
    await user.click(await screen.findByRole("button", { name: /Confirmar y activar/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock.mock.calls[0]![0]).toMatch(/\/api\/v1\/memberships\/payments\/confirm$/);
    expect(sentBody()).toEqual({ subscription_id: "s-other", payment_id: "p-other", confirm: true });
    expect(await screen.findByText(/ya está activa/)).toBeInTheDocument();
  });

  it("registrar pago sugiere el monto del plan y lo manda", async () => {
    const user = userEvent.setup();
    render(<AdminMembresiasPage />);
    await screen.findByText("Elena Tres");
    await user.click(within(row(/Elena Tres/)).getByRole("button", { name: /Registrar pago/ }));
    const amount = (await screen.findByLabelText(/Monto antes de IVA/)) as HTMLInputElement;
    expect(Number(amount.value)).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: /^Registrar pago$/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock.mock.calls[0]![0]).toMatch(/\/memberships\/payments$/);
    expect(sentBody()).toMatchObject({ subscription_id: "s-new", amount: Number(amount.value), payment_method: "transferencia" });
  });

  it("muestra el error del API sin cerrar el diálogo", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ message: "La doble verificación exige que el pago sea confirmado por una persona distinta" }),
    });
    const user = userEvent.setup();
    render(<AdminMembresiasPage />);
    await screen.findByText("Diego Dos");
    await user.click(within(row(/Diego Dos/)).getByRole("button", { name: /Confirmar pago/ }));
    await user.click(await screen.findByRole("button", { name: /Confirmar y activar/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/persona distinta/);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("cancelaciones: autoriza la de otro, no la propia", async () => {
    const user = userEvent.setup();
    render(<AdminMembresiasPage />);
    await screen.findByText("Carla Uno");
    await user.click(screen.getByRole("tab", { name: /Cancelaciones/ }));
    expect(within(row(/Gabo Cinco/)).queryByRole("button", { name: /Autorizar cancelación/ })).toBeNull();
    expect(row(/Gabo Cinco/)).toHaveTextContent(/la autoriza otro administrador/);

    await user.click(within(row(/Fer Cuatro/)).getByRole("button", { name: /Autorizar cancelación/ }));
    await user.click(await screen.findByRole("button", { name: /Cancelar membresía/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(sentBody()).toEqual({ subscription_id: "s-cancel", confirm: true });
  });

  it("solicitar cancelación exige motivo", async () => {
    const user = userEvent.setup();
    render(<AdminMembresiasPage />);
    await screen.findByText("Elena Tres");
    await user.click(within(row(/Elena Tres/)).getByRole("button", { name: /Solicitar cancelación/ }));
    await user.click(await screen.findByRole("button", { name: /Suspender y solicitar/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/motivo/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("una prueba que ya pagó se puede registrar para activarla", async () => {
    const user = userEvent.setup();
    render(<AdminMembresiasPage />);
    await screen.findByText("Carla Uno");
    await user.click(screen.getByRole("tab", { name: /En prueba/ }));
    expect(within(row(/Hugo Prueba/)).getByRole("button", { name: /Registrar pago/ })).toBeInTheDocument();
  });

  it("una membresía activa no ofrece registrar mensualidades que nadie podría confirmar", async () => {
    const user = userEvent.setup();
    render(<AdminMembresiasPage />);
    await screen.findByText("Carla Uno");
    await user.click(screen.getByRole("tab", { name: /Activas/ }));
    const r = row(/Iris Activa/);
    expect(within(r).queryByRole("button", { name: /Registrar/ })).toBeNull();
    expect(within(r).getByRole("button", { name: /Solicitar cancelación/ })).toBeInTheDocument();
  });
});

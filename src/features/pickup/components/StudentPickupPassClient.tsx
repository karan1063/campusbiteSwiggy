"use client";

import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { StudentHeader } from "@/features/student/components/StudentHeader";

export interface StudentPickupPassItem {
  id: string;
  pass_type: "individual" | "group_participant" | "subscription_meal";
  order_id: string | null;
  group_order_id: string | null;
  subscription_meal_id: string | null;
  pickup_ref: string;
  qr_payload: string;
  pass_status:
    | "awaiting_preparation"
    | "ready_for_pickup"
    | "available_at_hub"
    | "collected"
    | "expired"
    | "cancelled";
  pickup_date: string;
  start_time: string | null;
  end_time: string | null;
  restaurant_name: string;
  items_summary: string;
  handed_over_at: string | null;
  available_at_hub_at: string | null;
  collected_at: string | null;
}

export interface PickupHubInfo {
  hub_name: string;
  location_description: string;
  instructions: string;
}

interface StudentPickupPassClientProps {
  studentId: string;
  fullName: string;
  email: string;
  initialHub: PickupHubInfo | null;
  initialPasses: StudentPickupPassItem[];
  initialError: string | null;
}

const STATUS_STYLES: Record<string, { label: string; badge: string }> = {
  awaiting_preparation: {
    label: "Awaiting Preparation",
    badge: "bg-cb-grey text-cb-navy",
  },
  ready_for_pickup: {
    label: "Ready for Pickup",
    badge: "bg-cb-orange text-cb-white",
  },
  available_at_hub: {
    label: "Available at Pickup Hub",
    badge: "bg-cb-teal text-cb-white",
  },
  collected: {
    label: "Collected",
    badge: "bg-cb-navy text-cb-white",
  },
  expired: {
    label: "Expired",
    badge: "bg-red-100 text-red-700",
  },
  cancelled: {
    label: "Cancelled / Skipped",
    badge: "bg-red-100 text-red-700",
  },
};

export function StudentPickupPassClient({
  studentId,
  fullName,
  email,
  initialHub,
  initialPasses,
  initialError,
}: StudentPickupPassClientProps) {
  const [passes, setPasses] = useState<StudentPickupPassItem[]>(initialPasses);
  const [hub, setHub] = useState<PickupHubInfo | null>(initialHub);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  useEffect(() => {
    let active = true;
    async function generateAll() {
      const entries: Record<string, string> = {};
      for (const p of passes) {
        if (
          p.pass_status === "ready_for_pickup" ||
          p.pass_status === "available_at_hub"
        ) {
          try {
            entries[p.id] = await QRCode.toDataURL(p.qr_payload, {
              width: 180,
              margin: 1,
              color: { dark: "#171B2E", light: "#FFFFFF" },
            });
          } catch {
            // fallback handled in UI
          }
        }
      }
      if (active) setQrMap(entries);
    }
    void generateAll();
    return () => {
      active = false;
    };
  }, [passes]);

  async function handleRefresh() {
    setRefreshing(true);
    setError(null);
    try {
      const res = await fetch("/api/student/pickup-passes", {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        hub?: PickupHubInfo;
        passes?: StudentPickupPassItem[];
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to refresh pickup passes.");
        return;
      }
      if (json.hub) setHub(json.hub);
      if (Array.isArray(json.passes)) setPasses(json.passes);
    } catch {
      setError("Network error while refreshing pickup passes.");
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="min-h-screen bg-cb-warm-white">
      <StudentHeader studentId={studentId} fullName={fullName} email={email} />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/student"
              className="text-xs font-semibold text-cb-orange hover:underline"
            >
              ← Back to Student Dashboard
            </Link>
            <h1 className="mt-1 text-2xl font-bold text-cb-navy">
              Campus Pickup Passes
            </h1>
            <p className="text-xs text-cb-navy/70">
              {hub
                ? `${hub.hub_name} · ${hub.location_description}`
                : "Your Food, Ready Before Your Break."}
            </p>
          </div>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
            className="rounded-xl bg-cb-navy px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-navy/90 disabled:opacity-50"
          >
            {refreshing ? "Refreshing..." : "Refresh Passes"}
          </button>
        </div>

        {hub ? (
          <div className="mt-4 rounded-xl border border-cb-teal/30 bg-cb-teal/10 px-4 py-3 text-xs text-cb-navy">
            <strong>How Pickup Works:</strong> Wait until your order is{" "}
            <strong>Ready for Pickup</strong>, then show your{" "}
            <strong>QR Code</strong> or{" "}
            <strong className="font-mono">PKP-XXXXXX</strong> ID at the
            restaurant / pickup counter. Once scanned, your order is
            automatically marked <strong>Pickup Done</strong>.
          </div>
        ) : null}

        {error ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        {passes.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-cb-grey bg-cb-white p-8 text-center text-sm text-cb-navy/70">
            No pickup passes yet. Place an individual order, join a group order, or subscribe to a Monthly Dabba plan.
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {passes.map((p) => {
              const st = STATUS_STYLES[p.pass_status] ?? {
                label: p.pass_status,
                badge: "bg-cb-grey text-cb-navy",
              };
              const isReady =
                p.pass_status === "ready_for_pickup" ||
                p.pass_status === "available_at_hub";

              return (
                <div
                  key={p.id}
                  className={`rounded-2xl border p-5 shadow-xs ${
                    isReady
                      ? "border-cb-teal bg-cb-white"
                      : "border-cb-grey bg-cb-white/85"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded-full bg-cb-navy/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cb-navy">
                        {p.pass_type.replaceAll("_", " ")}
                      </span>
                      <h2 className="mt-1.5 text-base font-bold text-cb-navy">
                        {p.restaurant_name}
                      </h2>
                      <p className="text-xs text-cb-navy/75">
                        {p.items_summary}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${st.badge}`}
                    >
                      {st.label}
                    </span>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-cb-warm-white p-3 text-xs">
                    <div>
                      <dt className="text-cb-navy/60">Pickup Reference</dt>
                      <dd className="font-mono font-bold text-cb-orange">
                        {p.pickup_ref}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-cb-navy/60">Pickup Date &amp; Slot</dt>
                      <dd className="font-semibold text-cb-navy">
                        {p.pickup_date}
                        {p.start_time && p.end_time
                          ? ` · ${p.start_time.slice(0, 5)}–${p.end_time.slice(0, 5)}`
                          : ""}
                      </dd>
                    </div>
                  </dl>

                  {isReady ? (
                    <div className="mt-4 flex flex-col items-center rounded-xl border border-cb-teal/30 bg-cb-warm-white p-4">
                      {qrMap[p.id] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={qrMap[p.id]}
                          alt={`QR Pickup Pass ${p.pickup_ref}`}
                          className="h-40 w-40 rounded-lg bg-cb-white p-1"
                        />
                      ) : (
                        <div className="flex h-40 w-40 items-center justify-center rounded-lg bg-cb-white text-xs text-cb-navy/60">
                          Generating QR...
                        </div>
                      )}
                      <p className="mt-2 text-[11px] font-semibold text-cb-teal">
                        {p.pass_status === "available_at_hub"
                          ? "Available at Campus Pickup Hub — Scan to Collect"
                          : "Ready at Kitchen — Show QR at Hub"}
                      </p>
                    </div>
                  ) : p.pass_status === "collected" ? (
                    <p className="mt-3 text-xs font-semibold text-cb-navy/70">
                      Collected on{" "}
                      {p.collected_at
                        ? new Date(p.collected_at).toLocaleString("en-IN")
                        : "record"}
                    </p>
                  ) : (
                    <p className="mt-3 text-xs text-cb-navy/60">
                      QR code activates once the meal is Ready for Pickup.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

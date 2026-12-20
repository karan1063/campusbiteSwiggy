"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

export interface PickupHubDashboardData {
  hub: {
    hub_name: string;
    location_description: string;
    instructions: string;
  };
  kpis: {
    expected_today: number;
    ready_for_pickup: number;
    pending_collections: number;
    completed_collections: number;
    expired_or_cancelled: number;
  };
  slots: {
    id: string;
    pickup_date: string;
    start_time: string;
    end_time: string;
    capacity: number;
    current_bookings: number;
    is_active: boolean;
    pending_passes: number;
    collected_passes: number;
  }[];
  passes: {
    id: string;
    pass_type: string;
    pickup_ref: string;
    pass_status: string;
    pickup_date: string;
    start_time: string | null;
    end_time: string | null;
    restaurant_name: string;
    student_name: string;
    handed_over_at: string | null;
    available_at_hub_at: string | null;
    collected_at: string | null;
  }[];
}

interface PreviewResult {
  found: boolean;
  eligibility: string;
  reason: string;
  pass?: {
    id: string;
    pass_type: string;
    pickup_ref: string;
    pass_status: string;
    pickup_date: string;
    slot_label: string;
    restaurant_name: string;
  };
}

interface AdminPickupHubClientProps {
  initialDashboard: PickupHubDashboardData | null;
  restaurants: { id: string; name: string }[];
  initialError: string | null;
}

export function AdminPickupHubClient({
  initialDashboard,
  restaurants,
  initialError,
}: AdminPickupHubClientProps) {
  const [dashboard, setDashboard] = useState<PickupHubDashboardData | null>(
    initialDashboard
  );
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);

  // Scanner & Manual Verification state
  const [tokenInput, setTokenInput] = useState("");
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraMessage, setCameraMessage] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Hub Config state
  const [hubName, setHubName] = useState(
    initialDashboard?.hub?.hub_name ?? "CampusBite Central Pickup Hub"
  );
  const [hubLocation, setHubLocation] = useState(
    initialDashboard?.hub?.location_description ?? ""
  );
  const [hubInstructions, setHubInstructions] = useState(
    initialDashboard?.hub?.instructions ?? ""
  );
  const [savingHub, setSavingHub] = useState(false);

  // Filters
  const [filterDate, setFilterDate] = useState("");
  const [filterRestId, setFilterRestId] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterType, setFilterType] = useState("");
  const [loadingDash, setLoadingDash] = useState(false);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  async function refreshDashboard() {
    setLoadingDash(true);
    try {
      const params = new URLSearchParams();
      if (filterDate) params.set("date", filterDate);
      if (filterRestId) params.set("restaurantId", filterRestId);
      if (filterStatus) params.set("status", filterStatus);
      if (filterType) params.set("passType", filterType);

      const res = await fetch(`/api/admin/pickup-hub?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        dashboard?: PickupHubDashboardData;
        error?: string;
      };
      if (res.ok && json.dashboard) {
        setDashboard(json.dashboard);
      } else if (json.error) {
        setError(json.error);
      }
    } finally {
      setLoadingDash(false);
    }
  }

  async function handleStartCamera() {
    setCameraMessage(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraMessage(
        "Camera API unavailable in this browser. Use manual QR/reference entry below."
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);

      // Use BarcodeDetector if supported
      type BarcodeDetectorCtor = new (opts: { formats: string[] }) => {
        detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
      };
      const BD = (
        window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }
      ).BarcodeDetector;

      if (!BD) {
        setCameraMessage(
          "Camera active, but BarcodeDetector is not supported here. Enter the PKP-XXXXXX reference manually."
        );
        return;
      }

      const detector = new BD({ formats: ["qr_code"] });
      const scanLoop = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes.length > 0 && codes[0].rawValue) {
            setTokenInput(codes[0].rawValue);
            handleStopCamera();
            await handlePreviewToken(codes[0].rawValue);
            return;
          }
        } catch {
          // continue scanning
        }
        if (streamRef.current) {
          requestAnimationFrame(() => void scanLoop());
        }
      };
      requestAnimationFrame(() => void scanLoop());
    } catch {
      setCameraMessage(
        "Camera permission denied or no camera detected. Use manual reference entry below."
      );
    }
  }

  function handleStopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  async function handlePreviewToken(value = tokenInput) {
    const trimmed = value.trim();
    if (!trimmed) return;
    setVerifying(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/pickup-hub/verify?token=${encodeURIComponent(trimmed)}`,
        { cache: "no-store" }
      );
      const json = (await res.json()) as {
        verification?: PreviewResult;
        error?: string;
      };
      if (!res.ok || !json.verification) {
        setError(json.error ?? "Verification preview failed.");
        return;
      }
      setPreview(json.verification);
    } catch {
      setError("Network error while verifying token.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleConfirmCollect(value = tokenInput) {
    const trimmed = value.trim();
    if (!trimmed) return;
    setVerifying(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/pickup-hub/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tokenOrRef: trimmed }),
      });
      const json = (await res.json()) as {
        result?: { pickup_ref: string; collected_at: string };
        error?: string;
      };
      if (!res.ok || !json.result) {
        setError(json.error ?? "Collection rejected.");
        return;
      }
      setNotice(
        `Collected! Pass ${json.result.pickup_ref} verified at ${new Date(json.result.collected_at).toLocaleTimeString("en-IN")}.`
      );
      setPreview(null);
      setTokenInput("");
      await refreshDashboard();
    } catch {
      setError("Network error while confirming collection.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleMarkAvailable(passId: string) {
    setError(null);
    setNotice(null);
    const res = await fetch("/api/admin/pickup-hub", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_available", passId }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "Failed to mark available at hub.");
      return;
    }
    setNotice("Order marked Available at Pickup Hub & student notified.");
    await refreshDashboard();
  }

  async function handleSaveHubConfig(e: FormEvent) {
    e.preventDefault();
    setSavingHub(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/pickup-hub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_hub",
          hubName,
          location: hubLocation,
          instructions: hubInstructions,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to save hub config.");
        return;
      }
      setNotice("Campus Pickup Hub configuration saved.");
      await refreshDashboard();
    } finally {
      setSavingHub(false);
    }
  }

  async function handleSlotToggle(slotId: string, capacity: number, isActive: boolean) {
    setError(null);
    const res = await fetch("/api/admin/pickup-hub", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_slot",
        slotId,
        capacity,
        isActive,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "Failed to update slot.");
      return;
    }
    await refreshDashboard();
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <h1 className="text-xl font-bold text-cb-navy">
          Smart Campus Pickup Hub &amp; QR Verification
        </h1>
        <p className="mt-1 text-xs text-cb-navy/70">
          Scan QR pickup passes, verify manual references, record hub arrivals, and manage pickup slot capacity.
        </p>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-xl border border-cb-teal/40 bg-cb-teal/10 px-4 py-3 text-sm text-cb-navy">
          {notice}
        </div>
      ) : null}

      {/* KPIs */}
      {dashboard ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {[
            { label: "Expected Today", value: dashboard.kpis.expected_today },
            { label: "Ready for Pickup", value: dashboard.kpis.ready_for_pickup },
            {
              label: "Pending Collections",
              value: dashboard.kpis.pending_collections,
            },
            {
              label: "Completed Collections",
              value: dashboard.kpis.completed_collections,
            },
            {
              label: "Expired / Cancelled",
              value: dashboard.kpis.expired_or_cancelled,
            },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs"
            >
              <span className="block text-[11px] font-semibold text-cb-navy/60">
                {k.label}
              </span>
              <span className="mt-1 block text-xl font-bold text-cb-navy">
                {k.value}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {/* QR Scanner & Manual Verification */}
      <section className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-cb-navy">
            Pickup Hub QR Scanner &amp; Manual Verification
          </h2>
          {!cameraActive ? (
            <button
              type="button"
              onClick={() => void handleStartCamera()}
              className="rounded-lg bg-cb-navy px-3.5 py-1.5 text-xs font-semibold text-cb-white hover:bg-cb-navy/90"
            >
              Open Camera Scanner
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStopCamera}
              className="rounded-lg border border-red-200 px-3.5 py-1.5 text-xs font-semibold text-red-600"
            >
              Stop Camera
            </button>
          )}
        </div>

        {cameraMessage ? (
          <p className="mt-2 text-xs text-amber-700">{cameraMessage}</p>
        ) : null}

        {cameraActive ? (
          <div className="mt-3 overflow-hidden rounded-xl border border-cb-grey bg-black">
            <video ref={videoRef} className="max-h-64 w-full object-cover" muted />
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          <input
            type="text"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="Scan QR payload (CB-PKP:...) or enter PKP-XXXXXX reference"
            className="min-w-[240px] flex-1 rounded-lg border border-cb-grey px-3 py-2 font-mono text-xs text-cb-navy"
          />
          <button
            type="button"
            disabled={verifying || !tokenInput.trim()}
            onClick={() => void handlePreviewToken()}
            className="rounded-lg bg-cb-navy px-4 py-2 text-xs font-semibold text-cb-white disabled:opacity-50"
          >
            Check Eligibility
          </button>
          <button
            type="button"
            disabled={verifying || !tokenInput.trim()}
            onClick={() => void handleConfirmCollect()}
            className="rounded-lg bg-cb-teal px-4 py-2 text-xs font-semibold text-cb-white disabled:opacity-50"
          >
            Verify &amp; Collect
          </button>
        </div>

        {preview ? (
          <div className="mt-4 rounded-xl border border-cb-grey bg-cb-warm-white p-4 text-xs">
            <p className="font-bold text-cb-navy">
              Eligibility:{" "}
              <span
                className={
                  preview.eligibility === "eligible"
                    ? "text-cb-teal"
                    : "text-red-600"
                }
              >
                {preview.eligibility.toUpperCase()}
              </span>{" "}
              — {preview.reason}
            </p>
            {preview.pass ? (
              <p className="mt-1 text-cb-navy/80">
                {preview.pass.pickup_ref} · {preview.pass.restaurant_name} ·{" "}
                {preview.pass.slot_label} ({preview.pass.pass_type})
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Operational Passes List */}
      <section className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-cb-navy">
          Pickup Operations Queue
        </h2>

        <div className="mt-3 grid gap-2 sm:grid-cols-5">
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="rounded-lg border border-cb-grey px-2.5 py-1.5 text-xs text-cb-navy"
          />
          <select
            value={filterRestId}
            onChange={(e) => setFilterRestId(e.target.value)}
            className="rounded-lg border border-cb-grey px-2.5 py-1.5 text-xs text-cb-navy"
          >
            <option value="">All Restaurants</option>
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-lg border border-cb-grey px-2.5 py-1.5 text-xs text-cb-navy"
          >
            <option value="">All Statuses</option>
            <option value="awaiting_preparation">Awaiting Prep</option>
            <option value="ready_for_pickup">Ready for Pickup</option>
            <option value="available_at_hub">Available at Hub</option>
            <option value="collected">Collected</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="rounded-lg border border-cb-grey px-2.5 py-1.5 text-xs text-cb-navy"
          >
            <option value="">All Types</option>
            <option value="individual">Individual</option>
            <option value="group_participant">Group Participant</option>
            <option value="subscription_meal">Subscription Meal</option>
          </select>
          <button
            type="button"
            disabled={loadingDash}
            onClick={() => void refreshDashboard()}
            className="rounded-lg bg-cb-orange px-3 py-1.5 text-xs font-semibold text-cb-white"
          >
            {loadingDash ? "Loading..." : "Apply Filters"}
          </button>
        </div>

        <div className="mt-4 space-y-2">
          {(dashboard?.passes ?? []).length === 0 ? (
            <p className="py-6 text-center text-xs text-cb-navy/65">
              No pickup passes match your filters.
            </p>
          ) : (
            (dashboard?.passes ?? []).map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cb-grey/80 bg-cb-warm-white p-3 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-cb-orange">
                    {p.pickup_ref}
                  </span>{" "}
                  <span className="font-semibold text-cb-navy">
                    {p.student_name}
                  </span>{" "}
                  <span className="text-cb-navy/70">
                    ({p.pass_type.replaceAll("_", " ")})
                  </span>
                  <p className="text-cb-navy/75">
                    {p.restaurant_name} · {p.pickup_date}{" "}
                    {p.start_time ? `(${p.start_time.slice(0, 5)})` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-cb-navy/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-navy">
                    {p.pass_status.replaceAll("_", " ")}
                  </span>
                  {p.pass_status === "ready_for_pickup" ? (
                    <button
                      type="button"
                      onClick={() => void handleMarkAvailable(p.id)}
                      className="rounded-lg bg-cb-navy px-2.5 py-1 text-[11px] font-semibold text-cb-white"
                    >
                      Mark Available at Hub
                    </button>
                  ) : null}
                  {p.pass_status === "ready_for_pickup" ||
                  p.pass_status === "available_at_hub" ? (
                    <button
                      type="button"
                      onClick={() => void handleConfirmCollect(p.pickup_ref)}
                      className="rounded-lg bg-cb-teal px-2.5 py-1 text-[11px] font-semibold text-cb-white"
                    >
                      Verify &amp; Collect
                    </button>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Hub Config & Slot Capacity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSaveHubConfig}
          className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs space-y-3"
        >
          <h2 className="text-base font-bold text-cb-navy">
            Configure Campus Pickup Hub
          </h2>
          <div>
            <label className="block text-xs font-semibold text-cb-navy">
              Hub Name
            </label>
            <input
              type="text"
              required
              value={hubName}
              onChange={(e) => setHubName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-cb-navy">
              Location Description
            </label>
            <input
              type="text"
              required
              value={hubLocation}
              onChange={(e) => setHubLocation(e.target.value)}
              className="mt-1 w-full rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-cb-navy">
              Collection Instructions
            </label>
            <input
              type="text"
              value={hubInstructions}
              onChange={(e) => setHubInstructions(e.target.value)}
              className="mt-1 w-full rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy"
            />
          </div>
          <button
            type="submit"
            disabled={savingHub}
            className="rounded-lg bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white"
          >
            {savingHub ? "Saving..." : "Save Hub Settings"}
          </button>
        </form>

        <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-cb-navy">
            Pickup Slot Capacity Management
          </h2>
          <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
            {(dashboard?.slots ?? []).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-cb-warm-white px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-cb-navy">
                    {s.pickup_date} · {s.start_time.slice(0, 5)}–
                    {s.end_time.slice(0, 5)}
                  </p>
                  <p className="text-[11px] text-cb-navy/65">
                    Booked: {s.current_bookings}/{s.capacity} · Pending:{" "}
                    {s.pending_passes} · Collected: {s.collected_passes}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleSlotToggle(s.id, s.capacity, !s.is_active)
                  }
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    s.is_active
                      ? "bg-cb-teal/15 text-cb-teal"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {s.is_active ? "Enabled" : "Disabled"}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

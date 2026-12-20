export type ExternalChannel = "email" | "sms" | "whatsapp";

export interface ExternalProviderStatus {
  channel: ExternalChannel;
  provider: string;
  configured: boolean;
  missingEnvVars: string[];
}

export interface ExternalDispatchResult {
  channel: ExternalChannel;
  delivered: false | true;
  status: "not_configured" | "failed" | "dispatched";
  detail: string;
}

export function getExternalNotificationProviderStatuses(): ExternalProviderStatus[] {
  const emailMissing = !process.env.RESEND_API_KEY
    ? ["RESEND_API_KEY", "NOTIFICATION_FROM_EMAIL"]
    : !process.env.NOTIFICATION_FROM_EMAIL
    ? ["NOTIFICATION_FROM_EMAIL"]
    : [];

  const smsMissing = [
    !process.env.TWILIO_ACCOUNT_SID && "TWILIO_ACCOUNT_SID",
    !process.env.TWILIO_AUTH_TOKEN && "TWILIO_AUTH_TOKEN",
    !process.env.TWILIO_FROM_NUMBER && "TWILIO_FROM_NUMBER",
  ].filter((x): x is string => Boolean(x));

  const whatsappMissing = [
    !process.env.WHATSAPP_CLOUD_TOKEN && "WHATSAPP_CLOUD_TOKEN",
    !process.env.WHATSAPP_PHONE_NUMBER_ID && "WHATSAPP_PHONE_NUMBER_ID",
  ].filter((x): x is string => Boolean(x));

  return [
    {
      channel: "email",
      provider: "Resend",
      configured: emailMissing.length === 0,
      missingEnvVars: emailMissing,
    },
    {
      channel: "sms",
      provider: "Twilio SMS",
      configured: smsMissing.length === 0,
      missingEnvVars: smsMissing,
    },
    {
      channel: "whatsapp",
      provider: "Meta WhatsApp Cloud API",
      configured: whatsappMissing.length === 0,
      missingEnvVars: whatsappMissing,
    },
  ];
}

export async function dispatchExternalNotification(
  channel: ExternalChannel,
  recipient: string,
  subject: string,
  body: string
): Promise<ExternalDispatchResult> {
  const statuses = getExternalNotificationProviderStatuses();
  const target = statuses.find((s) => s.channel === channel);

  if (!target || !target.configured) {
    return {
      channel,
      delivered: false,
      status: "not_configured",
      detail: `Provider not configured. Missing: ${(target?.missingEnvVars ?? []).join(", ")}. In-app notification remains unaffected.`,
    };
  }

  if (channel === "email") {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.NOTIFICATION_FROM_EMAIL,
          to: [recipient],
          subject,
          text: body,
        }),
      });
      if (!res.ok) {
        return {
          channel,
          delivered: false,
          status: "failed",
          detail: `Resend API returned HTTP ${res.status}`,
        };
      }
      return {
        channel,
        delivered: true,
        status: "dispatched",
        detail: "Dispatched via Resend.",
      };
    } catch (err) {
      return {
        channel,
        delivered: false,
        status: "failed",
        detail: err instanceof Error ? err.message : "Email dispatch failed.",
      };
    }
  }

  return {
    channel,
    delivered: false,
    status: "not_configured",
    detail: `Live ${channel.toUpperCase()} dispatch requires verified sender templates.`,
  };
}

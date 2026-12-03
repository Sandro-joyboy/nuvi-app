"use client";

// Vercel Web Analytics e Speed Insights: contam visitas e medem a rapidez, sem cookies.
// O endereço vai sem a parte depois do "?" (pode levar e-mails, códigos ou destinos de login).
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

const clean = <T extends { url: string }>(event: T): T => ({ ...event, url: event.url.split("?")[0].split("#")[0] });

export default function Analytics() {
  return (
    <>
      <VercelAnalytics beforeSend={clean} />
      <SpeedInsights beforeSend={clean} />
    </>
  );
}

"use client";

import { useSyncExternalStore } from "react";
import { accountKey } from "@/app/components/account-storage";

import { markDirty } from "@/app/components/sync/dirty";
import { DEFAULT_SETTINGS, type WorkspaceSettings } from "./settings-model";

export * from "./settings-model";

const SETTINGS_KEY = "nuvi-workspace-settings";
const EVENT = "nuvi-settings-change";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

let cacheRaw: string | null = null;
let cacheVal: WorkspaceSettings = DEFAULT_SETTINGS;

export function readSettings(): WorkspaceSettings {
  try {
    const raw = window.localStorage.getItem(accountKey(SETTINGS_KEY));
    if (raw === cacheRaw) return cacheVal;
    cacheRaw = raw;
    if (!raw) {
      cacheVal = DEFAULT_SETTINGS;
      return cacheVal;
    }
    const parsed = JSON.parse(raw) as Partial<WorkspaceSettings>;
    cacheVal = {
      ...DEFAULT_SETTINGS,
      ...parsed,
      notifications: {
        email: { ...DEFAULT_SETTINGS.notifications.email, ...(parsed.notifications?.email ?? {}) },
        app: { ...DEFAULT_SETTINGS.notifications.app, ...(parsed.notifications?.app ?? {}) },
        whatsapp: { ...DEFAULT_SETTINGS.notifications.whatsapp, ...(parsed.notifications?.whatsapp ?? {}) },
      },
      mocoStores: Array.isArray(parsed.mocoStores) ? parsed.mocoStores : [],
      pixelSites: Array.isArray(parsed.pixelSites) ? parsed.pixelSites : [],
      members: Array.isArray(parsed.members) ? parsed.members : [],
      emailConnector:
        parsed.emailConnector && typeof parsed.emailConnector.address === "string"
          ? parsed.emailConnector
          : null,
    };
    return cacheVal;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(next: WorkspaceSettings) {
  try {
    window.localStorage.setItem(accountKey(SETTINGS_KEY), JSON.stringify(next));
    markDirty("doc/settings");
  } catch {
    /* armazenamento indisponível */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function updateSettings(patch: Partial<WorkspaceSettings>) {
  saveSettings({ ...readSettings(), ...patch });
}

export function useWorkspaceSettings(): WorkspaceSettings {
  return useSyncExternalStore(subscribe, readSettings, () => DEFAULT_SETTINGS);
}

/** Apaga as definições guardadas desta conta. */
export function clearSettings() {
  try {
    window.localStorage.removeItem(accountKey(SETTINGS_KEY));
    markDirty("doc/settings");
  } catch {
    /* armazenamento indisponível */
  }
  window.dispatchEvent(new Event(EVENT));
}

"use client";

import { Download, Smartphone, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "pattani-social-dev-pwa:install-dismissed:v1";
const noop = () => () => {};

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as { standalone?: boolean }).standalone === true
  );
}

function isDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function detectIosInstallHint(): boolean {
  if (isStandalone() || isDismissed()) return false;
  const ua = window.navigator.userAgent;
  return /iPhone|iPad|iPod/i.test(ua) && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
}

export function PwaInstallBanner() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [installed, setInstalled] = useState(false);
  const iosEligible = useSyncExternalStore(noop, detectIosInstallHint, () => false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
    }
    if (isStandalone() || isDismissed()) return;

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    setDismissed(true);
    setPromptEvent(null);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  };

  const install = async () => {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setPromptEvent(null);
  };

  const showIosHint = iosEligible && !dismissed;
  if (installed || dismissed || (!promptEvent && !showIosHint)) return null;

  return (
    <div className="pwa-banner" role="region" aria-label="ติดตั้งแอปลงหน้าจอโฮม">
      {promptEvent ? (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flex: "1 1 220px" }}>
            <Smartphone size={18} style={{ color: "var(--primary)", flexShrink: 0 }} />
            <span>
              ติดตั้ง <strong>สอบ พมจ.ปัตตานี</strong> ลงหน้าจอโฮม เพื่ออ่านและทำข้อสอบได้แม้ออฟไลน์
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
            <button type="button" onClick={() => void install()} className="btn-primary" style={{ padding: "0.45rem 0.85rem", fontSize: "0.82rem" }}>
              <Download size={15} />
              ติดตั้งแอป
            </button>
            <button type="button" onClick={dismiss} className="icon-btn" aria-label="ปิดแถบแนะนำติดตั้ง">
              <X size={16} />
            </button>
          </div>
        </>
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flex: "1 1 220px" }}>
            <Smartphone size={18} style={{ color: "var(--primary)", flexShrink: 0 }} />
            <span>
              ใช้งานแบบแอปบน iPhone: แตะปุ่ม <strong>แชร์ (↑)</strong> ด้านล่าง แล้วเลือก{" "}
              <strong>เพิ่มไปยังหน้าจอโฮม</strong>
            </span>
          </div>
          <button type="button" onClick={dismiss} className="icon-btn" aria-label="ปิดคำแนะนำ iOS">
            <X size={16} />
          </button>
        </>
      )}
    </div>
  );
}

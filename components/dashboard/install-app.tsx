"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { useI18n } from "@/components/i18n/provider";
import { Button } from "@/components/ui/button";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
const KEY = "rb_install_dismissed";

/**
 * "Install the app" card in the dashboard menu. Android/desktop Chrome: the
 * browser's install prompt. iPhone Safari: a short "Share → Add to Home Screen"
 * hint. Hidden once installed (standalone) or dismissed on this device.
 */
export function InstallApp() {
  const t = useI18n().m.install;
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(KEY) === "1";
    } catch {
      /* storage blocked */
    }
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (standalone || dismissed) return;
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
    /* eslint-disable react-hooks/set-state-in-effect */
    setIos(isIos);
    setHidden(false);
    /* eslint-enable react-hooks/set-state-in-effect */
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
      setHidden(false);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (hidden) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* ignore */
    }
    setHidden(true);
  };

  return (
    <div className="relative rounded-lg border border-brand/30 bg-brand/5 p-3 text-sm">
      <button type="button" onClick={dismiss} aria-label={t.dismiss} className="absolute end-2 top-2 text-muted-foreground hover:text-foreground">
        <X className="size-4" aria-hidden="true" />
      </button>
      <p className="pe-5 font-medium">📱 {t.title}</p>
      {event ? (
        <Button
          type="button"
          size="sm"
          variant="brand"
          className="mt-2 w-full"
          onClick={async () => {
            await event.prompt();
            const choice = await event.userChoice;
            if (choice.outcome === "accepted") setHidden(true);
            setEvent(null);
          }}
        >
          <Download aria-hidden="true" />
          {t.button}
        </Button>
      ) : ios ? (
        <p className="mt-1 text-xs text-muted-foreground">
          {t.iosBefore} <Share className="inline size-3.5 align-text-bottom" aria-label="Share" /> {t.iosAfter}
        </p>
      ) : (
        <p className="mt-1 text-xs text-muted-foreground">{t.androidHint}</p>
      )}
    </div>
  );
}

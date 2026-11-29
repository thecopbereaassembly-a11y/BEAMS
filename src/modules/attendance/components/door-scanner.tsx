"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import jsQR from "jsqr";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Search,
  TriangleAlert,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  markPresentAction,
  searchDoorMembersAction,
  type DoorResult,
} from "../actions/door.actions";
import type { DoorMember } from "../services/door.service";

/** Ignore the same card for this long, so one card held up isn't scanned twice. */
const REPEAT_MS = 4000;
/** How often to look for a QR code in the camera picture. */
const SCAN_EVERY_MS = 180;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

function Avatar({ member, size = 56 }: { member: DoorMember; size?: number }) {
  return member.photoUrl ? (
    <Image
      src={member.photoUrl}
      alt=""
      width={size}
      height={size}
      unoptimized
      className="shrink-0 rounded-full object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground"
      style={{ width: size, height: size, fontSize: size / 2.8 }}
    >
      {initials(member.name)}
    </span>
  );
}

function ResultBanner({ result }: { result: DoorResult }) {
  if (!result.ok) {
    return (
      <div
        role="alert"
        className="flex items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-destructive"
      >
        <TriangleAlert aria-hidden className="h-6 w-6 shrink-0" />
        <p className="text-sm font-medium">{result.error}</p>
      </div>
    );
  }
  const marked = result.outcome === "marked";
  return (
    <div
      role="status"
      className={cn(
        "flex items-center gap-3 rounded-lg border p-3",
        marked
          ? "border-success/40 bg-success/10"
          : "border-warning/40 bg-warning/10",
      )}
    >
      <Avatar member={result.member} />
      <div className="min-w-0 flex-1">
        <p className="break-words text-base font-semibold">
          {result.member.name}
        </p>
        <p className="text-xs text-muted-foreground">
          {result.member.memberNo ?? "No member number yet"}
        </p>
        <p
          className={cn(
            "mt-0.5 flex items-center gap-1 text-sm font-medium",
            marked ? "text-success" : "text-warning",
          )}
        >
          {marked ? (
            <CheckCircle2 aria-hidden className="h-4 w-4" />
          ) : (
            <UserCheck aria-hidden className="h-4 w-4" />
          )}
          {marked ? "Marked present" : "Already marked present"}
        </p>
      </div>
    </div>
  );
}

export function DoorScanner({
  sessionId,
  initialCount,
}: {
  sessionId: string;
  initialCount: number;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const lastRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string>();
  const [result, setResult] = useState<DoorResult | null>(null);
  const [count, setCount] = useState(initialCount);

  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<DoorMember[]>([]);
  const [searching, startSearch] = useTransition();
  const [marking, startMark] = useTransition();

  const record = useCallback(
    async (who: string) => {
      const res = await markPresentAction(sessionId, who);
      setResult(res);
      if (res.ok) {
        setCount(res.presentCount);
        navigator.vibrate?.(res.outcome === "marked" ? 80 : [40, 60, 40]);
      } else {
        navigator.vibrate?.([120, 60, 120]);
      }
      return res;
    },
    [sessionId],
  );

  const stopCamera = useCallback(() => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  const scanFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video || busyRef.current || video.readyState < 2 || !video.videoWidth)
      return;
    const canvas = (canvasRef.current ??= document.createElement("canvas"));
    // Work on a smaller copy of the picture: much faster, still reliable.
    const scale = Math.min(1, 640 / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(image.data, image.width, image.height, {
      inversionAttempts: "dontInvert",
    });
    if (!code?.data) return;

    const now = Date.now();
    if (
      code.data === lastRef.current.text &&
      now - lastRef.current.at < REPEAT_MS
    )
      return;
    lastRef.current = { text: code.data, at: now };

    busyRef.current = true;
    void record(code.data).finally(() => {
      busyRef.current = false;
    });
  }, [record]);

  async function startCamera() {
    setCameraError(undefined);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "This browser can't use the camera. Use the name search below instead.",
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }
      setCameraOn(true);
      timerRef.current = window.setInterval(scanFrame, SCAN_EVERY_MS);
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      setCameraError(
        name === "NotAllowedError"
          ? "Camera permission was refused. Allow camera access for this site in your browser settings, then try again."
          : "Couldn't start the camera. Use the name search below instead.",
      );
    }
  }

  // Always release the camera when leaving the page.
  useEffect(() => stopCamera, [stopCamera]);

  // Search as you type (after a short pause).
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setMatches([]);
      return;
    }
    const t = window.setTimeout(() => {
      startSearch(async () => setMatches(await searchDoorMembersAction(q)));
    }, 300);
    return () => window.clearTimeout(t);
  }, [query]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
        <span className="text-sm text-muted-foreground">Marked present</span>
        <span className="text-2xl font-semibold tabular-nums">{count}</span>
      </div>

      {/* Camera */}
      <section className="space-y-3">
        <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-xl bg-black">
          <video
            ref={videoRef}
            playsInline
            muted
            className={cn("h-full w-full object-cover", !cameraOn && "hidden")}
          />
          {cameraOn ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-[18%] rounded-xl border-4 border-white/80"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-white/80">
              <Camera aria-hidden className="h-10 w-10" />
              <p className="text-sm">
                Point the camera at the QR code on a member&apos;s card.
              </p>
            </div>
          )}
        </div>
        <div className="flex justify-center">
          {cameraOn ? (
            <Button type="button" variant="outline" onClick={stopCamera}>
              <CameraOff aria-hidden className="h-4 w-4" /> Stop camera
            </Button>
          ) : (
            <Button type="button" size="lg" onClick={startCamera}>
              <Camera aria-hidden className="h-5 w-5" /> Start scanning
            </Button>
          )}
        </div>
        {cameraError && (
          <p role="alert" className="text-center text-sm text-destructive">
            {cameraError}
          </p>
        )}
        <div aria-live="polite">
          {result && <ResultBanner result={result} />}
        </div>
      </section>

      {/* Manual */}
      <section className="space-y-3 rounded-xl border bg-card p-4">
        <h2 className="text-sm font-semibold">No card? Find them by name</h2>
        <label className="relative block">
          <span className="sr-only">Name or membership number</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            inputMode="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name or BEA-number"
            className="h-11 w-full rounded-md border border-input bg-background pl-9 pr-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        {searching && (
          <p className="text-xs text-muted-foreground">Searching…</p>
        )}
        {!searching && query.trim().length >= 2 && matches.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No members match &ldquo;{query.trim()}&rdquo;.
          </p>
        )}
        {matches.length > 0 && (
          <ul className="divide-y rounded-md border">
            {matches.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-3 py-2">
                <Avatar member={m} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-medium">{m.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {m.memberNo ?? "—"}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={marking}
                  onClick={() =>
                    startMark(async () => {
                      const res = await record(m.id);
                      if (res.ok) setQuery("");
                    })
                  }
                >
                  Mark present
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

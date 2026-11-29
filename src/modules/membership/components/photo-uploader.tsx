"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Cropper, { type Area } from "react-easy-crop";
import { Button } from "@/components/ui/button";
import {
  removeMemberPhotoAction,
  uploadMemberPhotoAction,
} from "../actions/self-profile.actions";

/** Output size of the saved photo: square, small, sharp enough for any avatar. */
const OUTPUT_PX = 512;
/** Reject absurd originals before trying to decode them in the browser. */
const MAX_ORIGINAL_BYTES = 25 * 1024 * 1024;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read that image."));
    img.src = src;
  });
}

/** Cut the chosen square out of the original and shrink it to OUTPUT_PX. */
async function cropToJpeg(src: string, area: Area): Promise<Blob> {
  const img = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = OUTPUT_PX;
  canvas.height = OUTPUT_PX;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser can't edit images.");
  ctx.imageSmoothingQuality = "high";
  // White behind any transparent PNG areas, so they don't turn black as JPEG.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, OUTPUT_PX, OUTPUT_PX);
  ctx.drawImage(
    img,
    area.x,
    area.y,
    area.width,
    area.height,
    0,
    0,
    OUTPUT_PX,
    OUTPUT_PX,
  );
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error("Could not prepare the photo.")),
      "image/jpeg",
      0.86,
    ),
  );
}

export function PhotoUploader({
  memberId,
  name,
  photoUrl,
  canEdit = true,
  size = 96,
}: {
  memberId: string;
  name: string;
  photoUrl: string | null;
  canEdit?: boolean;
  size?: number;
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  // Free the in-memory copy of the original when the cropper closes.
  useEffect(() => () => void (source && URL.revokeObjectURL(source)), [source]);

  const onCropComplete = useCallback(
    (_: Area, pixels: Area) => setArea(pixels),
    [],
  );

  function chooseFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError(undefined);
    const file = e.target.files?.[0];
    e.target.value = ""; // allow picking the same file again
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose a photo (JPG, PNG or WebP).");
      return;
    }
    if (file.size > MAX_ORIGINAL_BYTES) {
      setError("That photo is very large. Please choose a smaller one.");
      return;
    }
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setSource(URL.createObjectURL(file));
  }

  function save() {
    if (!source || !area) return;
    startTransition(async () => {
      try {
        const blob = await cropToJpeg(source, area);
        const fd = new FormData();
        fd.set("memberId", memberId);
        fd.set("photo", new File([blob], "photo.jpg", { type: "image/jpeg" }));
        const result = await uploadMemberPhotoAction(fd);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setSource(null);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not save the photo.");
      }
    });
  }

  function remove() {
    if (!window.confirm("Remove this photo?")) return;
    setError(undefined);
    startTransition(async () => {
      const fd = new FormData();
      fd.set("memberId", memberId);
      const result = await removeMemberPhotoAction(fd);
      if (!result.ok) setError(result.error);
      else router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-4">
      {photoUrl ? (
        <Image
          src={photoUrl}
          alt={`Photo of ${name}`}
          width={size}
          height={size}
          unoptimized
          className="shrink-0 rounded-full border object-cover"
          style={{ width: size, height: size }}
        />
      ) : (
        <span
          aria-hidden
          className="flex shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground"
          style={{ width: size, height: size, fontSize: size / 2.8 }}
        >
          {initials(name)}
        </span>
      )}

      {canEdit && (
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => fileInput.current?.click()}
            >
              {photoUrl ? "Change photo" : "Add a photo"}
            </Button>
            {photoUrl && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={pending}
                onClick={remove}
              >
                Remove
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            JPG, PNG or WebP. You can crop it next.
          </p>
          {error && !source && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            className="hidden"
            onChange={chooseFile}
          />
        </div>
      )}

      {source && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="crop-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-xl border bg-card p-4 shadow-lg sm:p-5">
            <h2 id="crop-title" className="text-base font-semibold">
              Crop your photo
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Drag to move it, and use the slider (or pinch) to zoom.
            </p>
            <div className="relative mt-4 h-64 w-full sm:h-72 overflow-hidden rounded-md bg-muted">
              <Cropper
                image={source}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
              />
            </div>
            <label className="mt-4 flex items-center gap-3 text-sm">
              <span className="text-muted-foreground">Zoom</span>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="flex-1 accent-primary"
                aria-label="Zoom"
              />
            </label>
            {error && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={() => {
                  setSource(null);
                  setError(undefined);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={pending || !area}
                onClick={save}
              >
                {pending ? "Saving…" : "Save photo"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ImagePlus, Loader2, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import type { UploadedImage } from "@workbuddy/shared";
import { Button } from "@/components/ui/button";
import {
  thumbnail,
  uploadImage,
  UploadError,
  type UploadKind,
} from "@/lib/upload";

// Shared logic: open the file picker, upload, report errors as toasts (never silent).
function useUploader(kind: UploadKind) {
  const t = useTranslations("worker.uploadErrors");
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(files: File[]): Promise<UploadedImage[]> {
    setBusy(true);
    const done: UploadedImage[] = [];
    try {
      for (const file of files) {
        try {
          done.push(await uploadImage(file, kind));
        } catch (err) {
          console.error("[upload]", err);
          toast.error(
            `${file.name}: ${t(err instanceof UploadError ? err.reason : "failed")}`,
          );
        }
      }
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = ""; // allow picking the same file again
    }
    return done;
  }

  return { inputRef, busy, upload, open: () => inputRef.current?.click() };
}

const ACCEPT = "image/jpeg,image/png,image/webp";

// One round profile photo with an Upload / Change button.
export function ProfilePhotoUpload({
  value,
  onChange,
  invalid,
}: {
  value: UploadedImage | null;
  onChange: (image: UploadedImage) => void;
  invalid?: boolean;
}) {
  const t = useTranslations("worker.form");
  const { inputRef, busy, upload, open } = useUploader("profile");

  return (
    <div className="flex items-center gap-4">
      <div
        className={`relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 bg-muted ${invalid ? "border-destructive" : "border-brand-coral/50"}`}
      >
        {value ? (
          <Image
            src={thumbnail(value.url, 200)}
            alt=""
            fill
            sizes="96px"
            className="object-cover"
          />
        ) : (
          <UserRound className="size-10 text-muted-foreground" />
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={async (e) => {
          const [image] = await upload(
            Array.from(e.target.files ?? []).slice(0, 1),
          );
          if (image) onChange(image);
        }}
      />
      <Button type="button" variant="outline" onClick={open} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />}
        {busy ? t("uploading") : value ? t("change") : t("upload")}
      </Button>
    </div>
  );
}

// A grid of work photos: add several at once (up to `max`), remove any.
export function PortfolioUpload({
  value,
  onChange,
  max,
}: {
  value: UploadedImage[];
  onChange: (images: UploadedImage[]) => void;
  max: number;
}) {
  const t = useTranslations("worker.form");
  const { inputRef, busy, upload, open } = useUploader("portfolio");
  const remaining = max - value.length;

  return (
    <div className="flex flex-col gap-3">
      {value.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {value.map((image) => (
            <li
              key={image.publicId}
              className="relative aspect-square overflow-hidden rounded-lg border"
            >
              <Image
                src={thumbnail(image.url)}
                alt=""
                fill
                sizes="160px"
                className="object-cover"
              />
              <button
                type="button"
                onClick={() =>
                  onChange(value.filter((i) => i.publicId !== image.publicId))
                }
                className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                aria-label={t("remove")}
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []).slice(0, remaining);
          const images = await upload(files);
          if (images.length) onChange([...value, ...images]);
        }}
      />
      {remaining > 0 && (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={open}
          disabled={busy}
        >
          {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />}
          {busy ? t("uploading") : t("uploadMore")}
        </Button>
      )}
    </div>
  );
}

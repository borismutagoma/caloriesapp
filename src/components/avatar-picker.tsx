"use client";

import { useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Upload } from "lucide-react";
import {
  PRESET_AVATARS,
  validateAvatarUpload,
} from "@/lib/media-catalog";

interface AvatarPickerProps {
  selectedAvatarUrl: string | null;
  onSelect: (avatarUrl: string) => void;
  compact?: boolean;
}

async function readAndCompressAvatar(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read image file."));
    };
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  if (typeof window === "undefined") return rawDataUrl;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image decode failed"));
      el.src = rawDataUrl;
    });

    const maxSize = 256;
    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return rawDataUrl;

    ctx.drawImage(img, 0, 0, width, height);
    const compressed = canvas.toDataURL("image/jpeg", 0.8);
    return compressed && compressed.length < rawDataUrl.length
      ? compressed
      : rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}

/**
 * Reusable Avatar Picker matching Figma 10:2960 ("Select your Avatar"):
 * 3D character carousel with glowing orange gradient active squircle +
 * dashed rounded-squircle local file upload dropzone (Max 5mb, jpg/png).
 */
export function AvatarPicker({
  selectedAvatarUrl,
  onSelect,
  compact = false,
}: AvatarPickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const selectedPresetIdx = PRESET_AVATARS.findIndex(
    (a) => a.src === selectedAvatarUrl
  );
  const [focusedIdx, setFocusedIdx] = useState<number>(
    selectedPresetIdx >= 0 ? selectedPresetIdx : 0
  );

  const activeIdx = selectedPresetIdx >= 0 ? selectedPresetIdx : focusedIdx;
  const total = PRESET_AVATARS.length;
  const prevIdx = (activeIdx - 1 + total) % total;
  const nextIdx = (activeIdx + 1) % total;

  const isCustomUploaded =
    Boolean(selectedAvatarUrl) &&
    selectedPresetIdx === -1 &&
    (selectedAvatarUrl?.startsWith("data:") ||
      selectedAvatarUrl?.startsWith("http"));

  const pickIndex = (idx: number) => {
    const wrapped = (idx + total) % total;
    setFocusedIdx(wrapped);
    setUploadError(null);
    onSelect(PRESET_AVATARS[wrapped].src);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateAvatarUpload(file);
    if (!validation.valid) {
      setUploadError(validation.error);
      e.target.value = "";
      return;
    }

    try {
      const dataUrl = await readAndCompressAvatar(file);
      setUploadError(null);
      onSelect(dataUrl);
    } catch {
      setUploadError("Could not read image file. Please try another photo.");
    } finally {
      e.target.value = "";
    }
  };

  const centerAvatar = PRESET_AVATARS[activeIdx];
  const leftAvatar = PRESET_AVATARS[prevIdx];
  const rightAvatar = PRESET_AVATARS[nextIdx];

  return (
    <div className={compact ? "space-y-4" : "space-y-6"}>
      {/* 3-Slot Carousel matching Figma 10:2960 */}
      <div className="flex items-center justify-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => pickIndex(prevIdx)}
          aria-label={`Select ${leftAvatar.name} avatar`}
          className="group relative flex size-22 shrink-0 items-center justify-center overflow-hidden rounded-[32px] bg-[#D9D9D9] opacity-80 transition-all hover:scale-105 hover:opacity-100 dark:bg-white/10"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={leftAvatar.src}
            alt={leftAvatar.name}
            className="size-full object-cover"
          />
        </button>

        {/* Center Highlighted Squircle with Pulse Orange Gradient */}
        <button
          type="button"
          onClick={() => pickIndex(activeIdx)}
          aria-label={`Select ${centerAvatar.name} avatar`}
          aria-pressed={selectedAvatarUrl === centerAvatar.src}
          className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-[40px] bg-gradient-to-b ${centerAvatar.gradient} shadow-[0_14px_32px_rgba(249,115,22,0.3)] transition-all ${
            compact ? "size-28" : "size-34"
          } ${
            selectedAvatarUrl === centerAvatar.src
              ? "ring-4 ring-[#F97316]/35"
              : ""
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={isCustomUploaded && selectedAvatarUrl ? selectedAvatarUrl : centerAvatar.src}
            alt={isCustomUploaded ? "Uploaded avatar" : centerAvatar.name}
            className="size-full object-cover"
          />
          {selectedAvatarUrl && (
            <span className="absolute right-2.5 bottom-2.5 flex size-7 items-center justify-center rounded-full bg-[#111214] text-white shadow-md">
              <Check className="size-4 stroke-[3]" />
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => pickIndex(nextIdx)}
          aria-label={`Select ${rightAvatar.name} avatar`}
          className="group relative flex size-22 shrink-0 items-center justify-center overflow-hidden rounded-[32px] bg-[#D9D9D9] opacity-80 transition-all hover:scale-105 hover:opacity-100 dark:bg-white/10"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={rightAvatar.src}
            alt={rightAvatar.name}
            className="size-full object-cover"
          />
        </button>
      </div>

      {/* Carousel Controls + All 6 Premade Avatar Chips */}
      <div className="space-y-3">
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => pickIndex(prevIdx)}
            aria-label="Previous avatar"
            className="flex size-8 items-center justify-center rounded-xl bg-[var(--app-surface)] text-[var(--app-ink)] hover:bg-[#F97316] hover:text-white"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="min-w-[110px] text-center text-xs font-bold text-[var(--app-ink)]">
            {isCustomUploaded ? "Custom Photo" : centerAvatar.name}
          </span>
          <button
            type="button"
            onClick={() => pickIndex(nextIdx)}
            aria-label="Next avatar"
            className="flex size-8 items-center justify-center rounded-xl bg-[var(--app-surface)] text-[var(--app-ink)] hover:bg-[#F97316] hover:text-white"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>

        {/* Thumbnail Quick-Select Strip for all 6 Premade Avatars */}
        <div className="flex items-center justify-center gap-2">
          {PRESET_AVATARS.map((avatar, idx) => {
            const isSelected = selectedAvatarUrl === avatar.src;
            return (
              <button
                key={avatar.id}
                type="button"
                onClick={() => pickIndex(idx)}
                aria-label={`Choose ${avatar.name}`}
                aria-pressed={isSelected}
                className={`relative size-11 overflow-hidden rounded-[16px] bg-gradient-to-b ${avatar.gradient} transition-all ${
                  isSelected
                    ? "scale-105 ring-2 ring-[#F97316] ring-offset-2 ring-offset-[var(--app-bg)]"
                    : "opacity-70 hover:opacity-100"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={avatar.src}
                  alt={avatar.name}
                  className="size-full object-cover"
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Dashed Local Upload Squircle matching Figma 10:2960 */}
      <div className="flex flex-col items-center text-center">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-label="Upload custom avatar"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={`flex flex-col items-center justify-center rounded-[34px] border-2 border-dashed border-[var(--app-ink)]/35 bg-[var(--app-surface)]/60 text-[var(--app-ink)] transition-all hover:border-[#F97316] hover:text-[#F97316] active:scale-95 ${
            compact ? "size-20" : "size-24"
          }`}
        >
          <Upload className="size-6" />
        </button>

        <p className="mt-2.5 text-sm font-semibold text-[var(--app-ink)]">
          or Upload from Local File
        </p>
        <p className="mt-0.5 text-xs font-medium text-[var(--app-ink-muted)]">
          Max 5mb, Format: jpg, png
        </p>

        {uploadError && (
          <p className="mt-2 rounded-xl bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-500">
            {uploadError}
          </p>
        )}
      </div>
    </div>
  );
}

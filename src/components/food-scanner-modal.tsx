"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Barcode,
  Camera,
  Check,
  FileText,
  Flame,
  HelpCircle,
  Image as ImageIcon,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  ScanLine,
  Trash2,
  X,
  Zap,
  ZapOff,
} from "lucide-react";
import type { SpatialFoodItem } from "@/app/api/analyze-food/route";
import type { MealIngredient } from "@/lib/types";

export type ScannerMode = "food" | "barcode" | "label" | "library";

export interface SpatialScanResult {
  dishName: string;
  aiNote: string;
  ingredients: MealIngredient[];
}

interface FoodScannerModalProps {
  open: boolean;
  initialMode?: ScannerMode;
  locale?: "en" | "fr";
  onClose: () => void;
  onComplete: (result: SpatialScanResult) => void;
}

interface DetectedPin extends SpatialFoodItem {
  id: string;
  baseGrams: number;
  baseKcal: number;
  baseProtein: number;
  baseCarbs: number;
  baseFat: number;
}

interface BarcodeDetectorLike {
  detect: (
    source: HTMLVideoElement | HTMLCanvasElement
  ) => Promise<Array<{ rawValue?: string }>>;
}

async function compressPhotoForScan(file: File): Promise<File> {
  if (file.size <= 600 * 1024 || typeof window === "undefined") return file;
  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Image decode failed"));
        el.src = objectUrl;
      });
      const maxEdge = 1280;
      const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.82)
      );
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), {
        type: "image/jpeg",
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}

/**
 * Computes non-overlapping left/right pill badge positions connected to each ingredient's
 * normalized [anchorX, anchorY] coordinate (Cal-AI-style spatial overlay).
 */
export function computeCalloutPositions(pins: DetectedPin[]) {
  const leftSlots = [16, 42, 68];
  const rightSlots = [24, 52, 76];
  let leftIdx = 0;
  let rightIdx = 0;

  return pins.map((pin) => {
    const side: "left" | "right" = pin.anchorX <= 50 ? "left" : "right";
    const pillY =
      side === "left"
        ? leftSlots[leftIdx++ % leftSlots.length]
        : rightSlots[rightIdx++ % rightSlots.length];
    const pillX = side === "left" ? 18 : 82;
    return { pin, side, pillX, pillY };
  });
}

/**
 * Full-screen Cal-AI-style Spatial Food, Label & Barcode Scanner.
 * Features live rear camera viewfinder, 4-mode bottom switcher (Scan Food / Barcode / Food Label / Library),
 * and interactive 3D-feel spatial callout pins connected to each detected ingredient on the plate.
 */
export function FoodScannerModal({
  open,
  initialMode = "food",
  locale = "en",
  onClose,
  onComplete,
}: FoodScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<ScannerMode>(initialMode);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraFallback, setCameraFallback] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dishName, setDishName] = useState("");
  const [aiNote, setAiNote] = useState("");
  const [pins, setPins] = useState<DetectedPin[]>([]);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);

  const [manualBarcode, setManualBarcode] = useState("");
  const [barcodeLoading, setBarcodeLoading] = useState(false);

  const isFr = locale === "fr";

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  const resetCapture = useCallback(() => {
    if (capturedUrl) {
      URL.revokeObjectURL(capturedUrl);
    }
    setCapturedUrl(null);
    setPins([]);
    setDishName("");
    setAiNote("");
    setSelectedPinId(null);
    setError(null);
  }, [capturedUrl]);

  // Start rear camera whenever scanner is open and no frozen capture is shown
  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    setMode(initialMode);
  }, [open, initialMode, stopCamera]);

  useEffect(() => {
    if (!open || capturedUrl) {
      stopCamera();
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraFallback(true);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 1600 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setCameraFallback(false);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraReady(true);
      } catch {
        if (!cancelled) {
          setCameraFallback(true);
        }
      }
    };

    void startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, capturedUrl, stopCamera]);

  const lookupBarcode = useCallback(
    async (code: string) => {
      const cleaned = code.trim().replace(/\s+/g, "");
      if (!cleaned || barcodeLoading) return;
      setBarcodeLoading(true);
      setError(null);

      try {
        const res = await fetch(
          `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleaned)}.json`
        );
        const data = (await res.json()) as {
          status?: number;
          product?: {
            product_name?: string;
            brands?: string;
            serving_quantity?: number | string;
            nutriments?: Record<string, number | undefined>;
          };
        };

        if (!res.ok || data.status !== 1 || !data.product) {
          throw new Error(
            isFr
              ? "Code-barres introuvable. Essayez « Étiquette » ou la photo."
              : "Barcode not found in Open Food Facts. Try Food Label scan instead."
          );
        }

        const p = data.product;
        const n = p.nutriments ?? {};
        const kcal100 =
          Number(n["energy-kcal_100g"] ?? n["energy-kcal"] ?? 0) || 0;
        const prot100 = Number(n.proteins_100g ?? n.proteins ?? 0) || 0;
        const carbs100 =
          Number(n.carbohydrates_100g ?? n.carbohydrates ?? 0) || 0;
        const fat100 = Number(n.fat_100g ?? n.fat ?? 0) || 0;
        const servingG = Math.max(
          10,
          Math.round(Number(p.serving_quantity) || 100)
        );
        const factor = servingG / 100;

        const name = p.brands
          ? `${p.product_name || "Product"} (${p.brands.split(",")[0].trim()})`
          : p.product_name || `Product ${cleaned}`;

        onComplete({
          dishName: name,
          aiNote: isFr
            ? `Code-barres ${cleaned} vérifié (Open Food Facts).`
            : `Barcode ${cleaned} verified via Open Food Facts.`,
          ingredients: [
            {
              id: `bc-${Date.now()}`,
              name,
              amountLabel: `${servingG}g`,
              grams: servingG,
              calories: Math.round(kcal100 * factor),
              protein: Math.round(prot100 * factor),
              carbs: Math.round(carbs100 * factor),
              fat: Math.round(fat100 * factor),
            },
          ],
        });
        resetCapture();
        onClose();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not read barcode nutrition."
        );
      } finally {
        setBarcodeLoading(false);
      }
    },
    [barcodeLoading, isFr, onClose, onComplete, resetCapture]
  );

  // Live BarcodeDetector polling when in Barcode mode on supported mobile browsers (Samsung S24 Chrome)
  useEffect(() => {
    if (!open || mode !== "barcode" || !cameraReady || capturedUrl) return;
    const DetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: {
          formats: string[];
        }) => BarcodeDetectorLike;
      }
    ).BarcodeDetector;
    if (!DetectorCtor) return;

    const detector = new DetectorCtor({
      formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"],
    });

    const interval = window.setInterval(async () => {
      if (!videoRef.current || barcodeLoading) return;
      try {
        const codes = await detector.detect(videoRef.current);
        const found = codes.find((c) => c.rawValue)?.rawValue;
        if (found) {
          window.clearInterval(interval);
          void lookupBarcode(found);
        }
      } catch {
        // ignore frame errors
      }
    }, 650);

    return () => window.clearInterval(interval);
  }, [open, mode, cameraReady, capturedUrl, barcodeLoading, lookupBarcode]);

  const analyzeImageFile = async (
    file: File,
    scanMode: "food" | "label"
  ) => {
    setError(null);
    setIsAnalyzing(true);
    const previewUrl = URL.createObjectURL(file);
    setCapturedUrl(previewUrl);

    try {
      const uploadFile = await compressPhotoForScan(file);
      const formData = new FormData();
      formData.append("image", uploadFile);
      formData.append("mode", scanMode);
      formData.append("locale", locale);

      const res = await fetch("/api/analyze-food", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json().catch(() => ({}))) as {
        name?: string;
        ai_note?: string;
        items?: SpatialFoodItem[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(
          data.error ||
            (isFr
              ? "Impossible d'analyser cette photo."
              : "Failed to analyze food photo.")
        );
      }

      const nextPins: DetectedPin[] = (data.items ?? []).map((item, idx) => ({
        ...item,
        id: `pin-${Date.now()}-${idx}`,
        baseGrams: Math.max(1, item.grams),
        baseKcal: item.kcal,
        baseProtein: item.protein,
        baseCarbs: item.carbs,
        baseFat: item.fat,
      }));

      setDishName(data.name || "Scanned Meal");
      setAiNote(data.ai_note || "");
      setPins(nextPins);
      setSelectedPinId(nextPins[0]?.id ?? null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not analyze image."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleShutterCapture = async () => {
    if (isAnalyzing) return;
    const video = videoRef.current;
    if (cameraReady && video && video.videoWidth > 0) {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.86)
        );
        if (blob) {
          const file = new File([blob], "capture.jpg", { type: "image/jpeg" });
          await analyzeImageFile(file, mode === "label" ? "label" : "food");
          return;
        }
      }
    }
    // Graceful fallback to native camera / gallery picker
    fileInputRef.current?.click();
  };

  const handleToggleFlash = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      const next = !flashOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setFlashOn(next);
    } catch {
      // Torch unsupported on this camera
    }
  };

  const adjustPinGrams = (pinId: string, delta: number) => {
    setPins((prev) =>
      prev.map((pin) => {
        if (pin.id !== pinId) return pin;
        const nextGrams = Math.max(10, pin.grams + delta);
        const ratio = nextGrams / pin.baseGrams;
        return {
          ...pin,
          grams: nextGrams,
          kcal: Math.round(pin.baseKcal * ratio),
          protein: Math.round(pin.baseProtein * ratio),
          carbs: Math.round(pin.baseCarbs * ratio),
          fat: Math.round(pin.baseFat * ratio),
        };
      })
    );
  };

  const removePin = (pinId: string) => {
    setPins((prev) => prev.filter((p) => p.id !== pinId));
    if (selectedPinId === pinId) setSelectedPinId(null);
  };

  const callouts = useMemo(() => computeCalloutPositions(pins), [pins]);
  const selectedPin = pins.find((p) => p.id === selectedPinId) ?? null;

  const totals = useMemo(
    () =>
      pins.reduce(
        (acc, p) => ({
          kcal: acc.kcal + p.kcal,
          protein: acc.protein + p.protein,
          carbs: acc.carbs + p.carbs,
          fat: acc.fat + p.fat,
        }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0 }
      ),
    [pins]
  );

  const handleConfirmPlate = () => {
    if (pins.length === 0) return;
    onComplete({
      dishName: dishName || pins[0].name,
      aiNote,
      ingredients: pins.map((p) => ({
        id: p.id,
        name: p.name,
        amountLabel: `${p.grams}g`,
        grams: p.grams,
        calories: p.kcal,
        protein: p.protein,
        carbs: p.carbs,
        fat: p.fat,
      })),
    });
    resetCapture();
    onClose();
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Spatial AI Food Scanner"
      className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col overflow-hidden bg-[#0B0C0E] text-white"
    >
      {/* Hidden file picker for Gallery / Desktop fallback */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        aria-label="Upload food photo"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void analyzeImageFile(file, mode === "label" ? "label" : "food");
          }
          e.target.value = "";
        }}
        className="hidden"
      />

      {/* Top Overlay Header (matches Cal AI reference) */}
      <div className="relative z-30 flex items-center justify-between px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-3">
        <button
          type="button"
          onClick={() => {
            resetCapture();
            onClose();
          }}
          aria-label="Close scanner"
          className="flex size-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
        >
          <X className="size-5" />
        </button>

        <div className="inline-flex items-center gap-2 text-base font-bold tracking-tight text-white">
          <span className="flex size-6 items-center justify-center rounded-lg bg-[#F97316] text-white">
            <Flame className="size-3.5" />
          </span>
          <span>CaloriePulse AI</span>
        </div>

        <button
          type="button"
          onClick={() => setShowHelp((v) => !v)}
          aria-label="Scanner help"
          className="flex size-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
        >
          <HelpCircle className="size-5" />
        </button>
      </div>

      {showHelp && (
        <div className="relative z-30 mx-5 mb-2 rounded-2xl border border-white/15 bg-[#18191D]/95 px-4 py-3 text-xs leading-relaxed text-white/85 backdrop-blur-md">
          {isFr
            ? "Cadrez votre assiette ou étiquette nutritionnelle et appuyez sur le déclencheur. Touchez ensuite chaque bulle d'ingrédient pour ajuster les grammes."
            : "Frame your plate or nutrition label and tap the shutter. Tap any floating ingredient pill afterward to adjust portion grams before logging."}
        </div>
      )}

      {/* Main Viewfinder / 3D Spatial Pin Stage */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-3">
        {!capturedUrl ? (
          <>
            {!cameraFallback ? (
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full rounded-[28px] object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-4 rounded-[28px] border border-white/10 bg-gradient-to-b from-[#17191E] to-[#0E0F12] px-6 text-center">
                <span className="flex size-16 items-center justify-center rounded-[22px] bg-[#F97316]/20 text-[#F97316]">
                  <Camera className="size-8" />
                </span>
                <div>
                  <p className="text-base font-bold text-white">
                    {isFr ? "Scanner un repas ou une étiquette" : "Scan Food or Nutrition Label"}
                  </p>
                  <p className="mt-1 text-xs text-white/65">
                    {isFr
                      ? "Choisissez une photo ou prenez un cliché pour détecter chaque ingrédient en 3D."
                      : "Capture or pick a photo to map every ingredient with spatial macro callouts."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-11 items-center gap-2 rounded-[16px] bg-[#F97316] px-5 text-sm font-bold text-white hover:bg-[#EA580C]"
                >
                  <ImageIcon className="size-4" />
                  {isFr ? "Choisir une photo" : "Pick or Take Photo"}
                </button>
              </div>
            )}

            {/* Reticle corners for Scan Food / Label / Barcode */}
            {!cameraFallback && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-10 flex items-center justify-center"
              >
                <div className="relative h-64 w-64">
                  <span className="absolute top-0 left-0 h-8 w-8 rounded-tl-2xl border-t-[3px] border-l-[3px] border-white/85" />
                  <span className="absolute top-0 right-0 h-8 w-8 rounded-tr-2xl border-t-[3px] border-r-[3px] border-white/85" />
                  <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-2xl border-b-[3px] border-l-[3px] border-white/85" />
                  <span className="absolute right-0 bottom-0 h-8 w-8 rounded-br-2xl border-r-[3px] border-b-[3px] border-white/85" />
                  {mode === "barcode" && (
                    <span className="absolute inset-x-3 top-1/2 h-0.5 animate-pulse bg-[#F97316] shadow-[0_0_12px_#F97316]" />
                  )}
                </div>
              </div>
            )}

            {/* Manual Barcode Input Overlay when Barcode Mode is active */}
            {mode === "barcode" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void lookupBarcode(manualBarcode);
                }}
                className="absolute inset-x-6 bottom-4 z-20 flex items-center gap-2 rounded-2xl border border-white/15 bg-[#111214]/90 p-2 backdrop-blur-md"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Enter barcode number"
                  placeholder={isFr ? "Code EAN (ex. 3017620422003)" : "Type barcode (e.g. 3017620422003)"}
                  value={manualBarcode}
                  onChange={(e) => setManualBarcode(e.target.value)}
                  className="h-9 min-w-0 flex-1 bg-transparent px-2 text-xs font-semibold text-white placeholder:text-white/50 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={barcodeLoading || !manualBarcode.trim()}
                  className="h-9 rounded-xl bg-[#F97316] px-3.5 text-xs font-bold text-white disabled:opacity-40"
                >
                  {barcodeLoading ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : isFr ? (
                    "Chercher"
                  ) : (
                    "Lookup"
                  )}
                </button>
              </form>
            )}
          </>
        ) : (
          /* Captured Photo + Cal-AI 3D Spatial Ingredient Callout Overlay */
          <div
            style={{ perspective: "900px" }}
            className="relative h-full w-full overflow-hidden rounded-[28px] bg-[#111214]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={capturedUrl}
              alt={dishName || "Scanned plate"}
              className="h-full w-full object-cover transition-transform duration-500"
              style={{
                transform: pins.length > 0 ? "rotateX(2deg) scale(1.02)" : "none",
              }}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/65" />

            {/* Scanning Pulse Overlay */}
            {isAnalyzing && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/50 backdrop-blur-[2px]">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-[#F97316] text-white shadow-[0_0_28px_rgba(249,115,22,0.7)]">
                  <Loader2 className="size-7 animate-spin" />
                </span>
                <p className="text-sm font-bold text-white">
                  {isFr
                    ? "Analyse spatiale 3D en cours..."
                    : "Mapping ingredients & macros..."}
                </p>
              </div>
            )}

            {/* SVG Leader Lines + Anchor Dots (exact Cal-AI look!) */}
            {!isAnalyzing && callouts.length > 0 && (
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 h-full w-full"
              >
                {callouts.map(({ pin, pillX, pillY }) => (
                  <g key={`line-${pin.id}`}>
                    <line
                      x1={pillX}
                      y1={pillY}
                      x2={pin.anchorX}
                      y2={pin.anchorY}
                      stroke="rgba(255,255,255,0.92)"
                      strokeWidth="0.6"
                      strokeLinecap="round"
                    />
                    <circle
                      cx={pin.anchorX}
                      cy={pin.anchorY}
                      r="1.7"
                      fill="#FFFFFF"
                    />
                    <circle
                      cx={pin.anchorX}
                      cy={pin.anchorY}
                      r="3.2"
                      fill="rgba(255,255,255,0.28)"
                    />
                  </g>
                ))}
              </svg>
            )}

            {/* Floating Crisp White Ingredient Pills */}
            {!isAnalyzing &&
              callouts.map(({ pin, side, pillY }) => {
                const isSelected = selectedPinId === pin.id;
                return (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => setSelectedPinId(pin.id)}
                    style={{
                      top: `${pillY}%`,
                      left: side === "left" ? "10px" : undefined,
                      right: side === "right" ? "10px" : undefined,
                      transform: "translateY(-50%)",
                    }}
                    className={`animate-food-card absolute z-20 max-w-[44%] rounded-full px-3.5 py-2 text-left text-xs font-bold shadow-[0_10px_28px_rgba(0,0,0,0.4)] transition-all active:scale-95 ${
                      isSelected
                        ? "bg-[#F97316] text-white ring-2 ring-white"
                        : "bg-white text-[#111214] hover:bg-white/95"
                    }`}
                  >
                    <span className="block truncate">{pin.name}</span>
                    <span
                      className={`block text-[10px] font-semibold tabular-nums ${
                        isSelected ? "text-white/90" : "text-[#676C75]"
                      }`}
                    >
                      {pin.grams}g · {pin.kcal} kcal
                    </span>
                  </button>
                );
              })}
          </div>
        )}
      </div>

      {error && (
        <div className="mx-5 mt-2 rounded-2xl border border-red-500/35 bg-red-500/15 px-3.5 py-2 text-xs font-semibold text-red-300">
          {error}
        </div>
      )}

      {/* Bottom Controls: Either Shutter + 4 Mode Pills OR Spatial Results Adjuster */}
      <div className="relative z-30 px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {!capturedUrl ? (
          <div className="space-y-4">
            {/* 4-Mode Pill Strip matching uploaded Cal-AI screenshot */}
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  {
                    id: "food",
                    label: isFr ? "Repas" : "Scan Food",
                    icon: ScanLine,
                  },
                  {
                    id: "barcode",
                    label: isFr ? "Code-barres" : "Barcode",
                    icon: Barcode,
                  },
                  {
                    id: "label",
                    label: isFr ? "Étiquette" : "Food Label",
                    icon: FileText,
                  },
                  {
                    id: "library",
                    label: isFr ? "Galerie" : "Library",
                    icon: ImageIcon,
                  },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = mode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setError(null);
                      if (id === "library") {
                        fileInputRef.current?.click();
                      } else {
                        setMode(id);
                      }
                    }}
                    className={`flex flex-col items-center justify-center gap-1 rounded-[16px] py-2.5 text-[11px] font-bold transition-all ${
                      active
                        ? "bg-white text-[#111214] shadow-md"
                        : "bg-white/12 text-white/85 backdrop-blur-md hover:bg-white/20"
                    }`}
                  >
                    <Icon className="size-4" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Flash + Circular White Shutter Row */}
            <div className="flex items-center justify-center gap-10">
              <button
                type="button"
                onClick={() => void handleToggleFlash()}
                aria-label="Toggle flash"
                className="flex size-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
              >
                {flashOn ? (
                  <Zap className="size-5 text-[#F97316]" />
                ) : (
                  <ZapOff className="size-5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleShutterCapture()}
                aria-label="Capture food photo"
                className="flex size-18 items-center justify-center rounded-full border-4 border-white/35 bg-white shadow-[0_0_24px_rgba(255,255,255,0.35)] transition-transform active:scale-90"
              >
                <span className="size-14 rounded-full bg-white" />
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Open photo library"
                className="flex size-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
              >
                <ImageIcon className="size-5" />
              </button>
            </div>
          </div>
        ) : (
          /* Result Review Bar + Selected Pin Portion Controls */
          <div className="space-y-3">
            {selectedPin && !isAnalyzing && (
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur-md">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">
                    {selectedPin.name}
                  </p>
                  <p className="text-[11px] text-white/70 tabular-nums">
                    {selectedPin.grams}g · {selectedPin.kcal} kcal ·{" "}
                    {selectedPin.protein}g P
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustPinGrams(selectedPin.id, -25)}
                    aria-label={`Decrease ${selectedPin.name} grams`}
                    className="flex size-8 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-[#F97316]"
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustPinGrams(selectedPin.id, 25)}
                    aria-label={`Increase ${selectedPin.name} grams`}
                    className="flex size-8 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-[#F97316]"
                  >
                    <Plus className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removePin(selectedPin.id)}
                    aria-label={`Remove ${selectedPin.name}`}
                    className="flex size-8 items-center justify-center rounded-xl bg-red-500/20 text-red-300 hover:bg-red-500 hover:text-white"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
              <span className="truncate text-white">{dishName || "..."}</span>
              <span className="shrink-0 text-[#F97316]">
                {totals.kcal} kcal · {totals.protein}g P · {totals.carbs}g C ·{" "}
                {totals.fat}g F
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={resetCapture}
                className="flex h-12 items-center justify-center gap-1.5 rounded-[16px] bg-white/15 px-4 text-xs font-bold text-white hover:bg-white/25"
              >
                <RotateCcw className="size-4" />
                {isFr ? "Reprendre" : "Retake"}
              </button>
              <button
                type="button"
                disabled={isAnalyzing || pins.length === 0}
                onClick={handleConfirmPlate}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-[16px] bg-[#F97316] text-sm font-bold text-white hover:bg-[#EA580C] disabled:opacity-40"
              >
                <Check className="size-4 stroke-[2.5]" />
                {isFr ? "Ajouter au repas" : "Add to Meal Plate"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

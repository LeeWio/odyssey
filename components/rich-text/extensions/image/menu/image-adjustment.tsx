import { Button, Label, Modal, Slider } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

export function ImageAdjustment({ src, finish }: { src: string; finish: (file?: File) => void }) {
  const t = useTranslations("EditorDraft.imageMenu");
  const canvas = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<HTMLImageElement>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [square, setSquare] = useState(false);
  const [angle, setAngle] = useState(0);
  const [quality, setQuality] = useState(85);
  useEffect(() => {
    const source = new Image();
    source.crossOrigin = "anonymous";
    source.onload = () => {
      if (source.naturalWidth && source.naturalHeight) setImage(source);
      else setFailed(true);
    };
    source.onerror = () => setFailed(true);
    source.src = src;
    return () => {
      source.onload = null;
      source.onerror = null;
    };
  }, [src]);
  useEffect(() => {
    const el = canvas.current;
    if (!image || !el) return;
    const w = image.naturalWidth,
      h = image.naturalHeight;
    const width = square ? Math.min(w, h) : w,
      height = square ? Math.min(w, h) : h;
    const scale = Math.min(1, 2560 / Math.max(width, height));
    const x = Math.max(1, Math.round(width * scale)),
      y = Math.max(1, Math.round(height * scale));
    el.width = angle % 2 ? y : x;
    el.height = angle % 2 ? x : y;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    ctx.translate(el.width / 2, el.height / 2);
    ctx.rotate((angle * Math.PI) / 2);
    ctx.drawImage(image, (w - width) / 2, (h - height) / 2, width, height, -x / 2, -y / 2, x, y);
  }, [angle, square, image]);
  function save() {
    const el = canvas.current;
    if (!el || !image || busy || !el.getContext("2d")) return;
    setBusy(true);
    try {
      el.toBlob(
        (blob) => {
          if (!el.isConnected) return;
          if (blob?.type === "image/webp")
            finish(new File([blob], "edited.webp", { type: blob.type }));
          else {
            setBusy(false);
            setFailed(true);
          }
        },
        "image/webp",
        quality / 100
      );
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }
  return (
    <Modal.Backdrop
      isOpen
      isDismissable={!busy}
      onOpenChange={(open) => {
        if (!open && !busy) finish();
      }}
    >
      <Modal.Container size="lg">
        <Modal.Dialog aria-label={t("adjust")}>
          <Modal.CloseTrigger isDisabled={busy} />
          <Modal.Header>
            <Modal.Heading>{t("adjust")}</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="gap-4">
            {failed ? (
              <p role="alert">{t("unavailable")}</p>
            ) : (
              <>
                <canvas
                  aria-label={t("preview")}
                  ref={canvas}
                  className="mx-auto max-h-[42dvh] max-w-full object-contain"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    isDisabled={busy}
                    onPress={() => setAngle((a) => (a + 1) % 4)}
                  >
                    {t("rotate")}
                  </Button>
                  <Button
                    variant="secondary"
                    isDisabled={busy}
                    onPress={() => setSquare((value) => !value)}
                  >
                    {t(square ? "originalRatio" : "square")}
                  </Button>
                </div>
                <Slider
                  minValue={30}
                  maxValue={100}
                  step={5}
                  value={quality}
                  isDisabled={busy}
                  onChange={(v) => setQuality(Array.isArray(v) ? v[0] : v)}
                >
                  <Label>{t("quality")}</Label>
                  <Slider.Output />
                  {/* Use the slider's accessible value for keyboard editing. */}
                  <Slider.Track>
                    <Slider.Fill />
                    <Slider.Thumb />
                  </Slider.Track>
                </Slider>
                <p className="text-muted text-sm">{t("convert")}</p>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button isDisabled={!image || failed || busy} onPress={save}>
              {t("saveCopy")}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

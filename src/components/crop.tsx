"use client";
import { useEffect, useState } from "react";
import Cropper from "react-easy-crop";
import Image from "next/image";
import { Camera } from "lucide-react";
import { photo } from "@/lib/schema";
import { compress, type Area } from "@/lib/photos";
import { Modal } from "./modal";

export function Crop({
  src,
  onChange,
}: {
  src?: string;
  onChange: (file: File) => void;
}) {
  const [chosen, setChosen] = useState<{ url: string; file: File }>();
  const [preview, setPreview] = useState<string>();
  const [zoom, setZoom] = useState(1);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [area, setArea] = useState<Area>();
  const [error, setError] = useState("");
  useEffect(
    () => () => {
      if (chosen) URL.revokeObjectURL(chosen.url);
    },
    [chosen],
  );
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const url = preview || src;
  return (
    <div className="text-center">
      <label className="mx-auto flex w-fit cursor-pointer flex-col items-center gap-2 text-purple-300">
        <span className="relative grid size-24 place-items-center overflow-hidden rounded-full border-2 border-dashed border-violet-400 bg-violet-500/10">
          {url ? (
            <Image alt="Profile preview" src={url} fill unoptimized />
          ) : (
            <Camera />
          )}
        </span>
        {url ? "Change photo" : "Add profile photo"}
        <input
          className="sr-only"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const result = photo.safeParse(file);
            if (!result.success) {
              setError(result.error.issues[0].message);
              return;
            }
            setError("");
            setZoom(1);
            setCrop({ x: 0, y: 0 });
            setArea(undefined);
            setChosen({ file, url: URL.createObjectURL(file) });
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {chosen && (
        <Modal label="Crop photo" onClose={() => setChosen(undefined)}>
          <div className="relative aspect-square">
            <Cropper
              image={chosen.url}
              crop={crop}
              zoom={zoom}
              aspect={1}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={(_, pixels) => setArea(pixels)}
              mediaProps={{
                onError: () => {
                  setError("Could not open photo.");
                  setChosen(undefined);
                },
              }}
            />
          </div>
          <input
            aria-label="Photo zoom"
            className="h-12 w-full accent-violet-500"
            type="range"
            min="1"
            max="3"
            step="0.01"
            value={zoom}
            onChange={(e) => setZoom(+e.target.value)}
          />
          <button
            type="button"
            className="primary"
            disabled={!area}
            onClick={async () => {
              try {
                const image = await compress(chosen.file, area);
                onChange(image);
                setPreview(URL.createObjectURL(image));
              } catch {
                setError("Choose another photo.");
              }
              setChosen(undefined);
            }}
          >
            Use photo
          </button>
          <button type="button" onClick={() => setChosen(undefined)}>
            Cancel
          </button>
        </Modal>
      )}
    </div>
  );
}

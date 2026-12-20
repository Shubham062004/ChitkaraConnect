"use client";
import { useEffect, useRef } from "react";
export function Modal({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(92vw,400px)] rounded-3xl bg-[#1a1629] p-5 text-center text-white backdrop:bg-black/75 backdrop:backdrop-blur-sm"
    >
      {children}
    </dialog>
  );
}

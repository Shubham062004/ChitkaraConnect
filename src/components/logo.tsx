import Image from "next/image";

export function Logo({ variant = "full" }: { variant?: "full" | "icon" }) {
  return (
    <span className="logo">
      <Image
        src="/icons/logo-icon.png"
        alt={variant === "icon" ? "ChitConnect" : ""}
        width={36}
        height={36}
        preload
      />
      {variant === "full" && (
        <span>
          Chit<span className="gradient">Connect</span>
        </span>
      )}
    </span>
  );
}

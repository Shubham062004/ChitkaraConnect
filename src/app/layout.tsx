import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const poppins = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource/poppins/files/poppins-latin-400-normal.woff2",
      weight: "400",
    },
    {
      path: "../../node_modules/@fontsource/poppins/files/poppins-latin-600-normal.woff2",
      weight: "600",
    },
    {
      path: "../../node_modules/@fontsource/poppins/files/poppins-latin-700-normal.woff2",
      weight: "700",
    },
  ],
  display: "swap",
});

const title = "ChitConnect";
const description = "Your Campus. Your People. Your Circle.";
export const metadata: Metadata = {
  title,
  description,
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  ),
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      "/favicon.ico",
      ...[192, 512].map((size) => ({
        url: "/icons/icon-" + size + ".png",
        sizes: size + "x" + size,
        type: "image/png",
      })),
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  openGraph: {
    title,
    description,
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: title }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0D0B18",
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className={poppins.className}>{children}</body>
    </html>
  );
}

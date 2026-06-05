import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Direct JSON ↔ Raw Protobuf Editor",
  description: "A schemaless raw Protobuf wire-format editor for JSON workflows.",
};
  
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

"use client";
import SystemScreen from "@/components/ui/SystemScreen";
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <SystemScreen kind="error" reset={reset}/>;
}

import { Suspense } from "react";
import { EventsView } from "@/components/events/EventsView";

function EventsFallback() {
  return (
    <div className="space-y-5" aria-hidden>
      <div className="h-8 w-44 animate-pulse rounded-lg bg-subtle" />
      <div className="h-4 w-[420px] max-w-full animate-pulse rounded bg-subtle" />
      <div className="flex gap-2">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="h-8 w-24 animate-pulse rounded-full bg-subtle" />
        ))}
      </div>
      <div className="card h-[126px] animate-pulse" />
      <div className="space-y-3.5">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="card h-[160px] animate-pulse" />
        ))}
      </div>
    </div>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={<EventsFallback />}>
      <EventsView />
    </Suspense>
  );
}

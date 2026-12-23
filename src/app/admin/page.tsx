import { Suspense } from "react";
import { AdminView } from "@/components/admin/AdminView";

function AdminFallback() {
  return (
    <div className="space-y-5" aria-hidden>
      <div className="h-4 w-40 animate-pulse rounded bg-subtle" />
      <div className="h-9 w-64 animate-pulse rounded-lg bg-subtle" />
      <div className="h-5 w-[520px] max-w-full animate-pulse rounded bg-subtle" />
      <div className="flex gap-2 border-b border-line pb-2">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="h-9 w-28 animate-pulse rounded-lg bg-subtle" />
        ))}
      </div>
      <div className="card h-[320px] animate-pulse" />
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminFallback />}>
      <AdminView />
    </Suspense>
  );
}

"use client";

import { useParams } from "next/navigation";
import { useDemo } from "@/components/providers/DemoProvider";
import { EventForm } from "@/components/events/EventForm";

export default function EditEventPage() {
  const { state } = useDemo();
  const params = useParams();
  const rawId = params?.id;
  const eventId = Array.isArray(rawId) ? rawId[0] : rawId;
  if (!state) return null;
  const event = state.events.find((candidate) => candidate.id === eventId);
  return <EventForm mode="edit" event={event} />;
}

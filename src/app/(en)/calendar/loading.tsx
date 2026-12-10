import { CalendarSkeleton } from "@/components/CalendarContent";

export default function Loading() {
  return (
    <div className="page-container max-w-5xl pb-16 pt-10 sm:pt-14">
      <div className="mb-10 sm:mb-12" aria-hidden="true">
        <div className="skeleton mb-6 size-14 rounded-2xl" />
        <div className="skeleton h-12 w-80 max-w-full rounded-xl sm:h-14 sm:w-[28rem]" />
        <div className="skeleton mt-5 h-4 w-full max-w-2xl rounded-full" />
        <div className="skeleton mt-2.5 h-4 w-2/3 max-w-lg rounded-full" />
      </div>

      <CalendarSkeleton />
    </div>
  );
}

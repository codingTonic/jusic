import type { Rating } from "@/types/stock";

const ratingClass: Record<Rating, string> = {
  "우량 후보": "border-teal-200 bg-teal-50 text-teal-800",
  "관찰 후보": "border-blue-200 bg-blue-50 text-blue-800",
  "고위험": "border-red-200 bg-red-50 text-red-800",
  "매력 낮음": "border-slate-200 bg-slate-100 text-slate-700",
  "중립": "border-amber-200 bg-amber-50 text-amber-800"
};

export function RatingBadge({ rating }: { rating: Rating }) {
  return (
    <span className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-bold ${ratingClass[rating]}`}>
      {rating}
    </span>
  );
}

import { notFound } from "next/navigation";
import { ReviewDecisionsFixture } from "./fixture";

export default function ReviewDecisionsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ReviewDecisionsFixture />;
}

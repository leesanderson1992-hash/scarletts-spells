import { notFound } from "next/navigation";
import { ActivityPicker } from "./picker";

export default function ActivityPickerPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ActivityPicker />;
}

"use client";
import { DailyPhotos } from "@/components/DailyPhotos";
import { QuestionOfDay } from "@/components/QuestionOfDay";
import { questionIndexFor, todayISO } from "@/lib/dates";

export function TodayScreen() {
  const day = todayISO();
  return (
    <div className="space-y-4">
      <DailyPhotos day={day} />
      <QuestionOfDay day={day} questionIndex={questionIndexFor(day)} />
    </div>
  );
}

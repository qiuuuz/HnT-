export interface DurationBreakdown {
  years: number;
  months: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalDays: number;
  nextMensiversaryDate: Date;
  daysUntilNextMensiversary: number;
  nextMensiversaryCount: number;
  isAnniversaryToday: boolean;
  isMensiversaryToday: boolean;
}

export function calculateRelationshipDuration(
  startDateIso: string,
  nowDate = new Date()
): DurationBreakdown {
  const start = new Date(startDateIso);
  const now = nowDate.getTime() < start.getTime() ? start : nowDate;

  const totalMs = Math.max(0, now.getTime() - start.getTime());
  const totalDays = Math.floor(totalMs / (1000 * 60 * 60 * 24));

  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  let days = now.getDate() - start.getDate();
  let hours = now.getHours() - start.getHours();
  let minutes = now.getMinutes() - start.getMinutes();
  let seconds = now.getSeconds() - start.getSeconds();

  if (seconds < 0) {
    seconds += 60;
    minutes -= 1;
  }
  if (minutes < 0) {
    minutes += 60;
    hours -= 1;
  }
  if (hours < 0) {
    hours += 24;
    days -= 1;
  }
  if (days < 0) {
    const prevMonthLastDay = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    days += prevMonthLastDay;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }

  const totalMonthsElapsed = years * 12 + months;
  const isMensiversaryToday = now.getDate() === start.getDate() && totalDays > 0;
  const isAnniversaryToday =
    isMensiversaryToday && now.getMonth() === start.getMonth();

  const nextMensiversaryCount = totalMonthsElapsed + 1;
  const targetYear = start.getFullYear() + Math.floor((start.getMonth() + nextMensiversaryCount) / 12);
  const targetMonth = (start.getMonth() + nextMensiversaryCount) % 12;
  const maxDayInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const targetDay = Math.min(start.getDate(), maxDayInTargetMonth);
  const nextMensiversaryDate = new Date(targetYear, targetMonth, targetDay);

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.max(
    0,
    Math.ceil(
      (nextMensiversaryDate.getTime() - startOfToday.getTime()) /
        (1000 * 60 * 60 * 24)
    )
  );

  return {
    years,
    months,
    days,
    hours,
    minutes,
    seconds,
    totalDays,
    nextMensiversaryDate,
    daysUntilNextMensiversary: diffDays,
    nextMensiversaryCount,
    isAnniversaryToday,
    isMensiversaryToday,
  };
}

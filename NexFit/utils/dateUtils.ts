import { useEffect, useRef, useState } from "react";
import { AppState, AppStateStatus } from "react-native";

/**
 * Returns the current date in YYYY-MM-DD format based on the device's local timezone.
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns the Monday YYYY-MM-DD key for the week containing dateInput.
 */
export function getWeekKey(dateInput?: Date | string): string {
  let d: Date;
  if (!dateInput) {
    d = new Date();
  } else if (typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    const [y, m, day] = dateInput.split("-").map(Number);
    d = new Date(y, m - 1, day);
  } else {
    d = dateInput instanceof Date ? new Date(dateInput) : new Date(dateInput);
    if (Number.isNaN(d.getTime())) d = new Date();
  }
  const offsetFromMonday = (d.getDay() + 6) % 7;
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - offsetFromMonday);
  return getLocalDateString(monday);
}

/**
 * Friendly date formatter for UI headers and lists.
 */
export function formatDisplayDate(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;

  const today = getLocalDateString(new Date());
  const yesterday = getLocalDateString(new Date(Date.now() - 86400000));
  const tomorrow = getLocalDateString(new Date(Date.now() + 86400000));

  if (dateStr === today) return "Today";
  if (dateStr === yesterday) return "Yesterday";
  if (dateStr === tomorrow) return "Tomorrow";

  const [y, m, d] = dateStr.split("-").map(Number);
  const dateObj = new Date(y, m - 1, d);

  return dateObj.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: dateObj.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}

/**
 * Hook that listens to AppState transitions and periodic intervals
 * to detect when midnight passes and a new day begins, automatically
 * triggering a refresh callback.
 */
export function useDayChangeDetector(onDayChange?: (newDate: string) => void) {
  const [currentDate, setCurrentDate] = useState<string>(() => getLocalDateString());
  const currentDateRef = useRef(currentDate);
  currentDateRef.current = currentDate;

  const onDayChangeRef = useRef(onDayChange);
  onDayChangeRef.current = onDayChange;

  useEffect(() => {
    function checkDateChange() {
      const freshDate = getLocalDateString();
      if (freshDate !== currentDateRef.current) {
        currentDateRef.current = freshDate;
        setCurrentDate(freshDate);
        if (onDayChangeRef.current) {
          onDayChangeRef.current(freshDate);
        }
      }
    }

    const subscription = AppState.addEventListener("change", (status: AppStateStatus) => {
      if (status === "active") {
        checkDateChange();
      }
    });

    const timer = setInterval(() => {
      checkDateChange();
    }, 30000);

    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, []);

  return currentDate;
}

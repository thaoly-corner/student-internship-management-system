package com.sims.progress;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;

/**
 * PA-17 (pending team review): a reporting week is a calendar week, Monday to Sunday, in Asia/Ho_Chi_Minh, stored
 * as its Monday. An update may be written for any week that overlaps [start date, planned end date] and has begun,
 * and may be edited until the following Monday 00:00. "Tuần n" counts from the week holding the start date.
 */
public final class ReportingWeeks {

    private ReportingWeeks() {
    }

    public static LocalDate mondayOf(LocalDate date) {
        return date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    public static int number(LocalDate placementStart, LocalDate weekStart) {
        return (int) ChronoUnit.WEEKS.between(mondayOf(placementStart), weekStart) + 1;
    }

    /** Weeks a new update may be written for today, oldest first. */
    public static List<LocalDate> allowed(LocalDate start, LocalDate plannedEnd, LocalDate today) {
        List<LocalDate> weeks = new ArrayList<>();
        LocalDate last = mondayOf(today.isBefore(plannedEnd) ? today : plannedEnd);
        for (LocalDate week = mondayOf(start); !week.isAfter(last); week = week.plusWeeks(1)) weeks.add(week);
        return weeks;
    }

    public static boolean isAllowed(LocalDate weekStart, LocalDate start, LocalDate plannedEnd, LocalDate today) {
        return weekStart.getDayOfWeek() == DayOfWeek.MONDAY && !weekStart.isAfter(today)
                && !weekStart.isAfter(plannedEnd) && !weekStart.plusDays(6).isBefore(start);
    }

    /** FR-41 (Should) with PA-17: editable until the Monday after its week, 00:00. */
    public static boolean editable(LocalDate weekStart, LocalDate today) {
        return today.isBefore(weekStart.plusWeeks(1));
    }
}

package com.study.fullstack.progress.service;

import java.time.LocalDate;
import java.util.Locale;

/**
 * Pure SuperMemo-2 (SM-2) spaced-repetition scheduler.
 * Maps friendly ratings (again/hard/good/easy) or raw quality scores (0..5)
 * to the next easiness factor, repetition streak, interval days, and due date.
 */
public final class Sm2SpacedRepetitionCalculator {

    private static final double MIN_EASINESS = 1.3;

    private Sm2SpacedRepetitionCalculator() {
    }

    public static int resolveQuality(String rating, Integer qualityOverride) {
        if (qualityOverride != null) {
            return Math.max(0, Math.min(5, qualityOverride));
        }
        String normalized = rating == null ? "good" : rating.trim().toLowerCase(Locale.ROOT);
        return switch (normalized) {
            case "again", "forgot" -> 1;
            case "hard" -> 3;
            case "easy" -> 5;
            default -> 4;
        };
    }

    public static Sm2Result computeNext(
            double currentEf,
            int currentRepetitions,
            int currentIntervalDays,
            String rating,
            Integer qualityOverride,
            LocalDate today
    ) {
        int q = resolveQuality(rating, qualityOverride);
        double baseEf = currentEf >= MIN_EASINESS ? currentEf : 2.5;
        double delta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
        double nextEf = Math.max(MIN_EASINESS, roundTwoDecimals(baseEf + delta));

        int baseInterval = Math.max(1, currentIntervalDays);
        int baseReps = Math.max(0, currentRepetitions);
        int nextReps;
        int nextInterval;

        if (q < 3) {
            nextReps = 0;
            nextInterval = 1;
        } else {
            nextReps = baseReps + 1;
            if (q == 3) {
                nextInterval = baseReps == 0 ? 1 : Math.max(2, (int) Math.round(baseInterval * 1.2));
            } else if (q == 5) {
                if (baseReps == 0) {
                    nextInterval = 4;
                } else if (baseReps == 1) {
                    nextInterval = 8;
                } else {
                    nextInterval = Math.max(baseInterval + 2, (int) Math.round(baseInterval * nextEf * 1.3));
                }
            } else {
                if (baseReps == 0) {
                    nextInterval = 1;
                } else if (baseReps == 1) {
                    nextInterval = 6;
                } else {
                    nextInterval = Math.max(baseInterval + 1, (int) Math.round(baseInterval * nextEf));
                }
            }
        }

        LocalDate anchor = today != null ? today : LocalDate.now();
        return new Sm2Result(nextEf, nextReps, nextInterval, anchor.plusDays(nextInterval));
    }

    private static double roundTwoDecimals(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    public record Sm2Result(
            double easinessFactor,
            int repetitions,
            int intervalDays,
            LocalDate nextReviewDate
    ) {}
}

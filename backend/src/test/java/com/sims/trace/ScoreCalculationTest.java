package com.sims.trace;
import static org.assertj.core.api.Assertions.*;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
class ScoreCalculationTest {
    static List<BigDecimal> scores(String... values) { return java.util.Arrays.stream(values).map(BigDecimal::new).toList(); }
    @Test void roundsHalfUpAtBoundaries() {
        assertThat(LifecycleService.calculate(scores("7.0"),scores("7.5")).overall()).isEqualByComparingTo("7.3");
        assertThat(LifecycleService.calculate(scores("7.5"),scores("8.0")).overall()).isEqualByComparingTo("7.8");
        assertThat(LifecycleService.calculate(scores("7.2"),scores("7.2")).overall()).isEqualByComparingTo("7.2");
        var repeating=LifecycleService.calculate(scores("7.0","7.0","7.5"),scores("7.0","7.5","7.5"));
        assertThat(repeating.companyMean()).isEqualByComparingTo("7.2");
        assertThat(repeating.overall()).isEqualByComparingTo("7.3");
        assertThatThrownBy(() -> LifecycleService.calculate(List.of(),scores("8"))).isInstanceOf(RuntimeException.class);
    }
}

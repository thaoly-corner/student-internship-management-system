package com.sims.common.error;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/**
 * M19 · FR-66, NFR-02, NFR-08: every refusal and field error the server can raise has a Vietnamese message.
 * ProblemFactory falls back to the raw key (for example "field.title.REQUIRED") when a message is missing, which a
 * user would then see. This test reads the main sources and collects:
 * <ul>
 * <li>field rules: {@code FieldRuleException.of("field", "CODE")}, {@code new Violation("field", "CODE")} and Bean
 * Validation annotations with {@code message = "CODE"} on request record components → {@code field.<field>.<CODE>};</li>
 * <li>refusals: {@code new ApiException(HttpStatus.X, "CODE")}, {@code new Refusal("CODE")} and the services' small
 * {@code conflict("CODE")} helpers → {@code error.<CODE>.detail} (and {@code .title} for API refusals).</li>
 * </ul>
 * Codes built at run time from variables are not seen by the scan; the module API tests assert their messages.
 */
@Tag("FR-66")
class MessagesCoverageTest {

    private static final Path MAIN = Path.of("src", "main", "java");
    private static final Pattern FIELD_RULE = Pattern.compile("(?:FieldRuleException\\.of|new Violation)\\(\\s*\"(\\w+)\"\\s*,\\s*\"([A-Z][A-Z0-9_]+)\"");
    private static final Pattern API = Pattern.compile("new ApiException\\(\\s*HttpStatus\\.\\w+\\s*,\\s*\"([A-Z][A-Z0-9_]+)\"");
    private static final Pattern HELPER = Pattern.compile("\\b(?:conflict|unprocessable|refuse)\\(\\s*\"([A-Z][A-Z0-9_]+)\"");
    private static final Pattern REFUSAL = Pattern.compile("new Refusal\\(\\s*\"([A-Z][A-Z0-9_]+)\"");
    /** A run of annotations followed by the type and the component name; the messages are read from the run. */
    private static final Pattern COMPONENT = Pattern.compile("((?:@\\w+(?:\\([^)]*\\))?\\s*)+)[\\w.<>?\\[\\], ]+?\\s+(\\w+)\\s*[,)]");
    private static final Pattern MESSAGE = Pattern.compile("message\\s*=\\s*\"([A-Z][A-Z0-9_]+)\"");

    /** field.<component>.<CODE> for every Bean Validation message on a request component. */
    private static Set<String> beanKeys(String code) {
        Set<String> keys = new TreeSet<>();
        Matcher component = COMPONENT.matcher(code);
        while (component.find()) {
            Matcher message = MESSAGE.matcher(component.group(1));
            while (message.find()) keys.add("field." + component.group(2) + "." + message.group(1));
        }
        return keys;
    }

    private static Properties messages;
    private static String sources;

    @BeforeAll
    static void load() throws IOException {
        messages = new Properties();
        try (var in = new InputStreamReader(Files.newInputStream(Path.of("src", "main", "resources", "messages.properties")), StandardCharsets.UTF_8)) {
            messages.load(in);
        }
        StringBuilder all = new StringBuilder();
        try (Stream<Path> files = Files.walk(MAIN)) {
            for (Path file : files.filter(p -> p.toString().endsWith(".java")).toList()) all.append(Files.readString(file)).append('\n');
        }
        sources = all.toString();
    }

    private static Set<String> collect(Pattern pattern, String format) {
        Set<String> keys = new TreeSet<>();
        Matcher m = pattern.matcher(sources);
        while (m.find()) keys.add(m.groupCount() == 2 ? format.formatted(m.group(1), m.group(2)) : format.formatted(m.group(1)));
        return keys;
    }

    private static Set<String> missing(Set<String> keys) {
        Set<String> absent = new TreeSet<>();
        for (String key : keys) if (messages.getProperty(key, "").isBlank()) absent.add(key);
        return absent;
    }

    @Test
    void everyFieldRuleHasAVietnameseMessage() {
        Set<String> keys = collect(FIELD_RULE, "field.%s.%s");
        keys.addAll(beanKeys(sources));
        assertThat(keys).hasSizeGreaterThan(40);
        assertThat(missing(keys)).as("field messages missing from messages.properties").isEmpty();
    }

    @Test
    void everyRefusalHasAVietnameseTitleAndDetail() {
        Set<String> api = collect(API, "%s");
        api.addAll(collect(HELPER, "%s"));
        Set<String> keys = new TreeSet<>();
        for (String code : api) { keys.add("error." + code + ".title"); keys.add("error." + code + ".detail"); }
        for (String code : collect(REFUSAL, "%s")) keys.add("error." + code + ".detail");
        assertThat(keys).hasSizeGreaterThan(30);
        assertThat(missing(keys)).as("refusal messages missing from messages.properties").isEmpty();
    }

    @Test
    void theScanReadsBeanValidationComponents() {
        assertThat(beanKeys("record R(@NotBlank(message = \"REQUIRED\") @Size(max = 200, message = \"TOO_LONG\") String title, @NotNull(message=\"REQUIRED\") Long version) {}"))
                .containsExactly("field.title.REQUIRED", "field.title.TOO_LONG", "field.version.REQUIRED");
    }
}

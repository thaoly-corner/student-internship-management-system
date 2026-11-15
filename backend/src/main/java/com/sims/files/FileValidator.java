package com.sims.files;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import org.springframework.stereotype.Component;

import com.sims.common.error.FieldRuleException;

/**
 * FR-44 / NFR-05 (BA-03, team assumption): PDF or DOCX, at most 10 MB per file. Both the extension and the content
 * must agree, so a PNG renamed to .pdf or an .exe is refused. Runs before anything is written to disk.
 */
@Component
public class FileValidator {

    /** 10 MB exactly is accepted; one byte more is refused (ARCHITECTURE.md 3.6). */
    public static final long MAX_BYTES = 10L * 1024 * 1024;
    public static final String PDF = "application/pdf";
    public static final String DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    private static final byte[] PDF_MAGIC = "%PDF-".getBytes(StandardCharsets.US_ASCII);
    private static final byte[] ZIP_MAGIC = {0x50, 0x4B, 0x03, 0x04};

    /**
     * @param field the form field the refusal is reported on
     * @return the content type the stored file will carry
     */
    public String validate(String field, String originalName, byte[] bytes) {
        if (bytes == null || bytes.length == 0) throw FieldRuleException.of(field, "FILE_REQUIRED");
        if (bytes.length > MAX_BYTES) throw FieldRuleException.of(field, "FILE_TOO_LARGE");
        String name = originalName == null ? "" : originalName.toLowerCase(Locale.ROOT);
        if (name.endsWith(".pdf") && startsWith(bytes, PDF_MAGIC)) return PDF;
        if (name.endsWith(".docx") && startsWith(bytes, ZIP_MAGIC) && isWordDocument(bytes)) return DOCX;
        throw FieldRuleException.of(field, "FILE_TYPE");
    }

    private static boolean startsWith(byte[] bytes, byte[] prefix) {
        if (bytes.length < prefix.length) return false;
        for (int i = 0; i < prefix.length; i++) if (bytes[i] != prefix[i]) return false;
        return true;
    }

    /** A DOCX is a ZIP holding [Content_Types].xml and word/document.xml; only entry names are read. */
    private static boolean isWordDocument(byte[] bytes) {
        boolean contentTypes = false;
        boolean document = false;
        try (ZipInputStream zip = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            ZipEntry entry;
            int entries = 0;
            while ((entry = zip.getNextEntry()) != null && entries++ < 10_000) {
                String entryName = entry.getName();
                if ("[Content_Types].xml".equals(entryName)) contentTypes = true;
                if ("word/document.xml".equals(entryName)) document = true;
                if (contentTypes && document) return true;
            }
        } catch (IOException | IllegalArgumentException ex) {
            return false;
        }
        return false;
    }
}

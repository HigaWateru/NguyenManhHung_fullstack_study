package com.study.fullstack.content.service;

import org.apache.poi.xwpf.usermodel.IBodyElement;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.apache.poi.xwpf.usermodel.XWPFTableCell;
import org.apache.poi.xwpf.usermodel.XWPFTableRow;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

/**
 * Chuyển đổi tài liệu Word (.docx) từ Knowledge Base sang định dạng Markdown chuẩn
 * bằng Apache POI: giữ nguyên thứ tự xen kẽ đoạn văn / bảng biểu, Headings 1-4,
 * bold/italic/inline code, khối code, blockquote và danh sách.
 */
@Component
public class DocxToMarkdownConverter {

    private static final List<String> MONO_FONT_HINTS = List.of(
            "consolas", "courier", "mono", "menlo", "fira code", "jetbrains", "source code"
    );

    public String convert(InputStream docxStream, String fallbackTitle) throws IOException {
        try (XWPFDocument document = new XWPFDocument(docxStream)) {
            StringBuilder md = new StringBuilder();
            List<String> codeBuffer = new ArrayList<>();
            boolean hasHeading = false;

            for (IBodyElement element : document.getBodyElements()) {
                if (element instanceof XWPFParagraph paragraph) {
                    String plainText = paragraph.getText();
                    if (plainText == null || plainText.isBlank()) {
                        flushCodeBuffer(md, codeBuffer);
                        continue;
                    }

                    String style = paragraph.getStyle() != null
                            ? paragraph.getStyle().toLowerCase(Locale.ROOT)
                            : "";

                    if (isCodeParagraph(paragraph, style)) {
                        codeBuffer.add(plainText.stripTrailing());
                        continue;
                    }

                    flushCodeBuffer(md, codeBuffer);
                    String trimmed = plainText.trim();

                    if (isHeading(style, 1)) {
                        md.append("# ").append(trimmed).append("\n\n");
                        hasHeading = true;
                    } else if (isHeading(style, 2)) {
                        md.append("## ").append(trimmed).append("\n\n");
                    } else if (isHeading(style, 3)) {
                        md.append("### ").append(trimmed).append("\n\n");
                    } else if (isHeading(style, 4)) {
                        md.append("#### ").append(trimmed).append("\n\n");
                    } else if (style.contains("quote")) {
                        md.append("> ").append(renderInlineRuns(paragraph)).append("\n\n");
                    } else if (paragraph.getNumID() != null) {
                        md.append("- ").append(renderInlineRuns(paragraph)).append("\n");
                    } else {
                        md.append(renderInlineRuns(paragraph)).append("\n\n");
                    }
                } else if (element instanceof XWPFTable table) {
                    flushCodeBuffer(md, codeBuffer);
                    appendMarkdownTable(md, table);
                }
            }

            flushCodeBuffer(md, codeBuffer);

            String result = md.toString().replaceAll("\\n{3,}", "\n\n").trim();
            if (!hasHeading && fallbackTitle != null && !fallbackTitle.isBlank()) {
                return "# " + fallbackTitle.trim() + "\n\n" + result + "\n";
            }
            return result.isEmpty() ? "" : result + "\n";
        }
    }

    private void flushCodeBuffer(StringBuilder md, List<String> codeBuffer) {
        if (codeBuffer.isEmpty()) {
            return;
        }
        md.append("\n```\n");
        for (String line : codeBuffer) {
            md.append(line).append("\n");
        }
        md.append("```\n\n");
        codeBuffer.clear();
    }

    private void appendMarkdownTable(StringBuilder md, XWPFTable table) {
        List<XWPFTableRow> rows = table.getRows();
        if (rows.isEmpty()) {
            return;
        }
        md.append("\n");
        for (int r = 0; r < rows.size(); r++) {
            List<XWPFTableCell> cells = rows.get(r).getTableCells();
            if (cells.isEmpty()) {
                continue;
            }
            String rowLine = cells.stream()
                    .map(XWPFTableCell::getText)
                    .map(s -> s == null ? "" : s.replace("|", "\\|").replaceAll("\\R+", " ").trim())
                    .collect(Collectors.joining(" | ", "| ", " |"));
            md.append(rowLine).append("\n");
            if (r == 0) {
                String sep = cells.stream()
                        .map(c -> "---")
                        .collect(Collectors.joining(" | ", "| ", " |"));
                md.append(sep).append("\n");
            }
        }
        md.append("\n");
    }

    private boolean isHeading(String lowerStyle, int level) {
        if (lowerStyle.isEmpty()) {
            return false;
        }
        if (level == 1) {
            return lowerStyle.contains("heading1")
                    || lowerStyle.contains("heading 1")
                    || lowerStyle.equals("1")
                    || lowerStyle.equals("title");
        }
        return lowerStyle.contains("heading" + level)
                || lowerStyle.contains("heading " + level)
                || lowerStyle.equals(String.valueOf(level));
    }

    private boolean isCodeParagraph(XWPFParagraph paragraph, String lowerStyle) {
        if (lowerStyle.contains("code") || lowerStyle.contains("preformatted")) {
            return true;
        }
        List<XWPFRun> runs = paragraph.getRuns();
        if (runs == null || runs.isEmpty()) {
            return false;
        }
        boolean hasNonBlank = false;
        for (XWPFRun run : runs) {
            String text = run.text();
            if (text == null || text.isBlank()) {
                continue;
            }
            hasNonBlank = true;
            if (!isMonospaceFont(run.getFontFamily())) {
                return false;
            }
        }
        return hasNonBlank;
    }

    private String renderInlineRuns(XWPFParagraph paragraph) {
        List<XWPFRun> runs = paragraph.getRuns();
        if (runs == null || runs.isEmpty()) {
            return paragraph.getText() == null ? "" : paragraph.getText().trim();
        }
        StringBuilder sb = new StringBuilder();
        for (XWPFRun run : runs) {
            String text = run.text();
            if (text == null || text.isEmpty()) {
                continue;
            }
            String leading = "";
            String trailing = "";
            String core = text;
            int start = 0;
            int end = text.length();
            while (start < end && Character.isWhitespace(text.charAt(start))) {
                start++;
            }
            while (end > start && Character.isWhitespace(text.charAt(end - 1))) {
                end--;
            }
            if (start == end) {
                sb.append(text);
                continue;
            }
            leading = text.substring(0, start);
            core = text.substring(start, end);
            trailing = text.substring(end);

            if (isMonospaceFont(run.getFontFamily())) {
                core = "`" + core.replace("`", "\\`") + "`";
            } else if (run.isBold() && run.isItalic()) {
                core = "***" + core + "***";
            } else if (run.isBold()) {
                core = "**" + core + "**";
            } else if (run.isItalic()) {
                core = "*" + core + "*";
            }
            sb.append(leading).append(core).append(trailing);
        }
        return sb.toString().trim();
    }

    private boolean isMonospaceFont(String fontFamily) {
        if (fontFamily == null || fontFamily.isBlank()) {
            return false;
        }
        String lower = fontFamily.toLowerCase(Locale.ROOT);
        for (String hint : MONO_FONT_HINTS) {
            if (lower.contains(hint)) {
                return true;
            }
        }
        return false;
    }
}

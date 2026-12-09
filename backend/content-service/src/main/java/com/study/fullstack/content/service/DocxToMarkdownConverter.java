package com.study.fullstack.content.service;

import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.apache.poi.xwpf.usermodel.XWPFTableCell;
import org.apache.poi.xwpf.usermodel.XWPFTableRow;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Chuyển đổi tài liệu Word (.docx) từ Knowledge Base sang định dạng Markdown chuẩn
 * để hiển thị trên cột Bài đọc của nền tảng học Fullstack.
 */
@Component
public class DocxToMarkdownConverter {

    public String convert(InputStream docxStream, String fallbackTitle) throws IOException {
        try (XWPFDocument document = new XWPFDocument(docxStream)) {
            StringBuilder md = new StringBuilder();
            boolean hasHeading = false;

            for (XWPFParagraph paragraph : document.getParagraphs()) {
                String text = paragraph.getText();
                if (text == null || text.isBlank()) {
                    continue;
                }
                String style = paragraph.getStyle() != null ? paragraph.getStyle().toLowerCase() : "";
                if (style.contains("heading1") || style.equals("1")) {
                    md.append("# ").append(text.trim()).append("\n\n");
                    hasHeading = true;
                } else if (style.contains("heading2") || style.equals("2")) {
                    md.append("## ").append(text.trim()).append("\n\n");
                } else if (style.contains("heading3") || style.equals("3")) {
                    md.append("### ").append(text.trim()).append("\n\n");
                } else if (paragraph.getNumID() != null) {
                    md.append("- ").append(text.trim()).append("\n");
                } else {
                    md.append(text.trim()).append("\n\n");
                }
            }

            for (XWPFTable table : document.getTables()) {
                List<XWPFTableRow> rows = table.getRows();
                if (rows.isEmpty()) continue;
                for (int r = 0; r < rows.size(); r++) {
                    String rowLine = rows.get(r).getTableCells().stream()
                            .map(XWPFTableCell::getText)
                            .map(s -> s == null ? "" : s.replace("|", "\\|").trim())
                            .collect(Collectors.joining(" | ", "| ", " |"));
                    md.append(rowLine).append("\n");
                    if (r == 0) {
                        String sep = rows.get(r).getTableCells().stream()
                                .map(c -> "---")
                                .collect(Collectors.joining(" | ", "| ", " |"));
                        md.append(sep).append("\n");
                    }
                }
                md.append("\n");
            }

            if (!hasHeading && fallbackTitle != null) {
                return "# " + fallbackTitle + "\n\n" + md;
            }
            return md.toString();
        }
    }
}


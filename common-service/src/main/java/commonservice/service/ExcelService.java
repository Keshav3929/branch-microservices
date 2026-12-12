package commonservice.service;

import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.util.WorkbookUtil;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;

public class ExcelService {

    public byte[] generateTemplate(String sheetName, List<String> headers, List<String> sampleData)
            throws IOException {
        WorkbookUtil.validateSheetName(sheetName);

        try (Workbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {

            Sheet sheet = workbook.createSheet(sheetName);
            Row headerRow = sheet.createRow(1);
            Row sampleRow = sheet.createRow(2);

            CellStyle headerStyle = workbook.createCellStyle();
            Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerStyle.setFont(headerFont);

            for (int i = 0; i < headers.size(); i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers.get(i));
                cell.setCellStyle(headerStyle);

                if (sampleData != null && i < sampleData.size() && !sampleData.get(i).isEmpty()) {
                    sampleRow.createCell(i).setCellValue(sampleData.get(i));
                }

                sheet.setColumnWidth(i, 20 * 256);
            }

            sheet.createFreezePane(0, 2);
            workbook.write(output);
            return output.toByteArray();
        }
    }
}

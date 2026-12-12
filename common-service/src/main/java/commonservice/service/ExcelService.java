package commonservice.service;

import commonservice.dto.ExcelTemplateRequestDto;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.util.WorkbookUtil;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;

@Service
public class ExcelService {

    private static final List<String> BRANCH_HEADERS = List.of(
            "Branch Code*", "Branch Name*", "Communication Name",
            "Organization*", "Branch Type*", "Region*", "Country*", "State*", "City*", "Area", "Zip Code",
            "Address Line 1*", "Address Line 2", "Latitude", "Longitude", "Contact Person",
            "Mobile Number", "Telephone", "Email ID", "Working Days", "Working Hours", "Departments",
            "Services", "Status*", "Branch Logo", "Supporting Documents", "Remarks"
    );

    private static final String[] BRANCH_DEMO = {
            "BR0030", "Delhi Central Branch", "Delhi 17",
            "Organization 1", "Hospital", "North", "India", "Delhi",
            "Delhi", "Connaught Place", "110001", "12 Parliament Street",
            "Near Metro Station", "28.6328", "77.2197", "Rahul Sharma",
            "9876543210", "0114567890", "rahul.sharma@example.com",
            "Monday,Tuesday,Wednesday,Thursday,Friday", "Morning Shift",
            "HR", "Emergency", "Active", "", "", "Test branch - Organization 1, North, India, Delhi"
    };

    public byte[] generateTemplate(ExcelTemplateRequestDto request) throws IOException {
        if (!request.templateType().trim().equalsIgnoreCase("BRANCH"))
            throw new IllegalArgumentException("Unsupported Excel template type: " + request.templateType());

        String sheetName = "Branch Template";
        WorkbookUtil.validateSheetName(sheetName);

        try (Workbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {

            Sheet sheet = workbook.createSheet(sheetName);
            Row headerRow = sheet.createRow(1);
            Row demoRow = sheet.createRow(2);

            CellStyle style = workbook.createCellStyle();
            Font font = workbook.createFont();
            font.setBold(true);
            style.setFont(font);

            for (int i = 0; i < BRANCH_HEADERS.size(); i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(BRANCH_HEADERS.get(i));
                cell.setCellStyle(style);

                if (i < BRANCH_DEMO.length && !BRANCH_DEMO[i].isEmpty())
                    demoRow.createCell(i).setCellValue(BRANCH_DEMO[i]);

                sheet.setColumnWidth(i, 20 * 256);
            }

            sheet.createFreezePane(0, 2);
            workbook.write(output);
            return output.toByteArray();
        }
    }
}
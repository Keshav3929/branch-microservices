package branchmaster.service;

import branchmaster.dto.BranchImportRowValidationDto;
import branchmaster.dto.BranchImportRowValidationDto.BranchImportRowDto;
import branchmaster.dto.BranchRequestDto;
import branchmaster.exception.BranchException;
import branchmaster.repository.BranchRepository;
import commonservice.dto.ExcelValidationResponseDto;
import commonservice.service.CommonValidationService;
import commonservice.service.ExcelService;
import commonservice.service.ExcelValidationService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class BranchExcelService {

    private static final List<String> BRANCH_HEADERS = List.of(
            "Branch Code*", "Branch Name*", "Communication Name",
            "Organization*", "Branch Type*", "Region*", "Country*", "State*", "City*", "Area", "Zip Code",
            "Address Line 1*", "Address Line 2", "Latitude", "Longitude", "Contact Person",
            "Mobile Number", "Telephone", "Email ID", "Working Days", "Working Hours", "Departments",
            "Services", "Status*", "Branch Logo", "Supporting Documents", "Remarks"
    );

    private static final List<String> BRANCH_SAMPLE = List.of(
            "BR0030", "Delhi Central Branch", "Delhi 17",
            "Organization 1", "Hospital", "North", "India", "Delhi",
            "Delhi", "Connaught Place", "110001", "12 Parliament Street",
            "Near Metro Station", "28.6328", "77.2197", "Rahul Sharma",
            "9876543210", "0114567890", "rahul.sharma@example.com",
            "Monday,Tuesday,Wednesday,Thursday,Friday", "Morning Shift",
            "HR", "Emergency", "Active", "", "", "Test branch - Organization 1, North, India, Delhi"
    );

    private final BranchRepository branchRepository;
    private final CommonValidationService commonValidationService;
    private final ExcelService excelService;
    private final ExcelValidationService excelValidationService;

    public byte[] generateTemplate() throws IOException {
        return excelService.generateTemplate("Branch Template", BRANCH_HEADERS, BRANCH_SAMPLE);
    }

    public ExcelValidationResponseDto validateFile(
            MultipartFile file, boolean requireDataRows, List<String> requiredHeaders) throws IOException {
        try (InputStream inputStream = file.getInputStream()) {
            return excelValidationService.validateFile(
                    file.getOriginalFilename(), file.getSize(), inputStream,
                    requireDataRows, requiredHeaders);
        }
    }

    public BranchImportRowValidationDto validateMultiple(List<BranchRequestDto> requests) {
        if (requests == null || requests.isEmpty()) {
            throw new BranchException(BranchException.Type.INVALID_ROW);
        }

        List<BranchImportRowDto> valid = new ArrayList<>();
        List<BranchImportRowDto> invalid = new ArrayList<>();
        Set<String> codes = new HashSet<>();
        Set<String> names = new HashSet<>();

        for (int i = 0; i < requests.size(); i++) {
            BranchRequestDto request = requests.get(i);
            List<String> errors = new ArrayList<>();

            if (request == null) {
                errors.add("Row: Record is empty");
            } else {
                errors.addAll(commonValidationService.validate(request));
                if (errors.isEmpty()) {
                    checkDuplicates(request, codes, names, errors);
                }
            }

            (errors.isEmpty() ? valid : invalid)
                    .add(new BranchImportRowDto(i + 3, request, errors));
        }

        return new BranchImportRowValidationDto(valid, invalid);
    }

    private void checkDuplicates(
            BranchRequestDto request, Set<String> codes, Set<String> names, List<String> errors) {

        String code = request.getBranchCode() == null ? "" : request.getBranchCode().trim();
        String name = request.getBranchName() == null ? "" : request.getBranchName().trim();
        Long organizationId = request.getOrganizationId();
        Long id = request.getId();

        if (!code.isEmpty()) {
            if (!codes.add(code.toLowerCase(Locale.ROOT))) {
                errors.add("branchCode: Duplicate Branch Code in uploaded file");
            }
            if (branchRepository.existsByBranchCodeAndIdNot(code, id)) {
                errors.add("branchCode: " + BranchException.Type.CODE_EXISTS.getMessage());
            }
        }

        if (!name.isEmpty() && organizationId != null) {
            if (!names.add(organizationId + "|" + name.toLowerCase(Locale.ROOT))) {
                errors.add("branchName: Duplicate Branch Name within the same Organization");
            }
            if (branchRepository.existsByBranchNameAndOrganizationIdAndIdNot(name, organizationId, id)) {
                errors.add("branchName: " + BranchException.Type.NAME_EXISTS.getMessage());
            }
        }
    }
}

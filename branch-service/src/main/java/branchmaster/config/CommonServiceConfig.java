package branchmaster.config;

import commonservice.service.CommonValidationService;
import commonservice.service.ExcelService;
import commonservice.service.ExcelValidationService;
import jakarta.validation.Validator;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class CommonServiceConfig {

    @Bean
    public CommonValidationService commonValidationService(Validator validator) {
        return new CommonValidationService(validator);
    }

    @Bean
    public ExcelService excelService() {
        return new ExcelService();
    }

    @Bean
    public ExcelValidationService excelValidationService() {
        return new ExcelValidationService();
    }
}
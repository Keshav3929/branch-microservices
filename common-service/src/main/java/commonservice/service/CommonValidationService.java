package commonservice.service;

import jakarta.validation.Validator;

import java.util.List;

public class CommonValidationService {

    private final Validator validator;

    public CommonValidationService(Validator validator) {
        this.validator = validator;
    }

    public List<String> validate(Object request) {
        return validator.validate(request).stream()
                .map(result -> result.getPropertyPath() + ": " + result.getMessage())
                .toList();
    }
}

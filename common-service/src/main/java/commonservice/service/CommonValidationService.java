package commonservice.service;

import jakarta.validation.Validator;

import java.time.LocalDateTime;
import java.util.List;
import java.util.function.Function;
import java.util.function.Supplier;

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

    public static void requireNonBlank(String value, String message, Supplier<? extends RuntimeException> exceptionSupplier) {
        if (value == null || value.isBlank()) {
            throw exceptionSupplier.get();
        }
    }

    public static <E extends Enum<E>> void requireValidEnum(Class<E> enumClass, String value, Function<E, String> codeExtractor, String message, Supplier<? extends RuntimeException> exceptionSupplier) {
        if (value == null) return;
        boolean valid = false;
        for (E constant : enumClass.getEnumConstants()) {
            if (codeExtractor.apply(constant).equals(value)) {
                valid = true;
                break;
            }
        }
        if (!valid) {
            throw exceptionSupplier.get();
        }
    }

    public static void requireValidDateRange(LocalDateTime start, LocalDateTime end, String message, Supplier<? extends RuntimeException> exceptionSupplier) {
        if (start != null && end != null && start.isAfter(end)) {
            throw exceptionSupplier.get();
        }
    }
}

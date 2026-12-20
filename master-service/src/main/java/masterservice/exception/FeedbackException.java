package masterservice.exception;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
public class FeedbackException extends RuntimeException {

    private final HttpStatus status;
    private final String field;

    public FeedbackException(Type type) {
        super(type.getMessage());
        this.status = type.getStatus();
        this.field = type.getField();
    }

    @Getter
    @RequiredArgsConstructor
    public enum Type {
        QUESTIONNAIRE_NOT_FOUND("Questionnaire not found", HttpStatus.NOT_FOUND, null),
        QUESTIONNAIRE_CODE_EXISTS("Questionnaire code already exists", HttpStatus.CONFLICT, "questionnaireCode"),
        INVALID_QUESTIONNAIRE_DATE_RANGE("End date cannot be before start date", HttpStatus.BAD_REQUEST, "endDate"),
        QUESTION_NOT_FOUND("Question not found", HttpStatus.NOT_FOUND, null),
        QUESTIONNAIRE_INACTIVE("Questionnaire is inactive", HttpStatus.BAD_REQUEST, null),
        QUESTIONNAIRE_NOT_AVAILABLE("Questionnaire is not available yet", HttpStatus.BAD_REQUEST, null),
        QUESTIONNAIRE_EXPIRED("Questionnaire has expired", HttpStatus.BAD_REQUEST, null),
        SUB_QUESTION_NOT_FOUND("Sub-question not found", HttpStatus.NOT_FOUND, null),
        SUB_SUB_QUESTION_NOT_FOUND("Sub-sub-question not found", HttpStatus.NOT_FOUND, null),
        QR_CODE_NOT_FOUND("QR code not found", HttpStatus.NOT_FOUND, null),
        FEEDBACK_RESPONSE_NOT_FOUND("Feedback response not found", HttpStatus.NOT_FOUND, null),
        INVALID_REQUEST("Invalid request", HttpStatus.BAD_REQUEST, null),
        INVALID_QUESTION_TYPE("Invalid question type", HttpStatus.CONFLICT, "questionType"),
        QUESTION_TEXT_REQUIRED("English question text is required", HttpStatus.BAD_REQUEST, "questionText"),
        OPTIONS_REQUIRED("Please add at least one English option and do not leave any option empty", HttpStatus.BAD_REQUEST, "options"),
        INVALID_VISIBILITY_CONDITION("Visibility condition is not valid", HttpStatus.BAD_REQUEST, "visibilityCondition"),
        INVALID_JSON("Question configuration is not valid JSON", HttpStatus.BAD_REQUEST, null),
        PARENT_CHANGE_NOT_ALLOWED("Question cannot be moved to another parent", HttpStatus.BAD_REQUEST, null),
        DISPLAYMODE_NOT_APPLICABLE("Invalid DisplayMode", HttpStatus.BAD_REQUEST, "displayMode");

        private final String message;
        private final HttpStatus status;
        private final String field;
    }
}
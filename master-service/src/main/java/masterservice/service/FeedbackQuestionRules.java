package masterservice.service;

import commonservice.FeedbackMapper;
import lombok.RequiredArgsConstructor;
import masterservice.exception.FeedbackException;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/**
 * All question type and question hierarchy rules are kept here.
 * The frontend reads them from GET /feedback/questions/rules.
 */
@Component
@RequiredArgsConstructor
public class FeedbackQuestionRules {

    public record QuestionType(String value, String label, boolean hasOptions, boolean optionsEditable,
                               boolean hasPlaceholder, Map<String, List<String>> defaultOptions) {
    }

    public record Level(String value, String label, String childLevel) {
    }

    public record Operator(String value, String label) {
    }

    public record RulesResponse(List<QuestionType> questionTypes, List<Level> levels, List<Operator> operators) {
    }

    private static final Map<String, List<String>> NO_OPTIONS = Map.of("en", List.of(), "hi", List.of());

    private static final Map<String, List<String>> YES_NO_OPTIONS = Map.of(
            "en", List.of("Yes", "No"),
            "hi", List.of("हाँ", "नहीं"));

    private static final Map<String, List<String>> EMOJI_OPTIONS = Map.of(
            "en", List.of("😞", "😐", "😊"),
            "hi", List.of("😞", "😐", "😊"));

    private static final Map<String, List<String>> STAR_OPTIONS = Map.of(
            "en", List.of("1", "2", "3", "4", "5"),
            "hi", List.of("1", "2", "3", "4", "5"));

    private static final List<QuestionType> QUESTION_TYPES = List.of(
            new QuestionType("TEXT_FIELD", "Text Field", false, false, true, NO_OPTIONS),
            new QuestionType("TEXT_AREA", "Text Area", false, false, true, NO_OPTIONS),
            new QuestionType("SINGLE_SELECT", "Single Select", true, true, false, NO_OPTIONS),
            new QuestionType("MULTI_SELECT", "Multi Select", true, true, false, NO_OPTIONS),
            new QuestionType("EMOJI_RATING", "Emoji Rating", true, true, false, EMOJI_OPTIONS),
            new QuestionType("STAR_RATING", "Star Rating", true, false, false, STAR_OPTIONS),
            new QuestionType("YES_NO", "Yes/No", true, false, false, YES_NO_OPTIONS));

    private static final List<Level> LEVELS = List.of(
            new Level("QUESTION", "Question", "SUB_QUESTION"),
            new Level("SUB_QUESTION", "Sub-question", "SUB_SUB_QUESTION"),
            new Level("SUB_SUB_QUESTION", "Sub-sub-question", null));

    private static final List<Operator> OPERATORS = List.of(
            new Operator("equals", "is"),
            new Operator("notEquals", "is not"),
            new Operator("contains", "contains"),
            new Operator("notContains", "does not contain"));

    private final FeedbackMapper feedbackMapper;

    public RulesResponse getRules() {
        return new RulesResponse(QUESTION_TYPES, LEVELS, OPERATORS);
    }

    /** parentId is null for main questions. */
    public void validate(String type, Map<String, String> questionText, Map<String, List<String>> options,
                         String visibilityCondition, Long parentId) {

        QuestionType questionType = findType(type);

        if (isBlank(questionText.get("en"))) {
            throw new FeedbackException(FeedbackException.Type.QUESTION_TEXT_REQUIRED);
        }
        if (questionType.optionsEditable() && !hasEnglishOptions(options)) {
            throw new FeedbackException(FeedbackException.Type.OPTIONS_REQUIRED);
        }
        if (!isBlank(visibilityCondition)) {
            validateCondition(visibilityCondition, parentId);
        }
    }

    /** Text questions have no options, and Yes/No and star ratings always use the default options. */
    public Map<String, List<String>> getOptionsToSave(String type, Map<String, List<String>> options) {
        QuestionType questionType = findType(type);

        if (!questionType.hasOptions()) {
            return null;
        }
        return questionType.optionsEditable() ? options : questionType.defaultOptions();
    }

    /** These columns are JSON in the database, so an empty text must be saved as null. */
    public String cleanJson(String json) {
        if (isBlank(json)) {
            return null;
        }
        readJson(json);
        return json;
    }

    private QuestionType findType(String type) {
        return QUESTION_TYPES.stream()
                .filter(questionType -> questionType.value().equals(type))
                .findFirst()
                .orElseThrow(() -> new FeedbackException(FeedbackException.Type.INVALID_QUESTION_TYPE));
    }

    private boolean hasEnglishOptions(Map<String, List<String>> options) {
        if (options == null || options.get("en") == null || options.get("en").isEmpty()) {
            return false;
        }
        return options.get("en").stream().noneMatch(this::isBlank);
    }

    /** Example: {"questionId": 1, "operator": "equals", "value": "Yes"} */
    private void validateCondition(String visibilityCondition, Long parentId) {
        Map<String, Object> condition = readJson(visibilityCondition);

        Object questionId = condition.get("questionId");
        Object operator = condition.get("operator");
        Object value = condition.get("value");

        boolean validOperator = OPERATORS.stream().anyMatch(item -> item.value().equals(operator));
        boolean validValue = value != null && !isBlank(value.toString());

        if (questionId == null || !validOperator || !validValue) {
            throw new FeedbackException(FeedbackException.Type.INVALID_VISIBILITY_CONDITION);
        }
        // A sub-question can only depend on the answer of its own parent
        if (parentId != null && !parentId.toString().equals(questionId.toString())) {
            throw new FeedbackException(FeedbackException.Type.INVALID_VISIBILITY_CONDITION);
        }
    }

    private Map<String, Object> readJson(String json) {
        Map<String, Object> result;
        try {
            result = feedbackMapper.deserialize(json, FeedbackMapper.OBJECT_MAP);
        } catch (IllegalStateException e) {
            throw new FeedbackException(FeedbackException.Type.INVALID_JSON);
        }
        if (result == null) {
            throw new FeedbackException(FeedbackException.Type.INVALID_JSON);
        }
        return result;
    }

    private boolean isBlank(String text) {
        return text == null || text.isBlank();
    }
}

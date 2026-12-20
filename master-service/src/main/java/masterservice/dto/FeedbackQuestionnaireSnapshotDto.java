
package masterservice.dto;

import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Getter
@Setter
public class FeedbackQuestionnaireSnapshotDto {

    private Long id;
    private String questionnaireName;
    private String questionnaireCode;
    private String description;
    private List<String> languages;
    private String displayMode;
    private LocalDate startDate;
    private LocalDate endDate;
    private List<QuestionSnapshot> questions;
    private FeedbackQrCodeResponseDto qrCode;

    @Getter
    @Setter
    public static class QuestionSnapshot {
        private Long id;
        private Map<String, String> questionText;
        private Map<String, String> description;
        private String questionType;
        private Map<String, List<String>> options;
        private Map<String, String> placeholder;
        private Map<String, String> defaultValue;
        private String validationConfig;
        private String visibilityCondition;
        private Boolean isRequired;
        private Integer displayOrder;
        private String sectionName;
        private Integer sectionOrder;
        private List<SubQuestionSnapshot> subQuestions;
    }

    @Getter
    @Setter
    public static class SubQuestionSnapshot {
        private Long id;
        private Map<String, String> questionText;
        private Map<String, String> description;
        private String questionType;
        private Map<String, List<String>> options;
        private Map<String, String> placeholder;
        private Map<String, String> defaultValue;
        private String validationConfig;
        private String visibilityCondition;
        private Boolean isRequired;
        private Integer displayOrder;
        private List<SubSubQuestionSnapshot> subSubQuestions;
    }

    @Getter
    @Setter
    public static class SubSubQuestionSnapshot {
        private Long id;
        private Map<String, String> questionText;
        private Map<String, String> description;
        private String questionType;
        private Map<String, List<String>> options;
        private Map<String, String> placeholder;
        private Map<String, String> defaultValue;
        private String validationConfig;
        private String visibilityCondition;
        private Boolean isRequired;
        private Integer displayOrder;
    }
}
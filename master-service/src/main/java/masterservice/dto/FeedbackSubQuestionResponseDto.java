package masterservice.dto;

import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Getter
@Setter
public class FeedbackSubQuestionResponseDto {

    private Long id;
    private Long questionId;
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
    private Boolean isActive;
    private List<FeedbackSubSubQuestionResponseDto> subSubQuestions;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
package masterservice.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.util.List;
import java.util.Map;

@Getter
@Setter
public class FeedbackQuestionRequestDto {

    private Long id;

    @NotNull
    private Long questionnaireId;

    @NotEmpty
    private Map<String, String> questionText;

    private Map<String, String> description;

    @NotBlank
    @Size(max = 40)
    private String questionType;

    private Map<String, List<String>> options;
    private Map<String, String> placeholder;
    private Map<String, String> defaultValue;
    private String validationConfig;
    private String visibilityCondition;

    @NotNull
    private Boolean isRequired;

    private Integer displayOrder;
    private String sectionName;
    private Integer sectionOrder;

    @NotNull
    private Boolean isActive;
}
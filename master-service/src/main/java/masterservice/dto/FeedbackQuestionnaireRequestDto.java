package masterservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
public class FeedbackQuestionnaireRequestDto {

    private Long id;

    @NotBlank
    @Size(max = 150)
    private String questionnaireName;

    @NotBlank
    @Size(max = 50)
    private String questionnaireCode;

    private String description;

    @NotEmpty
    private List<String> languages;

    @NotBlank
    @Size(max = 30)
    private String displayMode;

    private LocalDate startDate;

    private LocalDate endDate;

    @NotNull
    private Boolean status;
}

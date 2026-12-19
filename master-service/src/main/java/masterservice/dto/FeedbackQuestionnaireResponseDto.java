package masterservice.dto;

import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
public class FeedbackQuestionnaireResponseDto {

    private Long id;
    private String questionnaireName;
    private String questionnaireCode;
    private String description;
    private List<String> languages;
    private String displayMode;
    private LocalDate startDate;
    private LocalDate endDate;
    private Boolean status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private List<FeedbackQuestionResponseDto> questions;
    private FeedbackQrCodeResponseDto qrCode;
}
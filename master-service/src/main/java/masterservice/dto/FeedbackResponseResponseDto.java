
package masterservice.dto;

import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.Map;

@Getter
@Setter
public class FeedbackResponseResponseDto {

    private Long id;
    private Long questionnaireId;
    private Long qrCodeId;
    private String respondentName;
    private String mobileNumber;
    private String email;
    private String language;
    private Map<String, Object> responses;
    private String questionnaireSnapshot;
    private String submissionStatus;
    private LocalDateTime submittedAt;
    private LocalDateTime createdAt;
}

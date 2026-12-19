package masterservice.dto;

import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
public class FeedbackQrCodeResponseDto {

    private Long id;
    private String qrName;
    private String qrCode;
    private Long questionnaireId;
    private Boolean status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}

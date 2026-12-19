package masterservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class FeedbackQrCodeRequestDto {

    private Long id;

    @NotBlank
    private String qrName;

    private String qrCode;

    @NotNull
    private Long questionnaireId;

    @NotNull
    private Boolean status;
}
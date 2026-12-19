package masterservice.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.util.Map;

@Getter
@Setter
public class FeedbackResponseRequestDto {

    @NotNull
    private Long questionnaireId;

    @NotNull
    private Long qrCodeId;

    @NotBlank
    @Size(max = 150)
    private String respondentName;

    @NotBlank
    @Size(max = 20)
    private String mobileNumber;

    @Email
    @Size(max = 150)
    private String email;

    @NotBlank
    @Size(max = 10)
    private String language;

    @NotNull
    private Map<String, Object> responses;
}
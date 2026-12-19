package masterservice.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import masterservice.dto.FeedbackQrCodeRequestDto;
import masterservice.dto.FeedbackQrCodeResponseDto;
import masterservice.service.FeedbackQrCodeService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/feedback/qr-codes")
@RequiredArgsConstructor
public class FeedbackQrCodeController {

    private final FeedbackQrCodeService qrCodeService;

    @PostMapping
    public FeedbackQrCodeResponseDto save(@Valid @RequestBody FeedbackQrCodeRequestDto dto) {
        return qrCodeService.save(dto);
    }

    @GetMapping
    public List<FeedbackQrCodeResponseDto> get(
            @RequestParam(required = false) Long id,
            @RequestParam(required = false) Long questionnaireId) {
        return qrCodeService.get(id, questionnaireId);
    }
}

package masterservice.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import masterservice.dto.FeedbackQuestionnaireSnapshotDto;
import masterservice.dto.FeedbackResponseRequestDto;
import masterservice.dto.FeedbackResponseResponseDto;
import masterservice.service.FeedbackPublicService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/public/feedback")
@RequiredArgsConstructor
public class FeedbackPublicController {

    private final FeedbackPublicService publicService;

    @GetMapping("/questionnaire")
    public FeedbackQuestionnaireSnapshotDto getQuestionnaire(@RequestParam String qrCode) {
        return publicService.getQuestionnaireByQrCode(qrCode);
    }

    @PostMapping("/responses")
    public FeedbackResponseResponseDto submitResponse(@Valid @RequestBody FeedbackResponseRequestDto dto) throws JsonProcessingException {
        return publicService.submitResponse(dto);
    }
}
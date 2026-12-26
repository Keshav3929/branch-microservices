package masterservice.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import masterservice.dto.FeedbackResponseRequestDto;
import masterservice.dto.FeedbackResponseResponseDto;
import masterservice.service.FeedbackResponseService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/feedback/responses")
@RequiredArgsConstructor
public class FeedbackResponseController {

    private final FeedbackResponseService responseService;

    @PostMapping
    public FeedbackResponseResponseDto save(@Valid @RequestBody FeedbackResponseRequestDto dto) throws JsonProcessingException {
        return responseService.save(dto);
    }

    @GetMapping
    public List<FeedbackResponseResponseDto> get(
            @RequestParam(required = false) Long id,
            @RequestParam(required = false) Long questionnaireId) {
        return responseService.get(id, questionnaireId);
    }
}
package masterservice.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import masterservice.dto.FeedbackQuestionnaireRequestDto;
import masterservice.dto.FeedbackQuestionnaireResponseDto;
import masterservice.service.FeedbackQuestionnaireService;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/feedback/questionnaires")
@RequiredArgsConstructor
public class FeedbackQuestionnaireController {

    private final FeedbackQuestionnaireService questionnaireService;

    @PostMapping
    public FeedbackQuestionnaireResponseDto save(
            @Valid @RequestBody FeedbackQuestionnaireRequestDto dto) throws JsonProcessingException {
        return questionnaireService.save(dto);
    }

    @GetMapping
    public List<FeedbackQuestionnaireResponseDto> get(
            @RequestParam(required = false) Long id) {
        return questionnaireService.get(id);
    }

    @DeleteMapping("/{id}")
    public String deleteById(@PathVariable Long id) {
        return questionnaireService.deleteById(id);
    }
}

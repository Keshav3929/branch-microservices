package masterservice.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import masterservice.dto.FeedbackQuestionRequestDto;
import masterservice.dto.FeedbackQuestionResponseDto;
import masterservice.service.FeedbackQuestionRules;
import masterservice.service.FeedbackQuestionService;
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
@RequestMapping("/feedback/questions")
@RequiredArgsConstructor
public class FeedbackQuestionController {

    private final FeedbackQuestionService questionService;
    private final FeedbackQuestionRules questionRules;

    @GetMapping("/rules")
    public FeedbackQuestionRules.RulesResponse getRules() {
        return questionRules.getRules();
    }

    @PostMapping
    public FeedbackQuestionResponseDto save(@Valid @RequestBody FeedbackQuestionRequestDto dto) throws JsonProcessingException {
        return questionService.save(dto);
    }

    @GetMapping
    public List<FeedbackQuestionResponseDto> get(
            @RequestParam(required = false) Long id,
            @RequestParam(required = false) Long questionnaireId) {
        return questionService.get(id, questionnaireId);
    }

    @DeleteMapping("/{id}")
    public String deleteById(@PathVariable Long id) {
        return questionService.deleteById(id);
    }
}

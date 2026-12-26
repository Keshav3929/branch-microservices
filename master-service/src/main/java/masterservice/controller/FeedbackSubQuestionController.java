package masterservice.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import masterservice.dto.FeedbackSubQuestionRequestDto;
import masterservice.dto.FeedbackSubQuestionResponseDto;
import masterservice.service.FeedbackSubQuestionService;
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
@RequestMapping("/feedback/sub-questions")
@RequiredArgsConstructor
public class FeedbackSubQuestionController {

    private final FeedbackSubQuestionService subQuestionService;

    @PostMapping
    public FeedbackSubQuestionResponseDto save(@Valid @RequestBody FeedbackSubQuestionRequestDto dto) throws JsonProcessingException {
        return subQuestionService.save(dto);
    }

    @GetMapping
    public List<FeedbackSubQuestionResponseDto> get(
            @RequestParam(required = false) Long id,
            @RequestParam(required = false) Long questionId) {
        return subQuestionService.get(id, questionId);
    }

    @DeleteMapping("/{id}")
    public String deleteById(@PathVariable Long id) {
        return subQuestionService.deleteById(id);
    }
}

package masterservice.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import masterservice.dto.FeedbackSubSubQuestionRequestDto;
import masterservice.dto.FeedbackSubSubQuestionResponseDto;
import masterservice.service.FeedbackSubSubQuestionService;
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
@RequestMapping("/feedback/sub-sub-questions")
@RequiredArgsConstructor
public class FeedbackSubSubQuestionController {

    private final FeedbackSubSubQuestionService subSubQuestionService;

    @PostMapping
    public FeedbackSubSubQuestionResponseDto save(
            @Valid @RequestBody FeedbackSubSubQuestionRequestDto dto) throws JsonProcessingException {
        return subSubQuestionService.save(dto);
    }

    @GetMapping
    public List<FeedbackSubSubQuestionResponseDto> get(
            @RequestParam(required = false) Long id,
            @RequestParam(required = false) Long subQuestionId) {
        return subSubQuestionService.get(id, subQuestionId);
    }

    @DeleteMapping("/{id}")
    public String deleteById(@PathVariable Long id) {
        return subSubQuestionService.deleteById(id);
    }
}

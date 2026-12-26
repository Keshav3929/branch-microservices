package masterservice.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import commonservice.FeedbackMapper;
import lombok.RequiredArgsConstructor;
import lombok.SneakyThrows;
import masterservice.dto.FeedbackSubSubQuestionRequestDto;
import masterservice.dto.FeedbackSubSubQuestionResponseDto;
import masterservice.entity.FeedbackSubQuestion;
import masterservice.entity.FeedbackSubSubQuestion;
import masterservice.exception.FeedbackException;
import masterservice.repository.FeedbackSubQuestionRepository;
import masterservice.repository.FeedbackSubSubQuestionRepository;
import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class FeedbackSubSubQuestionService {

    private final FeedbackSubSubQuestionRepository subSubQuestionRepository;
    private final FeedbackSubQuestionRepository subQuestionRepository;
    private final FeedbackMapper feedbackMapper;
    private final FeedbackQuestionRules questionRules;

    @Transactional
    public FeedbackSubSubQuestionResponseDto save(FeedbackSubSubQuestionRequestDto dto) throws JsonProcessingException {
        FeedbackSubSubQuestion subSubQuestion = dto.getId() == null
                ? new FeedbackSubSubQuestion()
                : subSubQuestionRepository.findById(dto.getId())
                  .orElseThrow(() -> new FeedbackException(FeedbackException.Type.SUB_SUB_QUESTION_NOT_FOUND));

        FeedbackSubQuestion subQuestion = subQuestionRepository.findById(dto.getSubQuestionId())
                .orElseThrow(() -> new FeedbackException(FeedbackException.Type.SUB_QUESTION_NOT_FOUND));

        if (subSubQuestion.getId() != null && !subSubQuestion.getSubQuestion().getId().equals(dto.getSubQuestionId())) {
            throw new FeedbackException(FeedbackException.Type.PARENT_CHANGE_NOT_ALLOWED);
        }
        questionRules.validate(dto.getQuestionType(), dto.getQuestionText(), dto.getOptions(),
                dto.getVisibilityCondition(), dto.getSubQuestionId());
        BeanUtils.copyProperties(dto, subSubQuestion,"id", "subQuestionId", "questionText", "description", "options", "placeholder", "defaultValue", "isRequired", "isActive");

        subSubQuestion.setRequired(dto.getIsRequired());
        subSubQuestion.setActive(dto.getIsActive());
        subSubQuestion.setSubQuestion(subQuestion);
        subSubQuestion.setQuestionText(feedbackMapper.serialize(dto.getQuestionText()));
        subSubQuestion.setDescription(feedbackMapper.serialize(dto.getDescription()));
        subSubQuestion.setOptions(feedbackMapper.serialize(questionRules.getOptionsToSave(dto.getQuestionType(), dto.getOptions())));
        subSubQuestion.setValidationConfig(questionRules.cleanJson(dto.getValidationConfig()));
        subSubQuestion.setVisibilityCondition(questionRules.cleanJson(dto.getVisibilityCondition()));
        subSubQuestion.setPlaceholder(feedbackMapper.serialize(dto.getPlaceholder()));
        subSubQuestion.setDefaultValue(feedbackMapper.serialize(dto.getDefaultValue()));

        return toResponse(subSubQuestionRepository.save(subSubQuestion));
    }

    @SneakyThrows
    @Transactional(readOnly = true)
    public List<FeedbackSubSubQuestionResponseDto> get(Long id, Long subQuestionId) {

        if (id != null) {
            return List.of(subSubQuestionRepository.findById(id).map(this::toResponse)
                    .orElseThrow(() -> new FeedbackException(FeedbackException.Type.SUB_SUB_QUESTION_NOT_FOUND)));
        }

        return (subQuestionId == null
                ? subSubQuestionRepository.findAll()
                : subSubQuestionRepository.findBySubQuestion_IdOrderByDisplayOrder(subQuestionId))
                .stream().map(this::toResponse).toList();
    }

    /** Soft delete: the row stays in the database as inactive. */
    @Transactional
    public String deleteById(Long id) {
        FeedbackSubSubQuestion subSubQuestion = subSubQuestionRepository.findById(id)
                .orElseThrow(() -> new FeedbackException(FeedbackException.Type.SUB_SUB_QUESTION_NOT_FOUND));

        subSubQuestion.setActive(false);
        subSubQuestionRepository.save(subSubQuestion);
        return "Sub-sub-question deactivated successfully";
    }

    private FeedbackSubSubQuestionResponseDto toResponse(FeedbackSubSubQuestion subSubQuestion) throws JsonProcessingException {
        FeedbackSubSubQuestionResponseDto response = new FeedbackSubSubQuestionResponseDto();

        BeanUtils.copyProperties(subSubQuestion, response,"subQuestion", "questionText", "description", "options", "placeholder", "defaultValue", "required", "active");

        response.setIsRequired(subSubQuestion.isRequired());
        response.setIsActive(subSubQuestion.isActive());
        response.setSubQuestionId(subSubQuestion.getSubQuestion().getId());
        response.setQuestionText(feedbackMapper.deserialize(subSubQuestion.getQuestionText(), FeedbackMapper.STRING_MAP));
        response.setDescription(feedbackMapper.deserialize(subSubQuestion.getDescription(), FeedbackMapper.STRING_MAP));
        response.setOptions(feedbackMapper.deserialize(subSubQuestion.getOptions(), FeedbackMapper.OPTIONS_MAP));
        response.setPlaceholder(feedbackMapper.deserialize(subSubQuestion.getPlaceholder(), FeedbackMapper.STRING_MAP));
        response.setDefaultValue(feedbackMapper.deserialize(subSubQuestion.getDefaultValue(), FeedbackMapper.STRING_MAP));
        return response;
    }
}
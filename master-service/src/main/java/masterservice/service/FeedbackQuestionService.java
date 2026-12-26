package masterservice.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import commonservice.FeedbackMapper;
import lombok.RequiredArgsConstructor;
import lombok.SneakyThrows;
import masterservice.dto.FeedbackQuestionRequestDto;
import masterservice.dto.FeedbackQuestionResponseDto;
import masterservice.entity.FeedbackQuestion;
import masterservice.entity.FeedbackQuestionnaire;
import masterservice.exception.FeedbackException;
import masterservice.repository.FeedbackQuestionRepository;
import masterservice.repository.FeedbackQuestionnaireRepository;
import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class FeedbackQuestionService {

    private final FeedbackQuestionRepository questionRepository;
    private final FeedbackQuestionnaireRepository questionnaireRepository;
    private final FeedbackMapper feedbackMapper;
    private final FeedbackSubQuestionService subQuestionService;
    private final FeedbackQuestionRules questionRules;

    @Transactional
    public FeedbackQuestionResponseDto save(FeedbackQuestionRequestDto dto) throws JsonProcessingException {
        FeedbackQuestion question = dto.getId() == null
                ? new FeedbackQuestion()
                : questionRepository.findById(dto.getId())
                  .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QUESTION_NOT_FOUND));

        FeedbackQuestionnaire questionnaire = questionnaireRepository.findById(dto.getQuestionnaireId())
                .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QUESTIONNAIRE_NOT_FOUND));

        if (question.getId() != null && !question.getQuestionnaire().getId().equals(dto.getQuestionnaireId()))
            throw new FeedbackException(FeedbackException.Type.PARENT_CHANGE_NOT_ALLOWED);

        questionRules.validate(dto.getQuestionType(), dto.getQuestionText(), dto.getOptions(), dto.getVisibilityCondition(), null);

        BeanUtils.copyProperties(dto, question, "id", "questionnaireId", "questionText", "description", "options", "placeholder", "defaultValue", "isRequired", "isActive");

        question.setQuestionnaire(questionnaire);
        question.setRequired(Boolean.TRUE.equals(dto.getIsRequired()));
        question.setActive(Boolean.TRUE.equals(dto.getIsActive()));
        question.setQuestionText(feedbackMapper.serialize(dto.getQuestionText()));
        question.setDescription(feedbackMapper.serialize(dto.getDescription()));
        question.setOptions(feedbackMapper.serialize(questionRules.getOptionsToSave(dto.getQuestionType(), dto.getOptions())));
        question.setValidationConfig(questionRules.cleanJson(dto.getValidationConfig()));
        question.setVisibilityCondition(questionRules.cleanJson(dto.getVisibilityCondition()));
        question.setPlaceholder(feedbackMapper.serialize(dto.getPlaceholder()));
        question.setDefaultValue(feedbackMapper.serialize(dto.getDefaultValue()));

        return toResponse(questionRepository.save(question));
    }

    @SneakyThrows
    @Transactional(readOnly = true)
    public List<FeedbackQuestionResponseDto> get(Long id, Long questionnaireId) {

        if (id != null) {
            return List.of(questionRepository.findById(id).map(this::toResponse)
                    .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QUESTION_NOT_FOUND)));
        }
        return (questionnaireId == null
                ? questionRepository.findAll()
                : questionRepository.findByQuestionnaire_IdOrderByDisplayOrder(questionnaireId))
                .stream().map(this::toResponse).toList();
    }

    /** Soft delete: the row stays in the database as inactive. */
    @Transactional
    public String deleteById(Long id) {
        FeedbackQuestion question = questionRepository.findById(id)
                .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QUESTION_NOT_FOUND));

        question.setActive(false);
        questionRepository.save(question);
        return "Question deactivated successfully";
    }

    private FeedbackQuestionResponseDto toResponse(FeedbackQuestion question) throws JsonProcessingException {
        FeedbackQuestionResponseDto response = new FeedbackQuestionResponseDto();

        BeanUtils.copyProperties(question, response,"questionnaire", "questionText", "description", "options", "placeholder", "defaultValue", "required", "active", "subQuestions");

        response.setQuestionnaireId(question.getQuestionnaire().getId());
        response.setIsRequired(question.isRequired());
        response.setIsActive(question.isActive());
        response.setQuestionText(feedbackMapper.deserialize(question.getQuestionText(), FeedbackMapper.STRING_MAP));
        response.setDescription(feedbackMapper.deserialize(question.getDescription(), FeedbackMapper.STRING_MAP));
        response.setOptions(feedbackMapper.deserialize(question.getOptions(), FeedbackMapper.OPTIONS_MAP));
        response.setPlaceholder(feedbackMapper.deserialize(question.getPlaceholder(), FeedbackMapper.STRING_MAP));
        response.setDefaultValue(feedbackMapper.deserialize(question.getDefaultValue(), FeedbackMapper.STRING_MAP));

        response.setSubQuestions(subQuestionService.get(null, question.getId()));
        return response;
    }
}
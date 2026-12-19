package masterservice.service;

import commonservice.FeedbackMapper;
import commonservice.FeedbackQuestionTypes;
import lombok.RequiredArgsConstructor;
import masterservice.dto.FeedbackQuestionRequestDto;
import masterservice.dto.FeedbackQuestionResponseDto;
import masterservice.entity.FeedbackQuestion;
import masterservice.entity.FeedbackQuestionnaire;
import masterservice.exception.FeedbackException;
import masterservice.repository.FeedbackQuestionRepository;
import masterservice.repository.FeedbackQuestionnaireRepository;
import masterservice.repository.FeedbackSubQuestionRepository;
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
    private final FeedbackSubQuestionRepository subQuestionRepository;

    @Transactional
    public FeedbackQuestionResponseDto save(FeedbackQuestionRequestDto dto) {
        FeedbackQuestion question = dto.getId() == null
                ? new FeedbackQuestion()
                : questionRepository.findById(dto.getId())
                  .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QUESTION_NOT_FOUND));

        FeedbackQuestionnaire questionnaire = questionnaireRepository.findById(dto.getQuestionnaireId())
                .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QUESTIONNAIRE_NOT_FOUND));

        if (!FeedbackQuestionTypes.ALLOWED_TYPES.contains(dto.getQuestionType())) {
            throw new FeedbackException(FeedbackException.Type.INVALID_QUESTION_TYPE);
        }

        BeanUtils.copyProperties(dto, question, "id", "questionnaireId", "questionText", "description", "options", "placeholder", "defaultValue", "isRequired", "isActive");

        question.setQuestionnaire(questionnaire);
        question.setRequired(Boolean.TRUE.equals(dto.getIsRequired()));
        question.setActive(Boolean.TRUE.equals(dto.getIsActive()));
        question.setQuestionText(feedbackMapper.serialize(dto.getQuestionText()));
        question.setDescription(feedbackMapper.serialize(dto.getDescription()));
        question.setOptions(feedbackMapper.serialize(dto.getOptions()));
        question.setPlaceholder(feedbackMapper.serialize(dto.getPlaceholder()));
        question.setDefaultValue(feedbackMapper.serialize(dto.getDefaultValue()));

        return toResponse(questionRepository.save(question));
    }

    @Transactional(readOnly = true)
    public List<FeedbackQuestionResponseDto> get(Long id, Long questionnaireId) {

        if (id != null) {
            return List.of(questionRepository.findById(id).map(this::toResponse)
                    .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QUESTION_NOT_FOUND)));
        }
        return (questionnaireId == null
                ? questionRepository.findAll()
                : questionRepository.findByQuestionnaire_Id(questionnaireId))
                .stream().map(this::toResponse).toList();
    }

    private FeedbackQuestionResponseDto toResponse(FeedbackQuestion question) {
        FeedbackQuestionResponseDto response = new FeedbackQuestionResponseDto();

        BeanUtils.copyProperties(question, response,
                "questionnaire", "questionText", "description", "options",
                "placeholder", "defaultValue", "required", "active");

        response.setQuestionnaireId(question.getQuestionnaire().getId());
        response.setIsRequired(question.isRequired());
        response.setIsActive(question.isActive());
        response.setQuestionText(feedbackMapper.deserialize(question.getQuestionText(), FeedbackMapper.STRING_MAP));
        response.setDescription(feedbackMapper.deserialize(question.getDescription(), FeedbackMapper.STRING_MAP));
        response.setOptions(feedbackMapper.deserialize(question.getOptions(), FeedbackMapper.OPTIONS_MAP));
        response.setPlaceholder(feedbackMapper.deserialize(question.getPlaceholder(), FeedbackMapper.STRING_MAP));
        response.setDefaultValue(feedbackMapper.deserialize(question.getDefaultValue(), FeedbackMapper.STRING_MAP));

        response.setSubQuestions(subQuestionRepository.countByQuestion_Id(question.getId()));
        return response;
    }
}
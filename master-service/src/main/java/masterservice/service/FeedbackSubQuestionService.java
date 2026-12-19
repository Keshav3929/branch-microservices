package masterservice.service;

import commonservice.FeedbackMapper;
import commonservice.FeedbackQuestionTypes;
import lombok.RequiredArgsConstructor;
import masterservice.dto.FeedbackSubQuestionRequestDto;
import masterservice.dto.FeedbackSubQuestionResponseDto;
import masterservice.entity.FeedbackQuestion;
import masterservice.entity.FeedbackSubQuestion;
import masterservice.exception.FeedbackException;
import masterservice.repository.FeedbackQuestionRepository;
import masterservice.repository.FeedbackSubQuestionRepository;
import masterservice.repository.FeedbackSubSubQuestionRepository;
import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class FeedbackSubQuestionService {

    private final FeedbackSubQuestionRepository subQuestionRepository;
    private final FeedbackQuestionRepository questionRepository;
    private final FeedbackMapper mapper;
    private final FeedbackSubSubQuestionRepository subSubQuestionRepository;

    @Transactional
    public FeedbackSubQuestionResponseDto save(FeedbackSubQuestionRequestDto dto) {

        FeedbackSubQuestion subQuestion = dto.getId() == null
                ? new FeedbackSubQuestion()
                : subQuestionRepository.findById(dto.getId())
                  .orElseThrow(() -> new FeedbackException(FeedbackException.Type.SUB_QUESTION_NOT_FOUND));

        FeedbackQuestion question = questionRepository.findById(dto.getQuestionId())
                .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QUESTION_NOT_FOUND));

        if (!FeedbackQuestionTypes.ALLOWED_TYPES.contains(dto.getQuestionType())) {
            throw new FeedbackException(FeedbackException.Type.INVALID_QUESTION_TYPE);
        }

        BeanUtils.copyProperties(dto, subQuestion,
                "id", "questionId", "question", "questionText", "description",
                "options", "placeholder", "defaultValue", "isRequired", "isActive");

        subQuestion.setQuestion(question);
        subQuestion.setRequired(dto.getIsRequired());
        subQuestion.setActive(dto.getIsActive());
        subQuestion.setQuestionText(mapper.serialize(dto.getQuestionText()));
        subQuestion.setDescription(mapper.serialize(dto.getDescription()));
        subQuestion.setOptions(mapper.serialize(dto.getOptions()));
        subQuestion.setPlaceholder(mapper.serialize(dto.getPlaceholder()));
        subQuestion.setDefaultValue(mapper.serialize(dto.getDefaultValue()));

        return toResponse(subQuestionRepository.save(subQuestion));
    }

    @Transactional(readOnly = true)
    public List<FeedbackSubQuestionResponseDto> get(Long id, Long questionId) {

        if (id != null) {
            FeedbackSubQuestion question = subQuestionRepository.findById(id)
                    .orElseThrow(() -> new FeedbackException(FeedbackException.Type.SUB_QUESTION_NOT_FOUND));
            return List.of(toResponse(question));
        }
        return (questionId == null
                ? subQuestionRepository.findAll()
                : subQuestionRepository.findByQuestion_Id(questionId)).stream().map(this::toResponse).toList();
    }

    private FeedbackSubQuestionResponseDto toResponse(FeedbackSubQuestion question) {

        FeedbackSubQuestionResponseDto response = new FeedbackSubQuestionResponseDto();

        BeanUtils.copyProperties(question, response,
                "question", "questionText", "description", "options",
                "placeholder", "defaultValue", "required", "active");

        response.setQuestionId(question.getQuestion().getId());
        response.setIsRequired(question.isRequired());
        response.setIsActive(question.isActive());

        response.setQuestionText(mapper.deserialize(question.getQuestionText(), FeedbackMapper.STRING_MAP));
        response.setDescription(mapper.deserialize(question.getDescription(), FeedbackMapper.STRING_MAP));
        response.setOptions(mapper.deserialize(question.getOptions(), FeedbackMapper.OPTIONS_MAP));
        response.setPlaceholder(mapper.deserialize(question.getPlaceholder(), FeedbackMapper.STRING_MAP));
        response.setDefaultValue(mapper.deserialize(question.getDefaultValue(), FeedbackMapper.STRING_MAP));

        response.setSubSubQuestions(subSubQuestionRepository.countBySubQuestion_Id(question.getId()));

        return response;
    }
}
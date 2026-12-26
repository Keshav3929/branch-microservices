package masterservice.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import commonservice.FeedbackMapper;
import lombok.RequiredArgsConstructor;
import lombok.SneakyThrows;
import masterservice.dto.FeedbackQuestionnaireSnapshotDto;
import masterservice.dto.FeedbackResponseRequestDto;
import masterservice.dto.FeedbackResponseResponseDto;
import masterservice.entity.FeedbackQrCode;
import masterservice.entity.FeedbackQuestion;
import masterservice.entity.FeedbackQuestionnaire;
import masterservice.entity.FeedbackResponse;
import masterservice.entity.FeedbackSubQuestion;
import masterservice.entity.FeedbackSubSubQuestion;
import masterservice.exception.FeedbackException;
import masterservice.repository.FeedbackQrCodeRepository;
import masterservice.repository.FeedbackQuestionRepository;
import masterservice.repository.FeedbackQuestionnaireRepository;
import masterservice.repository.FeedbackResponseRepository;
import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class FeedbackResponseService {

    private final FeedbackResponseRepository responseRepository;
    private final FeedbackQuestionnaireRepository questionnaireRepository;
    private final FeedbackQuestionRepository questionRepository;
    private final FeedbackQrCodeRepository qrCodeRepository;
    private final FeedbackMapper mapper;

    @Transactional
    public FeedbackResponseResponseDto save(FeedbackResponseRequestDto dto) throws JsonProcessingException {
        FeedbackQuestionnaire questionnaire = questionnaireRepository.findById(dto.getQuestionnaireId())
                .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QUESTIONNAIRE_NOT_FOUND));

        FeedbackQrCode qrCode = qrCodeRepository.findById(dto.getQrCodeId())
                .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QR_CODE_NOT_FOUND));

        if (!qrCode.isStatus() || !qrCode.getQuestionnaireId().equals(dto.getQuestionnaireId())) {
            throw new FeedbackException(FeedbackException.Type.INVALID_REQUEST);
        }

        checkAvailable(questionnaire);

        FeedbackResponse response = new FeedbackResponse();
        BeanUtils.copyProperties(dto, response,"id", "responses", "questionnaireSnapshot", "submissionStatus", "submittedAt", "createdAt");

        response.setResponses(mapper.serialize(dto.getResponses()));
        response.setQuestionnaireSnapshot(mapper.serialize(buildSnapshot(questionnaire)));
        response.setSubmissionStatus("SUBMITTED");
        response.setSubmittedAt(LocalDateTime.now());

        return toResponse(responseRepository.save(response));
    }

    void checkAvailable(FeedbackQuestionnaire questionnaire) {
        LocalDate today = LocalDate.now();

        if (!questionnaire.isStatus())
            throw new FeedbackException(FeedbackException.Type.QUESTIONNAIRE_INACTIVE);

        if (questionnaire.getStartDate() != null && today.isBefore(questionnaire.getStartDate()))
            throw new FeedbackException(FeedbackException.Type.QUESTIONNAIRE_NOT_AVAILABLE);

        if (questionnaire.getEndDate() != null && today.isAfter(questionnaire.getEndDate()))
            throw new FeedbackException(FeedbackException.Type.QUESTIONNAIRE_EXPIRED);

    }

    @SneakyThrows
    @Transactional(readOnly = true)
    public List<FeedbackResponseResponseDto> get(Long id, Long questionnaireId) {
        if (id != null) {
            return List.of(responseRepository.findById(id).map(this::toResponse)
                    .orElseThrow(() -> new FeedbackException(FeedbackException.Type.FEEDBACK_RESPONSE_NOT_FOUND)));
        }

        return (questionnaireId == null
                ? responseRepository.findAll()
                : responseRepository.findByQuestionnaireId(questionnaireId))
                .stream().map(this::toResponse).toList();
    }

    private FeedbackResponseResponseDto toResponse(FeedbackResponse response) throws JsonProcessingException {
        FeedbackResponseResponseDto dto = new FeedbackResponseResponseDto();
        BeanUtils.copyProperties(response, dto, "responses");

        dto.setResponses(mapper.deserialize(response.getResponses(), FeedbackMapper.OBJECT_MAP));
        return dto;
    }

    @SneakyThrows
    FeedbackQuestionnaireSnapshotDto buildSnapshot(FeedbackQuestionnaire questionnaire) {
        FeedbackQuestionnaireSnapshotDto snapshot = new FeedbackQuestionnaireSnapshotDto();
        BeanUtils.copyProperties(questionnaire, snapshot, "languages", "questions");

        snapshot.setLanguages(mapper.deserialize(questionnaire.getLanguages(), FeedbackMapper.STRING_LIST));
        snapshot.setQuestions(questionRepository.findByQuestionnaire_IdAndActiveTrueOrderByDisplayOrder(questionnaire.getId())
                .stream().map(this::toQuestionSnapshot).toList());
        return snapshot;
    }

    private FeedbackQuestionnaireSnapshotDto.QuestionSnapshot toQuestionSnapshot(
            FeedbackQuestion question) throws JsonProcessingException {

        FeedbackQuestionnaireSnapshotDto.QuestionSnapshot snapshot = new FeedbackQuestionnaireSnapshotDto.QuestionSnapshot();

        BeanUtils.copyProperties(question, snapshot,"questionnaire", "questionText", "description", "options", "placeholder", "defaultValue", "subQuestions", "required");

        snapshot.setQuestionText(mapper.deserialize(question.getQuestionText(), FeedbackMapper.STRING_MAP));
        snapshot.setDescription(mapper.deserialize(question.getDescription(), FeedbackMapper.STRING_MAP));
        snapshot.setOptions(mapper.deserialize(question.getOptions(), FeedbackMapper.OPTIONS_MAP));
        snapshot.setPlaceholder(mapper.deserialize(question.getPlaceholder(), FeedbackMapper.STRING_MAP));
        snapshot.setDefaultValue(mapper.deserialize(question.getDefaultValue(), FeedbackMapper.STRING_MAP));
        snapshot.setIsRequired(question.isRequired());

        if (question.getSubQuestions() != null) {
            snapshot.setSubQuestions(question.getSubQuestions()
                    .stream().filter(FeedbackSubQuestion::isActive).map(this::toSubQuestionSnapshot).toList());
        }

        return snapshot;
    }

    @SneakyThrows
    private FeedbackQuestionnaireSnapshotDto.SubQuestionSnapshot toSubQuestionSnapshot(
            FeedbackSubQuestion question) {

        FeedbackQuestionnaireSnapshotDto.SubQuestionSnapshot snapshot = new FeedbackQuestionnaireSnapshotDto.SubQuestionSnapshot();

        BeanUtils.copyProperties(question, snapshot,"question", "questionText", "description", "options", "placeholder", "defaultValue", "subSubQuestions", "required");

        snapshot.setQuestionText(mapper.deserialize(question.getQuestionText(), FeedbackMapper.STRING_MAP));
        snapshot.setDescription(mapper.deserialize(question.getDescription(), FeedbackMapper.STRING_MAP));
        snapshot.setOptions(mapper.deserialize(question.getOptions(), FeedbackMapper.OPTIONS_MAP));
        snapshot.setPlaceholder(mapper.deserialize(question.getPlaceholder(), FeedbackMapper.STRING_MAP));
        snapshot.setDefaultValue(mapper.deserialize(question.getDefaultValue(), FeedbackMapper.STRING_MAP));
        snapshot.setIsRequired(question.isRequired());

        if (question.getSubSubQuestions() != null) {
            snapshot.setSubSubQuestions(question.getSubSubQuestions()
                    .stream().filter(FeedbackSubSubQuestion::isActive).map(this::toSubSubQuestionSnapshot).toList());
        }
        return snapshot;
    }

    private FeedbackQuestionnaireSnapshotDto.SubSubQuestionSnapshot toSubSubQuestionSnapshot(
            FeedbackSubSubQuestion question) throws JsonProcessingException {

        FeedbackQuestionnaireSnapshotDto.SubSubQuestionSnapshot snapshot = new FeedbackQuestionnaireSnapshotDto.SubSubQuestionSnapshot();

        BeanUtils.copyProperties(question, snapshot,"subQuestion", "questionText", "description", "options", "placeholder", "defaultValue", "required");

        snapshot.setQuestionText(mapper.deserialize(question.getQuestionText(), FeedbackMapper.STRING_MAP));
        snapshot.setDescription(mapper.deserialize(question.getDescription(), FeedbackMapper.STRING_MAP));
        snapshot.setOptions(mapper.deserialize(question.getOptions(), FeedbackMapper.OPTIONS_MAP));
        snapshot.setPlaceholder(mapper.deserialize(question.getPlaceholder(), FeedbackMapper.STRING_MAP));
        snapshot.setDefaultValue(mapper.deserialize(question.getDefaultValue(), FeedbackMapper.STRING_MAP));
        snapshot.setIsRequired(question.isRequired());

        return snapshot;
    }
}